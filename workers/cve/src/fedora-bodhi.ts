import { Schema } from 'effect';
import type postgres from 'postgres';
import { cveId } from './advisories.ts';
import type { PackageFeed } from './package-advisories.ts';
import { discardResponseBody, readLimitedText } from './sources.ts';

const bodhiApiUrl =
  'https://bodhi.fedoraproject.org/updates/?type=security&status=stable&rows_per_page=25';
const bodhiBaseUrl = 'https://bodhi.fedoraproject.org/updates/';
const responseLimitBytes = 2 * 1024 * 1024;
const cvePattern = /\bCVE-\d{4}-\d{4,19}\b/gu;
const updateIdPattern = /^FEDORA-[A-Za-z0-9-]{4,64}$/u;

const bodhiUpdate = Schema.Struct({
  updateid: Schema.NullOr(Schema.String),
  date_pushed: Schema.optional(Schema.NullOr(Schema.String)),
  date_modified: Schema.optional(Schema.NullOr(Schema.String)),
  date_submitted: Schema.optional(Schema.NullOr(Schema.String)),
  release: Schema.optional(Schema.Struct({ name: Schema.String })),
  builds: Schema.optional(Schema.Array(Schema.Struct({ nvr: Schema.String }))),
  bugs: Schema.optional(
    Schema.Array(Schema.Struct({ title: Schema.optional(Schema.NullOr(Schema.String)) }))
  ),
});

const bodhiResponse = Schema.Struct({
  updates: Schema.Array(bodhiUpdate).pipe(Schema.maxItems(50)),
});

type PackageEntry = PackageFeed['recent'][number]['packages'][number];

interface FedoraBodhiRecord {
  id: string;
  cveId: string | null;
  kind: 'reviewed';
  advisoryUrl: string;
  published: string;
  modified: string;
  packages: PackageEntry[];
}

/**
 * Splits an RPM NVR string (`name-version-release`, where `name` may contain hyphens)
 * into `{ name, version }` (e.g. `python3-urllib3-2.2.3-1.fc41` -> `{ name: 'python3-urllib3', version: '2.2.3-1.fc41' }`).
 */
export function splitRpmNvr(nvr: string): { name: string; version: string } | null {
  const lastDash = nvr.lastIndexOf('-');
  if (lastDash <= 0) return null;
  const secondLastDash = nvr.lastIndexOf('-', lastDash - 1);
  if (secondLastDash <= 0) return null;
  const name = nvr.slice(0, secondLastDash).trim();
  const version = nvr.slice(secondLastDash + 1).trim();
  if (!name || !version) return null;
  return { name, version };
}

function normalizeBodhiTime(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const isoCandidate = trimmed.includes('T') ? trimmed : `${trimmed.replace(' ', 'T')}Z`;
  const millis = Date.parse(isoCandidate);
  if (!Number.isFinite(millis)) return null;
  return new Date(millis).toISOString();
}

function fedoraEcosystem(releaseName: string | undefined): string {
  const match = /^F(\d+)$/iu.exec(releaseName ?? '');
  return match?.[1] ? `Fedora:${match[1]}` : 'Fedora';
}

const bodhiResponseJson = Schema.parseJson(bodhiResponse);

export function parseFedoraBodhi(rawJson: string): FedoraBodhiRecord[] {
  const decoded = Schema.decodeUnknownSync(bodhiResponseJson)(rawJson);
  const records: FedoraBodhiRecord[] = [];

  for (const update of decoded.updates) {
    const id = update.updateid?.trim() ?? '';
    if (!updateIdPattern.test(id)) continue;

    const published =
      normalizeBodhiTime(update.date_pushed) ?? normalizeBodhiTime(update.date_submitted);
    const modified = normalizeBodhiTime(update.date_modified) ?? published;
    if (!published || !modified) continue;

    const ecosystem = fedoraEcosystem(update.release?.name);
    const packages: PackageEntry[] = [];
    for (const build of update.builds ?? []) {
      const parsed = splitRpmNvr(build.nvr);
      if (!parsed) continue;
      packages.push({
        ecosystem,
        name: parsed.name,
        range: `< ${parsed.version}`,
        fixed: parsed.version,
      });
    }
    if (!packages.length) continue;

    let firstCve: string | null = null;
    for (const bug of update.bugs ?? []) {
      const match = bug.title?.match(cvePattern)?.find(candidate => cveId.test(candidate));
      if (match) {
        firstCve = match;
        break;
      }
    }

    records.push({
      id,
      cveId: firstCve,
      kind: 'reviewed',
      advisoryUrl: bodhiBaseUrl + id,
      published,
      modified: modified >= published ? modified : published,
      packages,
    });
  }

  return records;
}

export async function collectFedoraBodhi(sql: postgres.Sql): Promise<void> {
  const captured = new Date();
  try {
    const response = await fetch(bodhiApiUrl, {
      headers: { Accept: 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      discardResponseBody(response);
      throw new Error(`Fedora Bodhi returned HTTP ${response.status}`);
    }
    const body = await readLimitedText(response, responseLimitBytes);
    const records = parseFedoraBodhi(body);

    await sql.begin(async transaction => {
      await transaction`SET LOCAL statement_timeout = '8s'`;
      if (records.length) {
        await transaction`
          INSERT INTO public.cve_osv_package_advisory AS stored (
            id, cve_id, kind, advisory_url, published_at, revision, withdrawn_at, observed_at, packages
          )
          SELECT id, "cveId", kind, "advisoryUrl", published, modified, NULL::timestamptz, ${captured}, packages
            FROM jsonb_to_recordset(${JSON.stringify(records)}::text::jsonb)
                 AS record(id text, "cveId" text, kind text, "advisoryUrl" text, published timestamptz,
                           modified text, packages jsonb)
           ORDER BY id
          ON CONFLICT (id) DO UPDATE SET
            cve_id = excluded.cve_id,
            published_at = excluded.published_at,
            revision = excluded.revision,
            packages = excluded.packages
          WHERE excluded.revision > stored.revision
        `;
      }
      await transaction`
        INSERT INTO public.cve_osv_package_source AS stored (ecosystem, checked_at, successful_at, complete)
        VALUES ('Fedora', ${captured}, ${captured}::timestamptz, TRUE)
        ON CONFLICT (ecosystem) DO UPDATE SET
          checked_at = excluded.checked_at,
          successful_at = excluded.successful_at,
          complete = TRUE
        WHERE excluded.checked_at >= stored.checked_at
      `;
    });
  } catch (error) {
    await sql`
      INSERT INTO public.cve_osv_package_source AS stored (ecosystem, checked_at, complete)
      VALUES ('Fedora', ${captured}, FALSE)
      ON CONFLICT (ecosystem) DO UPDATE SET checked_at = excluded.checked_at, complete = FALSE
      WHERE excluded.checked_at >= stored.checked_at
    `;
    throw error;
  }
}
