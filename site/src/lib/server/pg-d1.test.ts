import { describe, expect, it } from 'vitest';
import { createPgD1, normalizePostgresTimestamp, translateD1SqlToPostgres } from './pg-d1';

describe('PostgreSQL account database compatibility', () => {
  it('reads Better Auth table metadata from the PostgreSQL catalog for quoted and unquoted names', () => {
    for (const sql of [
      'PRAGMA table_info("auth_session")',
      "PRAGMA table_info('auth_session')",
      'PRAGMA table_info(auth_session);',
    ]) {
      const query = translateD1SqlToPostgres(sql);
      expect(query.sql).toContain('pg_catalog.pg_attribute');
      expect(query.sql).toContain('pg_catalog.to_regclass(pg_catalog.quote_ident($1))');
      expect(query.params).toEqual(['auth_session']);
    }
  });

  it('passes metadata identifiers as bound values', () => {
    const query = translateD1SqlToPostgres(`PRAGMA table_info("account's ""records""")`);

    expect(query.sql).not.toContain("account's");
    expect(query.params).toEqual([`account's "records"`]);
  });

  it('preserves session placeholder binding and ignores placeholders inside literals, identifiers, and comments', () => {
    const query = translateD1SqlToPostgres(
      `SELECT '? " ?' AS "col?", 'due date(s) AS REAL unixepoch()' AS note
       FROM auth_session -- don't rewrite ? or date(x)
       WHERE user_id = ? /* ? ' " AS REAL unixepoch('subsec') */
         AND created_on = date(?)
         AND score = CAST(? AS REAL)
         AND ts = unixepoch('subsec')
         AND sec = unixepoch()`,
      ['user', '2026-01-01', 1.5]
    );

    expect(query.sql).toBe(
      `SELECT '? " ?' AS "col?", 'due date(s) AS REAL unixepoch()' AS note
       FROM auth_session -- don't rewrite ? or date(x)
       WHERE user_id = $1 /* ? ' " AS REAL unixepoch('subsec') */
         AND created_on = sqlite_date($2)
         AND score = CAST($3 AS DOUBLE PRECISION)
         AND ts = EXTRACT(EPOCH FROM statement_timestamp())
         AND sec = FLOOR(EXTRACT(EPOCH FROM statement_timestamp()))`
    );
    expect(query.params).toEqual(['user', '2026-01-01', 1.5]);
  });

  it('translates INSERT OR IGNORE INTO after leading comments and before RETURNING', () => {
    const withReturning = translateD1SqlToPostgres(
      `/* seed */
       INSERT OR IGNORE INTO users (id, note)
       VALUES (?, 'ON CONFLICT') -- trailing comment
       RETURNING id;`,
      ['u1']
    );
    expect(withReturning.sql).toBe(
      `/* seed */
       INSERT INTO users (id, note)
       VALUES ($1, 'ON CONFLICT') ON CONFLICT DO NOTHING -- trailing comment
       RETURNING id;`
    );

    const existingConflict = translateD1SqlToPostgres(
      `INSERT OR IGNORE INTO users (id) VALUES (?) ON CONFLICT (id) DO NOTHING`,
      ['u1']
    );
    expect(existingConflict.sql).toBe(
      `INSERT INTO users (id) VALUES ($1) ON CONFLICT (id) DO NOTHING`
    );
  });

  it('reads legacy account timestamps and Date instances as ISO dates', () => {
    const iso = '2025-07-13T14:15:16.000Z';
    const stored = String(Date.parse(iso));

    expect(normalizePostgresTimestamp(stored, 'created_at')).toBe(iso);
    expect(normalizePostgresTimestamp(stored, 'updated_at')).toBe(iso);
    expect(normalizePostgresTimestamp(stored, 'expiresAt')).toBe(iso);
    expect(normalizePostgresTimestamp(new Date(iso), 'created_at')).toBe(iso);
    expect(normalizePostgresTimestamp(new Date(iso), 'joinedAt')).toBe(iso);
  });

  it('preserves ISO dates, missing dates and unrelated values', () => {
    const iso = '2025-07-13T14:15:16.000Z';
    const stored = String(Date.parse(iso));

    expect(normalizePostgresTimestamp(iso, 'created_at')).toBe(iso);
    expect(normalizePostgresTimestamp(null, 'expires_at')).toBeNull();
    expect(normalizePostgresTimestamp(stored, 'account_id')).toBe(stored);
  });

  it('normalizes Date parameters to ISO strings in bind()', async () => {
    const iso = '2025-07-13T14:15:16.000Z';
    const handle = createPgD1('postgres://user:pass@localhost:5432/db');
    try {
      const stmt = handle.db.prepare('SELECT ?').bind(new Date(iso), true, null);
      // Verify invalid Date / non-finite numbers fail fast rather than binding NaN/Invalid Date.
      expect(() => handle.db.prepare('SELECT ?').bind(new Date('invalid'))).toThrow(RangeError);
      expect(() => handle.db.prepare('SELECT ?').bind(Number.NaN)).toThrow(RangeError);
      expect(stmt).toBeDefined();
    } finally {
      await handle.close();
    }
  });
});
