import { Schema } from 'effect';
import type postgres from 'postgres';
import { cveId } from './advisories.ts';

const searchPackageHit = Schema.Struct({
  ecosystem: Schema.String,
  name: Schema.String,
  advisories: Schema.Number,
  malware: Schema.Boolean,
  inKev: Schema.Boolean,
});

const searchAdvisoryHit = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal('cve', 'malware', 'advisory'),
  label: Schema.String,
  meta: Schema.String,
  url: Schema.String,
  inKev: Schema.Boolean,
});

export const searchResponse = Schema.Struct({
  query: Schema.String,
  packages: Schema.Array(searchPackageHit),
  advisories: Schema.Array(searchAdvisoryHit),
});

export type SearchResponse = typeof searchResponse.Type;

const packageDetailAdvisory = Schema.Struct({
  id: Schema.String,
  cveId: Schema.NullOr(Schema.String),
  isMalware: Schema.Boolean,
  summary: Schema.NullOr(Schema.String),
  severity: Schema.NullOr(Schema.String),
  aliases: Schema.Array(Schema.String),
  fixedVersions: Schema.Array(Schema.String),
  modifiedAt: Schema.NullOr(Schema.String),
  epss: Schema.NullOr(Schema.Number),
  inKev: Schema.Boolean,
  inEuvd: Schema.Boolean,
  url: Schema.String,
});

export const packageDetailResponse = Schema.Struct({
  ecosystem: Schema.String,
  name: Schema.String,
  malware: Schema.Boolean,
  activelyExploited: Schema.Boolean,
  advisories: Schema.Array(packageDetailAdvisory),
});

export type PackageDetailResponse = typeof packageDetailResponse.Type;

function escapeLike(value: string) {
  return value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_');
}

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

export function normalizeSearchQuery(raw: string | null): string | null {
  const trimmed = (raw ?? '').trim();
  if (trimmed.length < 2 || trimmed.length > 80) return null;
  if (hasControlCharacter(trimmed)) return null;
  return trimmed;
}

