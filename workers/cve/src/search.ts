import { Schema } from 'effect';
import type postgres from 'postgres';
import { cveId } from './advisories.ts';
import { cveInventory } from './inventory.ts';
import { packageFeedSchema } from './package-advisories.ts';

const cveWindowMs = 30 * 24 * 60 * 60_000;
const cveCandidateLimit = 1_200;
const packageCandidateLimit = 1_000;
const cveLimit = 12;
const packageLimit = 8;
const timestamp = cveInventory.fields.asOf;
const packageAdvisory = packageFeedSchema.fields.recent.value;
const { ecosystem, name } = packageAdvisory.fields.packages.value.fields;

export function normalizeSearchQuery(raw: string): string | null {
  const query = raw.trim().replace(/\s+/gu, ' ');
  if (query.length < 2 || query.length > 120 || !query.isWellFormed()) return null;
  return /\p{Cc}/u.test(query) ? null : query;
}

export const cveSearchResult = Schema.Struct({
  query: Schema.String.pipe(Schema.filter(value => normalizeSearchQuery(value) === value)),
  asOf: timestamp,
  windowStart: timestamp,
  cves: Schema.Array(
    Schema.Struct({
      id: Schema.String.pipe(Schema.pattern(cveId)),
      title: Schema.NullOr(Schema.String),
      modifiedAt: timestamp,
    })
  ).pipe(Schema.maxItems(cveLimit)),
  packages: Schema.Array(
    packageAdvisory
      .pick('id', 'cveId', 'kind', 'advisoryUrl', 'publishedAt')
      .pipe(Schema.extend(Schema.Struct({ ecosystem, name })))
  ).pipe(Schema.maxItems(packageLimit)),
  cveCandidatesLimited: Schema.Boolean,
  cveResultsLimited: Schema.Boolean,
  packageCandidatesLimited: Schema.Boolean,
  packageResultsLimited: Schema.Boolean,
});

export type CveSearchResult = typeof cveSearchResult.Type;

