import type {
  D1Database,
  D1DatabaseSession,
  D1ExecResult,
  D1Meta,
  D1PreparedStatement,
  D1Result,
  D1SessionBookmark,
} from '@cloudflare/workers-types';
import postgres, { type Sql as PgClient } from 'postgres';
import * as Schema from 'effect/Schema';

type SqlParam = string | number | null | Uint8Array;
type UnsafeRunner = Pick<PgClient, 'unsafe'>;
type PgScalar = string | number | boolean | null | Uint8Array;
interface UnsafeRow {
  readonly [column: string]: PgScalar | undefined;
}

const isString = Schema.is(Schema.String);
const isNumber = Schema.is(Schema.Number);
const isBoolean = Schema.is(Schema.Boolean);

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

interface PreparedQuery {
  readonly sql: string;
  readonly params: SqlParam[];
}

const tableInfo =
  /^\s*PRAGMA\s+table_info\s*\(\s*(?:"((?:[^"]|"")*)"|'((?:[^']|'')*)'|([A-Za-z_][A-Za-z0-9_]*))\s*\)\s*;?\s*$/i;
const postgresTableInfo = `
  SELECT a.attnum - 1 AS cid,
         a.attname AS name,
         pg_catalog.format_type(a.atttypid, a.atttypmod) AS type,
         a.attnotnull::int AS "notnull",
         pg_catalog.pg_get_expr(d.adbin, d.adrelid) AS dflt_value,
         coalesce(pg_catalog.array_position(i.indkey::smallint[], a.attnum), 0) AS pk
  FROM pg_catalog.pg_attribute AS a
  LEFT JOIN pg_catalog.pg_attrdef AS d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
  LEFT JOIN pg_catalog.pg_index AS i ON i.indrelid = a.attrelid AND i.indisprimary
  WHERE a.attrelid = pg_catalog.to_regclass(pg_catalog.quote_ident($1))
    AND a.attnum > 0 AND NOT a.attisdropped
  ORDER BY a.attnum
`;