export async function searchIntelligence(
  sql: postgres.Sql,
  rawQuery: string
): Promise<SearchResponse> {
  const query = rawQuery.trim();
  const upper = query.toUpperCase();
  const lower = query.toLowerCase();
  const prefixLike = `${escapeLike(lower)}%`;
  const containsLike = `%${escapeLike(lower)}%`;
  const upperPrefixLike = `${escapeLike(upper)}%`;

  if (upper.startsWith('CVE-')) {
    const cves = await sql<{ id: string; state: string; modified_at: string; in_kev: boolean }[]>`
      SELECT r.id, r.state, r.modified_at,
             EXISTS (SELECT 1 FROM public.kev_annotation k WHERE k.cve_id = r.id) AS in_kev
        FROM public.source_record r
       WHERE r.id LIKE ${upperPrefixLike}
       ORDER BY in_kev DESC, r.modified_at DESC, r.id DESC
       LIMIT 10
    `;
    return {
      query,
      packages: [],
      advisories: cves.map(row => ({
        id: row.id,
        kind: 'cve',
        label: row.id,
        meta: `${row.state === 'PUBLISHED' ? 'Published' : row.state} · ${row.modified_at.slice(0, 10)}`,
        url: `/cves/${row.id}`,
        inKev: row.in_kev,
      })),
    };
  }

  const [packages, advisories] = await Promise.all([
    sql<
      { ecosystem: string; name: string; advisories: number; malware: boolean; in_kev: boolean }[]
    >`
      WITH matches AS (
        SELECT a.ecosystem, a.package_name AS name, a.id, a.is_malware,
               EXISTS (SELECT 1 FROM public.kev_annotation k WHERE k.cve_id = ANY(array_prepend(a.id, a.aliases))) AS in_kev
          FROM public.osv_package_advisory a
         WHERE lower(a.package_name) LIKE ${containsLike}
        UNION ALL
        SELECT pkg->>'ecosystem' AS ecosystem, pkg->>'name' AS name, c.id,
               (c.kind = 'malware' OR c.id LIKE 'MAL-%') AS is_malware,
               CASE WHEN c.cve_id IS NOT NULL
                    THEN EXISTS (SELECT 1 FROM public.kev_annotation k WHERE k.cve_id = c.cve_id)
                    ELSE false END AS in_kev
          FROM public.cve_osv_package_advisory c
          CROSS JOIN LATERAL jsonb_array_elements(c.packages) AS pkg
         WHERE c.withdrawn_at IS NULL
           AND lower(pkg->>'name') LIKE ${containsLike}
        UNION ALL
        SELECT pkg->>'ecosystem' AS ecosystem, pkg->>'name' AS name, g.id,
               (g.kind = 'malware') AS is_malware,
               CASE WHEN g.cve_id IS NOT NULL
                    THEN EXISTS (SELECT 1 FROM public.kev_annotation k WHERE k.cve_id = g.cve_id)
                    ELSE false END AS in_kev
          FROM public.cve_package_advisory g
          CROSS JOIN LATERAL jsonb_array_elements(g.packages) AS pkg
         WHERE g.withdrawn_at IS NULL
           AND lower(pkg->>'name') LIKE ${containsLike}
      )
      SELECT ecosystem, name,
             COUNT(DISTINCT id)::int AS advisories,
             bool_or(is_malware) AS malware,
             bool_or(in_kev) AS in_kev
        FROM matches
       GROUP BY ecosystem, name
       ORDER BY (lower(name) = ${lower}) DESC,
                (lower(name) LIKE ${prefixLike}) DESC,
                bool_or(is_malware) DESC,
                bool_or(in_kev) DESC,
                COUNT(DISTINCT id) DESC,
                name ASC
       LIMIT 8
    `,
    sql<
      {
        id: string;
        cve_id: string | null;
        is_malware: boolean;
        summary: string | null;
        ecosystem: string;
        package_name: string;
        advisory_url: string | null;
        in_kev: boolean;
      }[]
    >`
      WITH adv_hits AS (
        SELECT a.id,
               (SELECT alias FROM unnest(a.aliases) AS alias WHERE alias ~ '^CVE-[0-9]{4}-[0-9]{4,19}$' LIMIT 1) AS cve_id,
               a.is_malware, a.summary, a.ecosystem, a.package_name,
               NULL::text AS advisory_url,
               a.modified_at,
               EXISTS (SELECT 1 FROM public.kev_annotation k WHERE k.cve_id = ANY(array_prepend(a.id, a.aliases))) AS in_kev
          FROM public.osv_package_advisory a
         WHERE upper(a.id) LIKE ${upperPrefixLike}
        UNION ALL
        SELECT c.id, c.cve_id,
               (c.kind = 'malware' OR c.id LIKE 'MAL-%') AS is_malware,
               NULL::text AS summary,
               coalesce(c.packages->0->>'ecosystem', 'OSV') AS ecosystem,
               coalesce(c.packages->0->>'name', c.id) AS package_name,
               c.advisory_url,
               c.revision AS modified_at,
               CASE WHEN c.cve_id IS NOT NULL
                    THEN EXISTS (SELECT 1 FROM public.kev_annotation k WHERE k.cve_id = c.cve_id)
                    ELSE false END AS in_kev
          FROM public.cve_osv_package_advisory c
         WHERE c.withdrawn_at IS NULL AND upper(c.id) LIKE ${upperPrefixLike}
        UNION ALL
        SELECT g.id, g.cve_id,
               (g.kind = 'malware') AS is_malware,
               NULL::text AS summary,
               coalesce(g.packages->0->>'ecosystem', 'GitHub') AS ecosystem,
               coalesce(g.packages->0->>'name', g.id) AS package_name,
               g.advisory_url,
               to_char(g.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS modified_at,
               CASE WHEN g.cve_id IS NOT NULL
                    THEN EXISTS (SELECT 1 FROM public.kev_annotation k WHERE k.cve_id = g.cve_id)
                    ELSE false END AS in_kev
          FROM public.cve_package_advisory g
         WHERE g.withdrawn_at IS NULL AND upper(g.id) LIKE ${upperPrefixLike}
      ), dedup AS (
        SELECT DISTINCT ON (id) *
          FROM adv_hits
         ORDER BY id, (summary IS NOT NULL) DESC, modified_at DESC NULLS LAST
      )
      SELECT id, cve_id, is_malware, summary, ecosystem, package_name, advisory_url, in_kev
        FROM dedup
       ORDER BY is_malware DESC, in_kev DESC, modified_at DESC NULLS LAST, id DESC
       LIMIT 6
    `,
  ]);

  return {
    query,
    packages: packages.map(row => ({
      ecosystem: row.ecosystem,
      name: row.name,
      advisories: row.advisories,
      malware: row.malware,
      inKev: row.in_kev,
    })),
    advisories: advisories.map(row => ({
      id: row.id,
      kind: row.is_malware ? 'malware' : cveId.test(row.id) ? 'cve' : 'advisory',
      label: row.id,
      meta: `${row.ecosystem} · ${row.package_name}${row.summary ? ` — ${row.summary.slice(0, 64)}` : ''}`,
      url:
        row.cve_id && cveId.test(row.cve_id)
          ? `/cves/${row.cve_id}`
          : (row.advisory_url ?? `https://osv.dev/vulnerability/${encodeURIComponent(row.id)}`),
      inKev: row.in_kev,
    })),
  };
}

