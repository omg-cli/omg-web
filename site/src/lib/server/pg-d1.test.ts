import { describe, expect, it } from 'vitest';
import {
  createPgD1FromClient,
  isReadOnlySelectSql,
  type PgD1Client,
} from '../../../../shared/pg-d1';
import { createPgD1, normalizePostgresTimestamp, translateD1SqlToPostgres } from './pg-d1';

interface StubRow {
  readonly id?: string;
  readonly user_id?: string | number | null | Uint8Array;
  readonly provider?: string;
  readonly total?: number;
  readonly ok?: number;
  readonly count?: number;
}

interface StubQueryLog {
  readonly sql: string;
  readonly params: ReadonlyArray<string | number | null | Uint8Array>;
}

function makeStubResult(rows: ReadonlyArray<StubRow>, count = 0) {
  return {
    count,
    [Symbol.iterator]: () => rows[Symbol.iterator](),
  };
}

function makeStubClient(
  handler: (
    sql: string,
    params: ReadonlyArray<string | number | null | Uint8Array>
  ) => Promise<{ readonly count: number; [Symbol.iterator](): Iterator<StubRow> }>
) {
  const clientUnsafeCalls: StubQueryLog[] = [];
  const txUnsafeCalls: StubQueryLog[] = [];
  let beginCalls = 0;

  const makePending = (
    log: StubQueryLog[],
    sql: string,
    params: ReadonlyArray<string | number | null | Uint8Array> = []
  ) => {
    log.push({ sql, params });
    const promise = handler(sql, params);
    return Object.assign(promise, {
      values: () =>
        Promise.resolve({
          columns: [],
          [Symbol.iterator]: () => [][Symbol.iterator](),
        }),
    });
  };

  const client: PgD1Client = {
    unsafe: (sql, params) => makePending(clientUnsafeCalls, sql, params),
    begin: async callback => {
      beginCalls += 1;
      return callback({
        unsafe: (sql, params) => makePending(txUnsafeCalls, sql, params),
      });
    },
    end: () => Promise.resolve(),
  };

  return {
    client,
    clientUnsafeCalls,
    txUnsafeCalls,
    getBeginCalls: () => beginCalls,
  };
}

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

describe('pg-d1 batch read-only optimization', () => {
  it('classifies single read-only SELECT and WITH ... SELECT queries safely', () => {
    expect(
      isReadOnlySelectSql('SELECT id, updated_at, created_at FROM auth_session WHERE user_id = ?')
    ).toBe(true);
    expect(isReadOnlySelectSql('/* leading */ SELECT 1; -- trailing')).toBe(true);
    expect(
      isReadOnlySelectSql(
        `WITH active AS (SELECT id FROM machines WHERE is_active = 1)
         SELECT id, 'INSERT INTO fake' AS note, "delete" FROM active -- UPDATE ignored`
      )
    ).toBe(true);
    expect(
      isReadOnlySelectSql(
        'WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < 3) SELECT n FROM seq'
      )
    ).toBe(true);

    // Writes, DDL, locking, data-modifying CTEs, and multi-statement SQL must stay transactional.
    expect(isReadOnlySelectSql('INSERT INTO users (id) VALUES (?)')).toBe(false);
    expect(isReadOnlySelectSql('UPDATE auth_user SET name = ? WHERE id = ?')).toBe(false);
    expect(isReadOnlySelectSql('DELETE FROM auth_session WHERE id = ?')).toBe(false);
    expect(isReadOnlySelectSql('CREATE TABLE foo (id int)')).toBe(false);
    expect(isReadOnlySelectSql('WITH d AS (DELETE FROM t RETURNING id) SELECT id FROM d')).toBe(
      false
    );
    expect(isReadOnlySelectSql('WITH cte AS (SELECT 1) INSERT INTO t SELECT * FROM cte')).toBe(
      false
    );
    expect(isReadOnlySelectSql('SELECT * FROM machines FOR UPDATE')).toBe(false);
    expect(isReadOnlySelectSql('SELECT * FROM machines FOR SHARE')).toBe(false);
    expect(isReadOnlySelectSql('SELECT * INTO backup_users FROM users')).toBe(false);
    expect(isReadOnlySelectSql('SELECT 1; SELECT 2')).toBe(false);
    expect(isReadOnlySelectSql('PRAGMA table_info(auth_session)')).toBe(false);
  });

  it('skips BEGIN/COMMIT for read-only batches while preserving ordering and errors', async () => {
    const stub = makeStubClient(async (sql, params) => {
      if (sql.includes('auth_session')) {
        return makeStubResult([{ id: 's1', user_id: params[0] ?? null }], 0);
      }
      if (sql.includes('auth_account')) {
        return makeStubResult([{ provider: 'github', user_id: params[0] ?? null }], 0);
      }
      if (sql.includes('boom')) {
        throw new Error('query failed');
      }
      return makeStubResult([{ ok: 1 }], 0);
    });

    const handle = createPgD1FromClient(stub.client);
    try {
      expect(await handle.db.batch([])).toEqual([]);
      expect(stub.getBeginCalls()).toBe(0);

      const results = await handle.db.batch([
        handle.db.prepare('SELECT id FROM auth_session WHERE user_id = ?').bind('u1'),
        handle.db
          .prepare(
            'WITH acc AS (SELECT provider FROM auth_account WHERE user_id = ?) SELECT * FROM acc'
          )
          .bind('u1'),
      ]);

      expect(stub.getBeginCalls()).toBe(0);
      expect(stub.txUnsafeCalls).toHaveLength(0);
      expect(stub.clientUnsafeCalls).toHaveLength(2);
      expect(results.map(r => r.results)).toEqual([
        [{ id: 's1', user_id: 'u1' }],
        [{ provider: 'github', user_id: 'u1' }],
      ]);
      expect(results.every(r => r.success)).toBe(true);

      await expect(
        handle.db.batch([handle.db.prepare('SELECT 1'), handle.db.prepare('SELECT boom FROM t')])
      ).rejects.toThrow('query failed');
      expect(stub.getBeginCalls()).toBe(0);
    } finally {
      await handle.close();
    }
  });

  it('uses a transaction for batches containing writes or DDL', async () => {
    const stub = makeStubClient(async sql => {
      if (sql.startsWith('INSERT')) {
        return makeStubResult([], 1);
      }
      return makeStubResult([{ total: 1 }], 0);
    });

    const handle = createPgD1FromClient(stub.client);
    try {
      const results = await handle.db.batch([
        handle.db.prepare('INSERT INTO audit_log (id) VALUES (?)').bind('a1'),
        handle.db.prepare('SELECT COUNT(*) AS total FROM audit_log'),
      ]);

      expect(stub.getBeginCalls()).toBe(1);
      expect(stub.clientUnsafeCalls).toHaveLength(0);
      expect(stub.txUnsafeCalls).toHaveLength(2);
      expect(results[0]?.meta.changes).toBe(1);
      expect(results[1]?.results).toEqual([{ total: 1 }]);
    } finally {
      await handle.close();
    }
  });
});