const RE_INSERT_OR_IGNORE = /INSERT\s+OR\s+IGNORE\s+INTO(?![A-Za-z0-9_$])/iuy;
const RE_UNIXEPOCH_SUBSEC = /unixepoch\s*\(\s*'subsec'\s*\)/iuy;
const RE_UNIXEPOCH = /unixepoch\s*\(\s*\)/iuy;
const RE_DATE_CALL = /date\s*\(/iuy;
const RE_AS_REAL = /AS\s+REAL(?![A-Za-z0-9_$])/iuy;
const RE_ON_CONFLICT = /ON\s+CONFLICT(?![A-Za-z0-9_$])/iuy;
const RE_RETURNING = /RETURNING(?![A-Za-z0-9_$])/iuy;

function matchSticky(pattern: RegExp, input: string, index: number): RegExpExecArray | null {
  pattern.lastIndex = index;
  return pattern.exec(input);
}

function finalizeStatement(
  stmt: string,
  insertOrIgnore: boolean,
  hasOnConflict: boolean,
  lastCodeEnd: number,
  returningCodeEnd: number | null
): string {
  if (!insertOrIgnore || hasOnConflict) return stmt;
  const insertAt = returningCodeEnd ?? lastCodeEnd;
  return `${stmt.slice(0, insertAt)} ON CONFLICT DO NOTHING${stmt.slice(insertAt)}`;
}

/**
 * Translates the SQLite/D1 SQL syntax used by omg-web into PostgreSQL SQL
 * compatible with the sqlite_date/datetime/julianday/json_extract/strftime
 * helper functions installed in omg_platform.
 */
export function translateD1SqlToPostgres(input: string, params: SqlParam[] = []): PreparedQuery {
  // Better Auth falls back to this D1 query to validate the real auth tables.
  const tableMatch = tableInfo.exec(input);
  if (tableMatch !== null) {
    const table =
      tableMatch[1] !== undefined
        ? tableMatch[1].replaceAll('""', '"')
        : tableMatch[2] !== undefined
          ? tableMatch[2].replaceAll("''", "'")
          : (tableMatch[3] ?? '');
    return { sql: postgresTableInfo, params: [table] };
  }

  let paramIdx = 0;
  let result = '';
  let stmt = '';
  let parenDepth = 0;
  let stmtStarted = false;
  let insertOrIgnore = false;
  let hasOnConflict = false;
  let lastCodeEnd = 0;
  let returningCodeEnd: number | null = null;

  for (let i = 0; i < input.length;) {
    const ch = input[i] ?? '';

    if (ch === "'" || ch === '"') {
      let end = i + 1;
      while (end < input.length) {
        if (input[end] === ch) {
          if (input[end + 1] === ch) {
            end += 2;
            continue;
          }
          end += 1;
          break;
        }
        end += 1;
      }
      stmt += input.slice(i, end);
      lastCodeEnd = stmt.length;
      stmtStarted = true;
      i = end;
      continue;
    }

    if (ch === '-' && input[i + 1] === '-') {
      const nl = input.indexOf('\n', i + 2);
      const end = nl === -1 ? input.length : nl + 1;
      stmt += input.slice(i, end);
      i = end;
      continue;
    }

    if (ch === '/' && input[i + 1] === '*') {
      let depth = 1;
      let end = i + 2;
      while (end < input.length && depth > 0) {
        if (input[end] === '/' && input[end + 1] === '*') {
          depth += 1;
          end += 2;
        } else if (input[end] === '*' && input[end + 1] === '/') {
          depth -= 1;
          end += 2;
        } else {
          end += 1;
        }
      }
      stmt += input.slice(i, end);
      i = end;
      continue;
    }

    if (/\s/u.test(ch)) {
      stmt += ch;
      i += 1;
      continue;
    }

    if (ch === ';' && parenDepth === 0) {
      result += finalizeStatement(
        stmt,
        insertOrIgnore,
        hasOnConflict,
        lastCodeEnd,
        returningCodeEnd
      );
      result += ';';
      stmt = '';
      stmtStarted = false;
      insertOrIgnore = false;
      hasOnConflict = false;
      lastCodeEnd = 0;
      returningCodeEnd = null;
      i += 1;
      continue;
    }

    if (ch === '(') {
      parenDepth += 1;
      stmt += ch;
      lastCodeEnd = stmt.length;
      stmtStarted = true;
      i += 1;
      continue;
    }

    if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1);
      stmt += ch;
      lastCodeEnd = stmt.length;
      stmtStarted = true;
      i += 1;
      continue;
    }

    if (ch === '?') {
      stmt += `$${++paramIdx}`;
      lastCodeEnd = stmt.length;
      stmtStarted = true;
      i += 1;
      continue;
    }

    const prev = i > 0 ? (input[i - 1] ?? '') : '';
    if (!/[A-Za-z0-9_$]/u.test(prev) && /[A-Za-z_$]/u.test(ch)) {
      if (!stmtStarted && parenDepth === 0) {
        const ignoreMatch = matchSticky(RE_INSERT_OR_IGNORE, input, i);
        if (ignoreMatch !== null) {
          stmt += 'INSERT INTO';
          lastCodeEnd = stmt.length;
          stmtStarted = true;
          insertOrIgnore = true;
          i += ignoreMatch[0].length;
          continue;
        }
      }

      const subsecMatch = matchSticky(RE_UNIXEPOCH_SUBSEC, input, i);
      if (subsecMatch !== null) {
        stmt += 'EXTRACT(EPOCH FROM statement_timestamp())';
        lastCodeEnd = stmt.length;
        stmtStarted = true;
        i += subsecMatch[0].length;
        continue;
      }

      const unixMatch = matchSticky(RE_UNIXEPOCH, input, i);
      if (unixMatch !== null) {
        stmt += 'FLOOR(EXTRACT(EPOCH FROM statement_timestamp()))';
        lastCodeEnd = stmt.length;
        stmtStarted = true;
        i += unixMatch[0].length;
        continue;
      }

      const dateMatch = matchSticky(RE_DATE_CALL, input, i);
      if (dateMatch !== null) {
        stmt += 'sqlite_date(';
        parenDepth += 1;
        lastCodeEnd = stmt.length;
        stmtStarted = true;
        i += dateMatch[0].length;
        continue;
      }

      const realMatch = matchSticky(RE_AS_REAL, input, i);
      if (realMatch !== null) {
        stmt += 'AS DOUBLE PRECISION';
        lastCodeEnd = stmt.length;
        stmtStarted = true;
        i += realMatch[0].length;
        continue;
      }

      if (parenDepth === 0 && insertOrIgnore) {
        const conflictMatch = matchSticky(RE_ON_CONFLICT, input, i);
        if (conflictMatch !== null) {
          hasOnConflict = true;
          stmt += conflictMatch[0];
          lastCodeEnd = stmt.length;
          stmtStarted = true;
          i += conflictMatch[0].length;
          continue;
        }

        const returningMatch = matchSticky(RE_RETURNING, input, i);
        if (returningMatch !== null && returningCodeEnd === null) {
          returningCodeEnd = lastCodeEnd;
        }
      }
    }

    stmt += ch;
    lastCodeEnd = stmt.length;
    stmtStarted = true;
    i += 1;
  }

  result += finalizeStatement(stmt, insertOrIgnore, hasOnConflict, lastCodeEnd, returningCodeEnd);
  return { sql: result, params };
}