export async function packageDetails(
  sql: postgres.Sql,
  ecosystem: string,
  name: string
): Promise<PackageDetailResponse> {
  const ecoLower = ecosystem.trim().toLowerCase();
  const nameLower = name.trim().toLowerCase();

  const rows = await sql<
    {
      id: string;
      is_malware: boolean;
      summary: string | null;
      severity: string | null;
      aliases: string[];
      fixed_versions: string[];
      modified_at: string | null;
      advisory_url: string | null;
      epss: number | null;
      in_kev: boolean;
      in_euvd: boolean;
    }[]
  >`
    WITH combined AS (
      SELECT a.id, a.is_malware, a.summary, a.severity, a.aliases, a.fixed_versions, a.modified_at,
             NULL::text AS advisory_url
        FROM public.osv_package_advisory a
       WHERE lower(a.ecosystem) = ${ecoLower} AND lower(a.package_name) = ${nameLower}
      UNION ALL
      SELECT c.id,
             (c.kind = 'malware' OR c.id LIKE 'MAL-%') AS is_malware,
             NULL::text AS summary,
             NULL::text AS severity,
             CASE WHEN c.cve_id IS NOT NULL THEN ARRAY[c.cve_id] ELSE ARRAY[]::text[] END AS aliases,
             CASE WHEN NULLIF(pkg->>'fixed', '') IS NOT NULL THEN ARRAY[pkg->>'fixed'] ELSE ARRAY[]::text[] END AS fixed_versions,
             c.revision AS modified_at,
             c.advisory_url
        FROM public.cve_osv_package_advisory c
        CROSS JOIN LATERAL jsonb_array_elements(c.packages) AS pkg
       WHERE c.withdrawn_at IS NULL
         AND lower(pkg->>'ecosystem') = ${ecoLower}
         AND lower(pkg->>'name') = ${nameLower}
      UNION ALL
      SELECT g.id,
             (g.kind = 'malware') AS is_malware,
             NULL::text AS summary,
             NULL::text AS severity,
             CASE WHEN g.cve_id IS NOT NULL THEN ARRAY[g.cve_id] ELSE ARRAY[]::text[] END AS aliases,
             CASE WHEN NULLIF(pkg->>'fixed', '') IS NOT NULL THEN ARRAY[pkg->>'fixed'] ELSE ARRAY[]::text[] END AS fixed_versions,
             to_char(g.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS modified_at,
             g.advisory_url
        FROM public.cve_package_advisory g
        CROSS JOIN LATERAL jsonb_array_elements(g.packages) AS pkg
       WHERE g.withdrawn_at IS NULL
         AND lower(pkg->>'ecosystem') = ${ecoLower}
         AND lower(pkg->>'name') = ${nameLower}
    ), dedup AS (
      SELECT DISTINCT ON (id) *
        FROM combined
       ORDER BY id, (summary IS NOT NULL) DESC, modified_at DESC NULLS LAST
    )
    SELECT d.id, d.is_malware, d.summary, d.severity, d.aliases, d.fixed_versions, d.modified_at,
           d.advisory_url, ep.epss,
           EXISTS (SELECT 1 FROM public.kev_annotation k WHERE k.cve_id = ANY(array_prepend(d.id, d.aliases))) AS in_kev,
           EXISTS (SELECT 1 FROM public.euvd_exploited ev WHERE ev.cve_id = ANY(array_prepend(d.id, d.aliases))) AS in_euvd
      FROM dedup d
      LEFT JOIN LATERAL (
        SELECT e.epss
          FROM public.epss_scores e
         WHERE e.cve_id = ANY(array_prepend(d.id, d.aliases))
         ORDER BY e.epss DESC, e.cve_id
         LIMIT 1
      ) ep ON true
     ORDER BY d.is_malware DESC, (in_kev OR in_euvd) DESC, COALESCE(ep.epss, 0) DESC, d.modified_at DESC NULLS LAST, d.id DESC
     LIMIT 100
  `;

  return {
    ecosystem: ecosystem.trim(),
    name: name.trim(),
    malware: rows.some(row => row.is_malware),
    activelyExploited: rows.some(row => row.in_kev || row.in_euvd),
    advisories: rows.map(row => {
      const matchedCve = cveId.test(row.id)
        ? row.id
        : (row.aliases.find(alias => cveId.test(alias)) ?? null);
      return {
        id: row.id,
        cveId: matchedCve,
        isMalware: row.is_malware,
        summary: row.summary,
        severity: row.severity,
        aliases: row.aliases ?? [],
        fixedVersions: row.fixed_versions ?? [],
        modifiedAt: row.modified_at,
        epss: row.epss,
        inKev: row.in_kev,
        inEuvd: row.in_euvd,
        url: row.advisory_url ?? `https://osv.dev/vulnerability/${encodeURIComponent(row.id)}`,
      };
    }),
  };
}
