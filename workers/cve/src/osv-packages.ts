import { Schema } from 'effect';
import type postgres from 'postgres';
import { reportWarning } from '../../../shared/observability.ts';
import { cveId } from './advisories.ts';
import type { PackageFeed } from './package-advisories.ts';
import { discardResponseBody, readLimitedText } from './sources.ts';

const origin = 'https://osv-vulnerabilities.storage.googleapis.com/';
const evidenceUrl = 'https://osv.dev/vulnerability/';
export const osvEcosystems = [
  'npm',
  'PyPI',
  'crates.io',
  'Go',
  'RubyGems',
  'Packagist',
  'NuGet',
  'Maven',
  'Hex',
  'SwiftURL',
  'Debian',
  'Ubuntu',
  'Alpine',
  'Red Hat',
  'Rocky Linux',
  'AlmaLinux',
  'SUSE',
  'openSUSE',
  'Wolfi',
  'Chainguard',
  'Linux',
  '[EMPTY]',
] as const;
const ecosystems = osvEcosystems;
const manifestBytes = 32 * 1024;
const monitoredRecords = 200;
const batchSize = 4;
const idPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u;
const timestampPattern = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?Z$/u;

const fieldValue = Schema.String.pipe(Schema.minLength(1), Schema.maxLength(512));
const ecosystemName = Schema.String.pipe(Schema.minLength(1), Schema.maxLength(64));
const event = Schema.Struct({
  introduced: Schema.optional(fieldValue),
  fixed: Schema.optional(fieldValue),
  last_affected: Schema.optional(fieldValue),
  limit: Schema.optional(fieldValue),
});
const rangeInput = Schema.Struct({
  type: Schema.String,
  events: Schema.Array(event).pipe(Schema.maxItems(256)),
});
const advisory = Schema.Struct({
  id: Schema.String.pipe(Schema.pattern(idPattern)),
  aliases: Schema.optional(Schema.Array(Schema.String).pipe(Schema.maxItems(100))),
  modified: Schema.String,
  published: Schema.optional(Schema.String),
  withdrawn: Schema.optional(Schema.String),
  affected: Schema.optional(
    Schema.Array(
      Schema.Struct({
        package: Schema.optional(Schema.Struct({ ecosystem: ecosystemName, name: fieldValue })),
        ranges: Schema.optional(Schema.Array(rangeInput).pipe(Schema.maxItems(128))),
        versions: Schema.optional(Schema.Array(fieldValue).pipe(Schema.maxItems(4096))),
      })
    ).pipe(Schema.maxItems(256))
  ),
});

interface Revision {
  id: string;
  modified: string;
}

type Ecosystem = (typeof ecosystems)[number];
type Package = PackageFeed['recent'][number]['packages'][number];

function sourceTime(value: string) {
  const parts = timestampPattern.exec(value);
  const millis = Date.parse(value);
  if (
    !parts?.[1] ||
    !Number.isFinite(millis) ||
    new Date(millis).toISOString().slice(0, 19) !== parts[1]
  ) {
    throw new Error('Invalid OSV revision timestamp');
  }
  return `${parts[1]}.${(parts[2] ?? '').padEnd(9, '0')}Z`;
}

export function parseOsvManifest(body: string, partial: boolean): Revision[] {
  return parseOsvManifestSlice(body, false, partial);
}

export function parseOsvManifestSlice(
  body: string,
  dropFirst: boolean,
  dropLast: boolean
): Revision[] {
  const lines = body.split(/\r?\n/u);
  if (dropFirst && lines.length) lines.shift();
  if (dropLast && !body.endsWith('\n')) lines.pop();
  const revisions = new Map<string, Revision>();
  let previous: string | undefined;
  for (const line of lines) {
    if (line === '') continue;
    const [rawTime, id, extra] = line.split(',');
    if (!rawTime || !id || extra !== undefined || !idPattern.test(id)) {
      throw new Error('Invalid OSV manifest row');
    }
    const modified = sourceTime(rawTime);
    if (previous && previous < modified) throw new Error('Unordered OSV manifest');
    previous = modified;
    if (!revisions.has(id)) revisions.set(id, { id, modified });
  }
  return [...revisions.values()];
}