function buildD1Meta(changes: number, rowsRead: number): D1Meta & Record<string, number | boolean> {
  return {
    duration: 0,
    size_after: 0,
    rows_read: rowsRead,
    rows_written: changes,
    last_row_id: 0,
    changed_db: changes > 0,
    changes,
  };
}

function normalizeParams(values: readonly unknown[]): SqlParam[] {
  return values.map(v => {
    if (v === undefined || v === null) return null;
    if (isBoolean(v)) return v ? 1 : 0;
    if (v instanceof Date) {
      if (Number.isNaN(v.getTime())) throw new RangeError('Invalid Date SQL parameter');
      return v.toISOString();
    }
    if (v instanceof ArrayBuffer) return new Uint8Array(v);
    if (isString(v) || v instanceof Uint8Array) return v;
    if (isNumber(v)) {
      if (!Number.isFinite(v)) throw new RangeError('Non-finite number SQL parameter');
      return v;
    }
    return String(v);
  });
}

interface PgQueryTags {
  readonly application: string;
  readonly route: string;
}

function encodeTagValue(v: string): string {
  return encodeURIComponent(v).replaceAll("'", '%27');
}

function formatCommenterSuffix(tags?: PgQueryTags): string {
  if (!tags) return '';
  return ` /*application='${encodeTagValue(tags.application)}',route='${encodeTagValue(tags.route)}'*/`;
}

async function execQuery<T>(
  runner: UnsafeRunner,
  sql: string,
  params: SqlParam[],
  commentSuffix: string
): Promise<{ rows: T[]; changes: number }> {
  const translated = translateD1SqlToPostgres(sql, params);
  const result = await runner.unsafe(translated.sql + commentSuffix, translated.params);
  // SAFETY: Callers supply the expected D1 row projection type T (matching D1Database.all/first contract).
  const rows = Array.from(result) as T[];
  const changes = isNumber(result.count) ? result.count : 0;
  return { rows, changes };
}

interface PgD1Handle {
  readonly db: D1Database;
  close(): Promise<void>;
}

/**
 * Creates a D1Database-compatible adapter backed by PlanetScale PostgreSQL
 * through Cloudflare Hyperdrive (PgBouncer transaction pooling on port 6432).
 */
