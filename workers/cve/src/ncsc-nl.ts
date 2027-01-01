import { Schema } from 'effect';
import type postgres from 'postgres';
import { cveId } from './advisories.ts';
import { discardResponseBody, readLimitedText } from './sources.ts';
import type { VendorSignalInput } from './vendor-signals.ts';

const ncscNlProvider = 'NCSC-NL CSAF';
const ncscNlSite = 'https://advisories.ncsc.nl/';
const directory = new URL('https://advisories.ncsc.nl/csaf/v2/');
const manifestUrl = new URL('changes.csv', directory);
const changeLine = /^"?([^",]+)"?,\s*"?([^",]+)"?$/u;
const advisoryPath = /^(?:\d{4}\/)?([a-z0-9_.-]+\.json)$/iu;
const utc = Schema.String.pipe(
  Schema.pattern(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/u)
);

const csafDocument = Schema.Struct({
  document: Schema.Struct({
    tracking: Schema.Struct({
      id: Schema.String.pipe(Schema.minLength(1), Schema.maxLength(128)),
      initial_release_date: utc,
      current_release_date: utc,
    }),
  }),
  vulnerabilities: Schema.optional(
    Schema.Array(
      Schema.Struct({
        cve: Schema.optional(Schema.String),
        threats: Schema.optional(
          Schema.Array(Schema.Struct({ category: Schema.String, details: Schema.String }))
        ),
      })
    ).pipe(Schema.maxItems(256))
  ),
});

const batchSize = 3;
const manifestLimit = 8192;
const advisoryLimit = 512 * 1024;

interface NcscChange {
  path: string;
  modified: string;
}

type NcscSignal = VendorSignalInput;

function isoTime(value: string) {
  const millis = Date.parse(Schema.decodeUnknownSync(utc)(value));
  if (!Number.isFinite(millis)) throw new Error('Invalid NCSC-NL CSAF timestamp');
  return new Date(millis).toISOString();
}

export function parseNcscChanges(csv: string, truncated: boolean): NcscChange[] {
  const lines = csv.split(/\r?\n/u);
  if (truncated && !csv.endsWith('\n')) lines.pop();
  const changes = new Map<string, NcscChange>();
  let previousDate: string | null = null;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const row = changeLine.exec(trimmed);
    if (!row?.[1] || !row[2]) throw new Error('Invalid NCSC-NL CSAF change row');
    if (!advisoryPath.test(row[1])) continue;
    const modified = isoTime(row[2]);
    if (previousDate && modified > previousDate) {
      throw new Error('Unordered NCSC-NL CSAF changes');
    }
    previousDate = modified;
    if (!changes.has(row[1])) changes.set(row[1], { path: row[1], modified });
  }
  return Array.from(changes.values());
}

const csafDocumentJson = Schema.parseJson(csafDocument);

export function parseNcscAdvisory(rawJson: string, change: NcscChange): NcscSignal[] {
  const decoded = Schema.decodeUnknownSync(csafDocumentJson)(rawJson);
  const { id, initial_release_date, current_release_date } = decoded.document.tracking;
  const published = isoTime(initial_release_date);
  const modified = isoTime(current_release_date);
  if (published > modified) {
    throw new Error('NCSC-NL CSAF release dates are inverted');
  }
  const advisoryUrl = `${ncscNlSite}advisory?id=${encodeURIComponent(id)}`;
  const signals = new Map<string, NcscSignal>();
  for (const vulnerability of decoded.vulnerabilities ?? []) {
    const cve = vulnerability.cve?.trim().toUpperCase();
    if (!cve || !cveId.test(cve)) continue;
    const exploited = (vulnerability.threats ?? []).some(
      threat =>
        threat.category === 'exploit_status' &&
        /\b(?:active|exploited|in the wild)\b/iu.test(threat.details) &&
        !/\b(?:not(?:\s+actively|\s+known\s+to\s+be)?\s+exploited|no\s+(?:known|evidence\s+of)\s+exploit(?:ation|s)?|unexploited)\b/iu.test(
          threat.details
        )
    );
    const existing = signals.get(cve);
    signals.set(cve, {
      cve_id: cve,
      advisory_url: advisoryUrl,
      published,
      modified: modified >= change.modified ? modified : change.modified,
      exploited: Boolean(existing?.exploited || exploited),
    });
  }
  return Array.from(signals.values());
}

async function fetchManifest(etag: string | null) {
  const headers = new Headers({ Range: `bytes=0-${manifestLimit - 1}` });
  if (etag) headers.set('If-None-Match', etag);
  const response = await fetch(manifestUrl, {
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(6_000),
  });
  if (response.status === 304) {
    discardResponseBody(response);
    return { etag, changes: null };
  }
  if (response.status !== 200 && response.status !== 206) {
    discardResponseBody(response);
    throw new Error(`NCSC-NL CSAF manifest returned HTTP ${response.status}`);
  }
  let partial = false;
  if (response.status === 206) {
    const range = /^bytes 0-(\d+)\/(\d+)$/u.exec(response.headers.get('Content-Range') ?? '');
    if (
      !range?.[1] ||
      !range[2] ||
      Number(range[1]) >= manifestLimit ||
      Number(range[1]) >= Number(range[2])
    ) {
      discardResponseBody(response);
      throw new Error('Invalid NCSC-NL CSAF manifest range');
    }
    partial = Number(range[1]) + 1 < Number(range[2]);
  }
  const raw = await readLimitedText(response, response.status === 206 ? manifestLimit : 256 * 1024);
  return {
    etag: response.headers.get('ETag'),
    changes: parseNcscChanges(raw, partial),
  };
}

async function readAdvisory(change: NcscChange) {
  const response = await fetch(new URL(change.path, directory), {
    headers: { Accept: 'application/json' },
    redirect: 'manual',
    signal: AbortSignal.timeout(6_000),
  });
  if (!response.ok) {
    discardResponseBody(response);
    throw new Error(`NCSC-NL CSAF advisory returned HTTP ${response.status}`);
  }
  const raw = await readLimitedText(response, advisoryLimit);
  return parseNcscAdvisory(raw, change);
}

export async function collectNcscNl(sql: postgres.Sql): Promise<void> {
  const now = new Date().toISOString();
  const [before] = await sql<{ etag: string | null; successful: Date | null }[]>`
    SELECT etag, successful_at AS successful
      FROM public.cve_vendor_signal_source WHERE provider = ${ncscNlProvider}
  `;
  try {
    const manifest = await fetchManifest(before?.etag ?? null);
    const signals: NcscSignal[] = [];
    let allChangesProcessed = true;
    if (manifest.changes?.length) {
      const selected = manifest.changes.slice(0, batchSize);
      const fetched = await Promise.allSettled(selected.map(change => readAdvisory(change)));
      for (const result of fetched) {
        if (result.status === 'fulfilled') signals.push(...result.value);
      }
      if (fetched.every(result => result.status === 'rejected')) {
        throw new Error('All NCSC-NL CSAF advisory fetches failed');
      }
      allChangesProcessed =
        manifest.changes.length <= batchSize &&
        fetched.every(result => result.status === 'fulfilled');
    }
    const nextEtag = allChangesProcessed ? manifest.etag : (before?.etag ?? null);
    await sql.begin(async transaction => {
      await transaction`SET LOCAL statement_timeout = '8s'`;
      const [lock] = await transaction<{ locked: boolean }[]>`
        SELECT pg_try_advisory_xact_lock(213770071, 5) AS locked
      `;
      if (!lock?.locked) return;
      if (signals.length) {
        await transaction`
          WITH distinct_input AS (
            SELECT DISTINCT ON (advisory_url, cve_id) *
              FROM jsonb_to_recordset(${JSON.stringify(signals)}::text::jsonb)
                AS r(cve_id text, advisory_url text, published timestamptz, modified timestamptz, exploited boolean)
             ORDER BY advisory_url, cve_id, modified DESC
          )
          INSERT INTO public.cve_vendor_signal AS existing (
            provider, cve_id, advisory_url, publisher_published_at, publisher_modified_at,
            reported_exploited, first_received_at, first_exploitation_received_at, baseline
          )
          SELECT ${ncscNlProvider}, cve_id, advisory_url, published, modified,
                 exploited, ${now}::timestamptz,
                 CASE WHEN exploited THEN ${now}::timestamptz END,
                 ${!before?.successful}
            FROM distinct_input
           ORDER BY advisory_url, cve_id
          ON CONFLICT (provider, advisory_url, cve_id) DO UPDATE SET
            publisher_modified_at = excluded.publisher_modified_at,
            reported_exploited = excluded.reported_exploited,
            first_exploitation_received_at = coalesce(existing.first_exploitation_received_at,
                                                      excluded.first_exploitation_received_at)
          WHERE excluded.publisher_modified_at > existing.publisher_modified_at
             OR (excluded.publisher_modified_at = existing.publisher_modified_at
                 AND existing.reported_exploited IS DISTINCT FROM excluded.reported_exploited)
        `;
      }
      await transaction`
        INSERT INTO public.cve_vendor_signal_source AS existing (
          provider, etag, checked_at, successful_at, complete
        ) VALUES (${ncscNlProvider}, ${nextEtag}, ${now}::timestamptz, ${now}::timestamptz, ${allChangesProcessed})
        ON CONFLICT (provider) DO UPDATE SET
          etag = excluded.etag,
          checked_at = excluded.checked_at,
          successful_at = excluded.successful_at,
          complete = excluded.complete
        WHERE existing.checked_at <= excluded.checked_at
      `;
    });
  } catch (error) {
    await sql`
      INSERT INTO public.cve_vendor_signal_source AS existing (provider, checked_at, complete)
      VALUES (${ncscNlProvider}, ${now}::timestamptz, FALSE)
      ON CONFLICT (provider) DO UPDATE SET checked_at = excluded.checked_at, complete = FALSE
      WHERE existing.checked_at <= excluded.checked_at
    `;
    throw error;
  }
}