function packageRanges(events: readonly (typeof event.Type)[]) {
  const ranges: Pick<Package, 'range' | 'fixed'>[] = [];
  let start: string | undefined;
  for (const entry of events) {
    if (entry.introduced !== undefined) start = entry.introduced;
    const end = entry.fixed ?? entry.last_affected ?? entry.limit;
    if (end !== undefined && start !== undefined) {
      const lower = start !== '0' ? `>= ${start}, ` : '';
      const upper = entry.last_affected !== undefined ? '<=' : '<';
      ranges.push({ range: `${lower}${upper} ${end}`, fixed: entry.fixed ?? null });
      start = undefined;
    }
  }
  if (start && start !== '0') ranges.push({ range: `>= ${start}`, fixed: null });
  return ranges;
}

function packagesFrom(record: typeof advisory.Type): Package[] {
  const packages: Package[] = [];
  for (const item of record.affected ?? []) {
    if (!item.package) continue;
    const coordinate = item.package;
    const ranges = (item.ranges ?? [])
      .filter(candidate => candidate.type === 'SEMVER' || candidate.type === 'ECOSYSTEM')
      .flatMap(candidate => packageRanges(candidate.events));
    for (const range of ranges) packages.push({ ...coordinate, ...range });
    const versions = item.versions ?? [];
    for (let at = 0; at < versions.length; at += 7) {
      packages.push({
        ...coordinate,
        range: versions.slice(at, at + 7).join(', '),
        fixed: null,
      });
    }
    if (!ranges.length && !versions.length)
      packages.push({ ...coordinate, range: '', fixed: null });
  }
  return packages;
}

export function parseOsvPackage(body: string, expected: string) {
  const record = Schema.decodeUnknownSync(advisory)(JSON.parse(body));
  if (record.id !== expected) throw new Error('OSV advisory identity mismatch');
  const kind: PackageFeed['recent'][number]['kind'] = record.id.startsWith('MAL-')
    ? 'malware'
    : 'reviewed';
  const aliases = record.aliases ?? [];
  return {
    id: record.id,
    cveId: cveId.test(record.id) ? record.id : (aliases.find(alias => cveId.test(alias)) ?? null),
    kind,
    advisoryUrl: evidenceUrl + encodeURIComponent(record.id),
    modified: sourceTime(record.modified),
    published: record.published ? sourceTime(record.published) : null,
    withdrawn: record.withdrawn ? sourceTime(record.withdrawn) : null,
    packages: packagesFrom(record),
  };
}

function resource(ecosystem: Ecosystem, file: string) {
  return origin + encodeURIComponent(ecosystem) + '/' + file;
}

async function readManifest(ecosystem: Ecosystem) {
  const response = await fetch(resource(ecosystem, 'modified_id.csv'), {
    headers: { Range: `bytes=0-${manifestBytes - 1}` },
    signal: AbortSignal.timeout(6_000),
    redirect: 'manual',
  });
  if (response.status !== 200 && response.status !== 206) {
    discardResponseBody(response);
    throw new Error('OSV manifest failed');
  }
  const range = /^bytes 0-(\d+)\/(\d+)$/u.exec(response.headers.get('Content-Range') ?? '');
  if (response.status === 206 && (!range?.[1] || !range[2] || Number(range[1]) >= manifestBytes)) {
    discardResponseBody(response);
    throw new Error('Invalid OSV manifest range');
  }
  const partial = Boolean(range?.[1] && range[2] && Number(range[1]) + 1 < Number(range[2]));
  const entries = parseOsvManifest(await readLimitedText(response, manifestBytes), partial);
  if (!entries.length) throw new Error('OSV manifest is empty');
  return entries;
}

