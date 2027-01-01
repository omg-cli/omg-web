import { Effect } from 'effect';

type D1QueryParam = string | number | null;

/**
 * Execute a parameterized D1 query and return the first matching row, or `null`.
 *
 * @param db - Cloudflare D1 database binding.
 * @param sql - Parameterized SQL statement.
 * @param params - Positional bind parameters.
 * @param onError - Maps a rejected D1 promise into the caller's typed error.
 * @returns An Effect resolving to the first row or `null`.
 */
export function queryFirst<E>(
  db: D1Database,
  sql: string,
  params: ReadonlyArray<D1QueryParam>,
  onError: (cause: unknown) => E
) {
  return Effect.tryPromise({
    try: () =>
      db
        .prepare(sql)
        .bind(...params)
        .first(),
    catch: onError,
  });
}

/**
 * Execute a parameterized D1 query and return the full `D1Result`.
 *
 * @param db - Cloudflare D1 database binding.
 * @param sql - Parameterized SQL statement.
 * @param params - Positional bind parameters.
 * @param onError - Maps a rejected D1 promise into the caller's typed error.
 * @returns An Effect resolving to the `D1Result`.
 */
export function queryAll<E>(
  db: D1Database,
  sql: string,
  params: ReadonlyArray<D1QueryParam>,
  onError: (cause: unknown) => E
) {
  return Effect.tryPromise({
    try: () =>
      db
        .prepare(sql)
        .bind(...params)
        .all(),
    catch: onError,
  });
}