export async function searchCveInventory(
  sql: postgres.Sql,
  query: string,
  now: Date
): Promise<CveSearchResult> {
  const normalized = normalizeSearchQuery(query);
  if (normalized === null) throw new Error('Invalid CVE search query');

  const asOf = now.toISOString();
  const windowStart = new Date(now.getTime() - cveWindowMs).toISOString();

  return sql.begin('ISOLATION LEVEL REPEATABLE READ READ ONLY', async transaction => {
    await transaction`SET LOCAL statement_timeout = '2500ms'`;
    // Apply the existing revision index before examining the CNA payload.
    const [cveSearch] = await transaction`
      WITH recent AS MATERIALIZED (
        SELECT id, modified_at, payload_jsonb, payload_raw
          FROM public.source_record
         WHERE source = 'cve' AND state = 'PUBLISHED'
           AND modified_at >= ${windowStart} AND modified_at <= ${asOf}
         ORDER BY modified_at DESC, id DESC
         LIMIT ${cveCandidateLimit + 1}
      ), bounded AS MATERIALIZED (
        SELECT id, modified_at, payload_jsonb, payload_raw
          FROM recent
         ORDER BY modified_at DESC, id DESC
         LIMIT ${cveCandidateLimit}
      ), candidates AS MATERIALIZED (
        SELECT id, modified_at, coalesce(
                 payload_jsonb #> '{containers,cna}',
                 CASE WHEN payload_raw IS NOT NULL AND pg_input_is_valid(payload_raw, 'jsonb')
                   THEN payload_raw::jsonb #> '{containers,cna}' END
               ) AS cna
          FROM bounded
         WHERE strpos(lower(coalesce(payload_raw, payload_jsonb::text)), lower(${normalized}::text)) > 0
      ), matched AS MATERIALIZED (
        SELECT id, modified_at AS "modifiedAt",
               NULLIF(left(coalesce(nullif(cna->>'title', ''), cna #>> '{affected,0,product}'), 220), '') AS title
          FROM candidates CROSS JOIN (SELECT lower(${normalized}::text) AS needle) q
         WHERE strpos(lower(cna->>'title'), needle) > 0
            OR EXISTS (
              SELECT 1 FROM jsonb_path_query(cna, '$.descriptions[*].value ? (@.type() == "string")') description
               WHERE strpos(lower(description #>> '{}'), needle) > 0
            )
            OR EXISTS (
              SELECT 1 FROM jsonb_path_query(cna, '$.affected[*]') product
               WHERE strpos(lower(concat_ws(' ', product->>'vendor', product->>'product')), needle) > 0
            )
         ORDER BY modified_at DESC, id DESC
         LIMIT ${cveLimit + 1}
      )
      SELECT (SELECT count(*) > ${cveCandidateLimit} FROM recent) AS "cveCandidatesLimited",
             (SELECT count(*) > ${cveLimit} FROM matched) AS "cveResultsLimited",
             coalesce(jsonb_agg(m ORDER BY "modifiedAt" DESC, id DESC), '[]'::jsonb) AS cves
        FROM (SELECT * FROM matched ORDER BY "modifiedAt" DESC, id DESC LIMIT ${cveLimit}) m
    `;

    await transaction`SET LOCAL statement_timeout = '1200ms'`;
    const [packageSearch] = await transaction`
      WITH kinds(kind) AS (VALUES ('reviewed'), ('malware')),
      recent AS MATERIALIZED (
        SELECT 1 AS priority, advisory.*
          FROM kinds CROSS JOIN LATERAL (
            SELECT id, cve_id, kind, advisory_url, published_at, packages
              FROM public.cve_package_advisory
             WHERE kind = kinds.kind AND withdrawn_at IS NULL AND published_at <= ${now}
             ORDER BY published_at DESC, id DESC
             LIMIT ${packageCandidateLimit + 1}
          ) advisory
        UNION ALL
        SELECT 2 AS priority, advisory.*
          FROM kinds CROSS JOIN LATERAL (
            SELECT id, cve_id, kind, advisory_url, published_at, packages
              FROM public.cve_osv_package_advisory
             WHERE kind = kinds.kind AND withdrawn_at IS NULL AND published_at IS NOT NULL
               AND published_at <= ${now} AND jsonb_array_length(packages) > 0
             ORDER BY published_at DESC, id DESC
             LIMIT ${packageCandidateLimit + 1}
          ) advisory
      ), candidates AS (
        SELECT recent.*, row_number() OVER (
          PARTITION BY priority, kind ORDER BY published_at DESC, id DESC
        ) AS position
          FROM recent
      ), coordinates AS (
        SELECT DISTINCT ON (a.id, lower(p.ecosystem), lower(p.name))
               a.id, a.cve_id, a.kind, a.advisory_url, a.published_at, p.ecosystem, p.name,
               lower(p.name) = needle AS exact_name
          FROM candidates a
          CROSS JOIN (SELECT lower(${normalized}::text) AS needle) q
          CROSS JOIN LATERAL jsonb_path_query(
            a.packages, '$[*] ? (@.ecosystem.type() == "string" && @.name.type() == "string")'
          ) AS entries(entry)
          CROSS JOIN LATERAL (SELECT entry->>'ecosystem' AS ecosystem, entry->>'name' AS name) p
         WHERE a.position <= ${packageCandidateLimit}
           AND strpos(lower(p.name), needle) > 0
           AND p.ecosystem <> ''
           AND (a.priority = 1 OR NOT EXISTS (
             SELECT 1 FROM public.cve_package_advisory ghsa
              WHERE ghsa.id = a.id AND ghsa.withdrawn_at IS NOT NULL
           ))
         ORDER BY a.id, lower(p.ecosystem), lower(p.name), a.priority, p.ecosystem, p.name
      ), matched AS MATERIALIZED (
        SELECT id, cve_id AS "cveId", kind, advisory_url AS "advisoryUrl", ecosystem, name,
               to_char(published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "publishedAt",
               row_number() OVER (
                 ORDER BY exact_name DESC, published_at DESC, id DESC, ecosystem, name
               ) AS position
          FROM coordinates
         ORDER BY position
         LIMIT ${packageLimit + 1}
      )
      SELECT EXISTS (SELECT 1 FROM candidates WHERE position > ${packageCandidateLimit}) AS "packageCandidatesLimited",
             (SELECT count(*) > ${packageLimit} FROM matched) AS "packageResultsLimited",
             coalesce(jsonb_agg(to_jsonb(m) - 'position' ORDER BY position), '[]'::jsonb) AS packages
        FROM matched m WHERE position <= ${packageLimit}
    `;

    return Schema.decodeUnknownSync(cveSearchResult)({
      query: normalized,
      asOf,
      windowStart,
      ...cveSearch,
      ...packageSearch,
    });
  });
}
