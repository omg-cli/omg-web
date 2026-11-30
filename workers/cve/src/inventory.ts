import { Schema } from 'effect';
import type postgres from 'postgres';

const timestamp = Schema.String.pipe(
  Schema.filter(value => {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
  })
);
const count = Schema.Number.pipe(Schema.int(), Schema.nonNegative());

export const cveInventory = Schema.Struct({
  asOf: timestamp,
  windowStart: timestamp,
  stored: count,
  published: count,
});

type CveInventory = typeof cveInventory.Type;

export async function countCveInventory(sql: postgres.Sql, now: Date): Promise<CveInventory> {
  const asOf = now.toISOString();
  const windowStart = new Date(now.getTime() - 24 * 60 * 60_000).toISOString();

  return sql.begin(async transaction => {
    await transaction`SET LOCAL statement_timeout = '2s'`;
    // Use one PostgreSQL snapshot for both counts, including all admitted records.
    const [counts] = await transaction<Pick<CveInventory, 'stored' | 'published'>[]>`
      SELECT count(*)::int AS stored,
             count(*) FILTER (WHERE state = 'PUBLISHED'
               AND published_at >= ${windowStart} AND published_at <= ${asOf})::int AS published
        FROM public.source_record
       WHERE source = 'cve'
    `;

    if (!counts) throw new Error('CVE inventory query returned no row');

    return Schema.decodeUnknownSync(cveInventory)({ asOf, windowStart, ...counts });
  });
}