export function createPgD1(connectionString: string, tags?: PgQueryTags): PgD1Handle {
  const commentSuffix = formatCommenterSuffix(tags);
  const client = postgres(connectionString, {
    max: 1,
    prepare: false,
    fetch_types: false,
    transform: {
      value: { from: (value, column) => normalizePostgresTimestamp(value, column.name) },
    },
    types: {
      bigint: {
        to: 20,
        from: [20],
        serialize: (x: number | string) => String(x),
        parse: (x: string) => Number(x),
      },
      numeric: {
        to: 1700,
        from: [1700],
        serialize: (x: number | string) => String(x),
        parse: (x: string) => Number(x),
      },
    },
  });

  const internals = new WeakMap<D1PreparedStatement, PreparedQuery>();

  const makeStatement = (sql: string, params: SqlParam[]): D1PreparedStatement => {
    function raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
    function raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
    async function raw<T = unknown[]>(options?: {
      columnNames?: boolean;
    }): Promise<T[] | [string[], ...T[]]> {
      const translated = translateD1SqlToPostgres(sql, params);
      const result = await client
        .unsafe(translated.sql + commentSuffix, translated.params)
        .values();
      // SAFETY: The caller supplies T for the selected column values.
      const rows = Array.from(result) as T[];
      return options?.columnNames ? [result.columns.map(column => column.name), ...rows] : rows;
    }

    const stmt: D1PreparedStatement = {
      bind(...values: unknown[]): D1PreparedStatement {
        return makeStatement(sql, normalizeParams(values));
      },
      async first<T = UnsafeRow>(colName?: string): Promise<T | null> {
        const { rows } = await execQuery<UnsafeRow>(client, sql, params, commentSuffix);
        const row = rows[0];
        if (!row) return null;
        if (colName !== undefined) {
          // SAFETY: Matches D1PreparedStatement.first(colName) contract returning the requested column or null.
          return (row[colName] ?? null) as T | null;
        }
        // SAFETY: Matches D1PreparedStatement.first<T>() contract returning the first row object.
        return row as T;
      },
      async run<T = UnsafeRow>(): Promise<D1Result<T>> {
        const { rows, changes } = await execQuery<T>(client, sql, params, commentSuffix);
        return {
          results: rows,
          success: true,
          meta: buildD1Meta(changes, rows.length),
        };
      },
      async all<T = UnsafeRow>(): Promise<D1Result<T>> {
        const { rows, changes } = await execQuery<T>(client, sql, params, commentSuffix);
        return {
          results: rows,
          success: true,
          meta: buildD1Meta(changes, rows.length),
        };
      },
      raw,
    };
    internals.set(stmt, { sql, params });
    return stmt;
  };

  const session: D1DatabaseSession = {
    prepare(query: string): D1PreparedStatement {
      return makeStatement(query, []);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      if (statements.length === 0) return [];
      const results: D1Result<T>[] = [];
      await client.begin(async tx => {
        for (const s of statements) {
          const internal = internals.get(s);
          if (!internal) {
            throw new Error('Invalid prepared statement passed to pg-d1 batch');
          }
          const { rows, changes } = await execQuery<T>(
            tx,
            internal.sql,
            internal.params,
            commentSuffix
          );
          results.push({
            results: rows,
            success: true,
            meta: buildD1Meta(changes, rows.length),
          });
        }
      });
      return results;
    },
    getBookmark(): D1SessionBookmark | null {
      return null;
    },
  };

  const db: D1Database = {
    prepare: session.prepare,
    batch: session.batch,
    async exec(query: string): Promise<D1ExecResult> {
      const translated = translateD1SqlToPostgres(query);
      await client.unsafe(translated.sql + commentSuffix, translated.params);
      return { count: 1, duration: 0 };
    },
    withSession(): D1DatabaseSession {
      return session;
    },
    dump(): Promise<ArrayBuffer> {
      return Promise.reject(new Error('D1 dump() is not supported on PostgreSQL backend'));
    },
  };

  return {
    db,
    async close(): Promise<void> {
      await client.end({ timeout: 5 });
    },
  };
}