async function readRecord(ecosystem: Ecosystem, revision: Revision) {
  const response = await fetch(resource(ecosystem, encodeURIComponent(revision.id) + '.json'), {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(6_000),
    redirect: 'manual',
  });
  if (!response.ok) {
    discardResponseBody(response);
    throw new Error('OSV package advisory failed');
  }
  const record = parseOsvPackage(await readLimitedText(response, 512 * 1024), revision.id);
  if (record.modified < revision.modified) throw new Error('OSV file predates its manifest');
  return record;
}

async function readManifestRange(
  ecosystem: Ecosystem,
  offset: number
): Promise<{ entries: Revision[]; eof: boolean; nextOffset: number }> {
  const end = offset + manifestBytes - 1;
  const response = await fetch(resource(ecosystem, 'modified_id.csv'), {
    headers: { Range: `bytes=${offset}-${end}` },
    signal: AbortSignal.timeout(6_000),
    redirect: 'manual',
  });
  if (response.status === 416) {
    discardResponseBody(response);
    return { entries: [], eof: true, nextOffset: offset };
  }
  if (response.status !== 200 && response.status !== 206) {
    discardResponseBody(response);
    throw new Error('OSV manifest range failed');
  }
  const range = /^bytes (\d+)-(\d+)\/(\d+)$/u.exec(response.headers.get('Content-Range') ?? '');
  const totalSize = range?.[3] ? Number(range[3]) : null;
  const rangeEnd = range?.[2] ? Number(range[2]) : null;
  const partial = Boolean(totalSize !== null && rangeEnd !== null && rangeEnd + 1 < totalSize);
  const raw = await readLimitedText(response, manifestBytes);
  const entries = parseOsvManifestSlice(raw, offset > 0, partial);
  const overlap = 256;
  const nextOffset =
    !partial || response.status === 200
      ? offset + raw.length
      : Math.max(offset + 1, offset + manifestBytes - overlap);
  return { entries, eof: !partial || response.status === 200, nextOffset };
}

async function saveRecords(
  sql: postgres.Sql,
  ecosystem: Ecosystem,
  captured: Date,
  complete: boolean,
  records: readonly ReturnType<typeof parseOsvPackage>[],
  backfill?: { offset: number; complete: boolean }
) {
  await sql.begin(async transaction => {
    await transaction`SET LOCAL statement_timeout = '8s'`;
    if (records.length) {
      await transaction`
        INSERT INTO public.cve_osv_package_advisory AS stored (
          id, cve_id, kind, advisory_url, published_at, revision, withdrawn_at, observed_at, packages
        )
        SELECT id, "cveId", kind, "advisoryUrl", published, modified, withdrawn, ${captured}, packages
          FROM jsonb_to_recordset(${JSON.stringify(records)}::text::jsonb)
               AS record(id text, "cveId" text, kind text, "advisoryUrl" text, published timestamptz,
                         modified text, withdrawn timestamptz, packages jsonb)
         ORDER BY id
        ON CONFLICT (id) DO UPDATE SET
          cve_id = excluded.cve_id, kind = excluded.kind, published_at = excluded.published_at,
          revision = excluded.revision, withdrawn_at = excluded.withdrawn_at, packages = excluded.packages
        WHERE excluded.revision > stored.revision
      `;
    }
    if (backfill) {
      await transaction`
        INSERT INTO public.cve_osv_package_source AS stored (
          ecosystem, checked_at, successful_at, complete, backfill_offset, backfill_complete
        )
        VALUES (
          ${ecosystem}, ${captured}, CASE WHEN ${complete} THEN ${captured}::timestamptz END,
          ${complete}, ${backfill.offset}, ${backfill.complete}
        )
        ON CONFLICT (ecosystem) DO UPDATE SET
          checked_at = excluded.checked_at,
          successful_at = coalesce(excluded.successful_at, stored.successful_at),
          complete = excluded.complete,
          backfill_offset = excluded.backfill_offset,
          backfill_complete = excluded.backfill_complete
        WHERE excluded.checked_at >= stored.checked_at
      `;
    } else {
      await transaction`
        INSERT INTO public.cve_osv_package_source AS stored (ecosystem, checked_at, successful_at, complete)
        VALUES (${ecosystem}, ${captured}, CASE WHEN ${complete} THEN ${captured}::timestamptz END, ${complete})
        ON CONFLICT (ecosystem) DO UPDATE SET
          checked_at = excluded.checked_at, successful_at = coalesce(excluded.successful_at, stored.successful_at),
          complete = excluded.complete
        WHERE excluded.checked_at >= stored.checked_at
      `;
    }
  });
}

