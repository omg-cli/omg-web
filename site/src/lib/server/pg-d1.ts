import * as Schema from 'effect/Schema';
import { createPgD1 as connectPostgres, type PgQueryTags } from '../../../../shared/pg-d1';

export { translateD1SqlToPostgres } from '../../../../shared/pg-d1';

const isString = Schema.is(Schema.String);

const timestampColumns = new Set([
  'created_at',
  'updated_at',
  'expires_at',
  'access_token_expires_at',
  'refresh_token_expires_at',
  'createdAt',
  'expiresAt',
  'joinedAt',
]);

/** Older D1 rows store Unix milliseconds as PostgreSQL text. Better Auth expects date strings. */
export function normalizePostgresTimestamp<Value>(value: Value, column: string): Value | string {
  if (timestampColumns.has(column)) {
    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? value : value.toISOString();
    }
    if (isString(value) && /^\d{13}$/.test(value)) {
      return new Date(Number(value)).toISOString();
    }
  }
  return value;
}

export function createPgD1(connectionString: string, tags?: PgQueryTags) {
  return connectPostgres(connectionString, tags, normalizePostgresTimestamp);
}