async function collectEcosystem(sql: postgres.Sql, ecosystem: Ecosystem) {
  const captured = new Date();
  try {
    const revisions = await readManifest(ecosystem);
    const knownOnly = ecosystem === '[EMPTY]';
    const candidates = knownOnly ? revisions : revisions.slice(0, monitoredRecords);
    const pending = await sql<Revision[]>`
      SELECT candidate.id, candidate.modified
        FROM jsonb_to_recordset(${JSON.stringify(candidates)}::text::jsonb) AS candidate(id text, modified text)
        LEFT JOIN public.cve_osv_package_advisory stored ON stored.id = candidate.id
       WHERE (NOT ${knownOnly} OR stored.id IS NOT NULL)
         AND (stored.revision IS NULL OR candidate.modified COLLATE "C" > stored.revision)
       ORDER BY candidate.modified COLLATE "C" DESC, candidate.id
       LIMIT ${batchSize + 1}
    `;
    const headBatch = pending.slice(0, batchSize);
    const results = await Promise.allSettled(
      headBatch.map(revision => readRecord(ecosystem, revision))
    );
    const records = results.flatMap(result =>
      result.status === 'fulfilled' ? [result.value] : []
    );
    const headComplete = records.length === pending.length;

    // Automatic background historical backfill when head has spare capacity.
    let backfillUpdate: { offset: number; complete: boolean } | undefined;
    const remainingBudget = batchSize - headBatch.length;
    if (!knownOnly && headComplete && remainingBudget > 0) {
      const [cursor] = await sql<{ offset: string | number; complete: boolean }[]>`
        SELECT backfill_offset AS offset, backfill_complete AS complete
          FROM public.cve_osv_package_source
         WHERE ecosystem = ${ecosystem}
      `;
      if (cursor && !cursor.complete) {
        const offset = Number(cursor.offset);
        const slice =
          offset === manifestBytes && revisions.length > monitoredRecords
            ? {
                entries: revisions.slice(monitoredRecords),
                eof: false,
                nextOffset: manifestBytes + 1,
              }
            : await readManifestRange(
                ecosystem,
                offset === manifestBytes + 1 ? manifestBytes : offset
              );
        if (slice.entries.length) {
          const histPending = await sql<Revision[]>`
            SELECT candidate.id, candidate.modified
              FROM jsonb_to_recordset(${JSON.stringify(slice.entries)}::text::jsonb) AS candidate(id text, modified text)
              LEFT JOIN public.cve_osv_package_advisory stored ON stored.id = candidate.id
             WHERE stored.revision IS NULL OR candidate.modified COLLATE "C" > stored.revision
             ORDER BY candidate.modified COLLATE "C" DESC, candidate.id
             LIMIT ${remainingBudget + 1}
          `;
          const histResults = await Promise.allSettled(
            histPending.slice(0, remainingBudget).map(revision => readRecord(ecosystem, revision))
          );
          const histRecords = histResults.flatMap(result =>
            result.status === 'fulfilled' ? [result.value] : []
          );
          records.push(...histRecords);
          if (histRecords.length === histPending.length) {
            backfillUpdate = { offset: slice.nextOffset, complete: slice.eof };
          }
        } else {
          backfillUpdate = { offset: slice.nextOffset, complete: slice.eof };
        }
      }
    }

    await saveRecords(sql, ecosystem, captured, headComplete, records, backfillUpdate);
    if (records.length < results.length) reportWarning('osv_package_documents_failed', ecosystem);
  } catch (error) {
    await saveRecords(sql, ecosystem, captured, false, []);
    throw error;
  }
}

const ecosystemShards: readonly (readonly Ecosystem[])[] = [
  ['npm', 'PyPI', 'crates.io', 'Go', 'Debian', 'Ubuntu', 'Alpine', '[EMPTY]'],
  ['RubyGems', 'Packagist', 'NuGet', 'Maven', 'Hex', 'SwiftURL', 'Linux'],
  ['Red Hat', 'Rocky Linux', 'AlmaLinux', 'SUSE', 'openSUSE', 'Wolfi', 'Chainguard'],
];

export async function collectOsvPackages(sql: postgres.Sql, shard?: number) {
  const target =
    shard === undefined
      ? ecosystems
      : (ecosystemShards[
          ((shard % ecosystemShards.length) + ecosystemShards.length) % ecosystemShards.length
        ] ?? ecosystems);
  const results = await Promise.allSettled(
    target.map(ecosystem => collectEcosystem(sql, ecosystem))
  );
  if (results.some(result => result.status === 'rejected')) {
    throw new Error('OSV package collection incomplete');
  }
}

export async function osvPackageFeed(sql: postgres.Sql) {
  const [sources, recent] = await Promise.all([
    sql<(PackageFeed['sources'][number] & { provider: 'OSV' })[]>`
      WITH status AS (
        SELECT min(checked_at) AS checked_at, count(*) = ${ecosystems.length} AND bool_and(complete) AS complete
          FROM public.cve_osv_package_source
      )
      SELECT feed.kind, 'OSV' AS provider,
             to_char(status.checked_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "checkedAt",
             status.complete,
             (SELECT count(*)::int FROM public.cve_osv_package_advisory a
               WHERE a.kind = feed.kind AND a.withdrawn_at IS NULL AND a.published_at IS NOT NULL
                 AND jsonb_array_length(a.packages) > 0
                 AND NOT EXISTS (SELECT 1 FROM public.cve_package_advisory ghsa
                                  WHERE ghsa.id = a.id AND ghsa.withdrawn_at IS NOT NULL)) AS total
        FROM (VALUES ('reviewed'), ('malware')) AS feed(kind) CROSS JOIN status
       WHERE status.checked_at IS NOT NULL
       ORDER BY feed.kind
    `,
    sql<PackageFeed['recent'][number][]>`
      SELECT a.id, a.cve_id AS "cveId", a.kind, a.advisory_url AS "advisoryUrl",
             to_char(a.published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "publishedAt",
             to_char(a.observed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "observedAt",
             jsonb_path_query_array(a.packages, '$[0 to 7]') AS packages
        FROM (VALUES ('reviewed'), ('malware')) AS feeds(kind)
        CROSS JOIN LATERAL (
          SELECT osv.* FROM public.cve_osv_package_advisory osv
           WHERE osv.kind = feeds.kind AND osv.withdrawn_at IS NULL AND osv.published_at IS NOT NULL
             AND jsonb_array_length(osv.packages) > 0
             AND NOT EXISTS (SELECT 1 FROM public.cve_package_advisory ghsa
                              WHERE ghsa.id = osv.id AND ghsa.withdrawn_at IS NOT NULL)
           ORDER BY osv.published_at DESC, osv.id DESC
           LIMIT 12
        ) a
       ORDER BY a.published_at DESC, a.id DESC
    `,
  ]);
  return { sources, recent };
}
