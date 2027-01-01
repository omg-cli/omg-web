import { Effect } from 'effect';
import * as Schema from 'effect/Schema';
import type { SiteSessionRole } from '../../../../../shared/site-session';
import { BoundedBodyTooLarge, BoundedBodyUnavailable } from '../../bounded-body';
import { readBoundedUtf8 } from '../bounded-form.server';
import {
  LicensingSummaryBodyTooLarge,
  LicensingSummaryInvalidInput,
  LicensingSummaryInvalidPayload,
  LicensingSummaryServiceUnavailable,
  LicensingSummaryWorkerRejected,
  type LicensingServiceOperation,
  type LicensingSummaryError,
} from './errors.server';
import { NonEmptyString, type LicensingBoundaryInput } from './schemas.server';

export const INTERNAL_ORIGIN = 'https://omg-saas.internal';

export interface LicensingSummaryIdentity {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly emailVerified: boolean;
  readonly sessionId?: string;
}

interface LicensingRoleStatement {
  bind(...values: Array<unknown>): {
    first(columnName?: string): Promise<LicensingBoundaryInput>;
  };
}

interface LicensingSummaryDatabase {
  prepare(sql: string): LicensingRoleStatement;
}

interface LicensingSummaryService {
  fetch(request: Request): Promise<Response>;
}

export interface LicensingSummaryEnvironment {
  readonly DB: LicensingSummaryDatabase;
  readonly SVELTE_BFF_SECRET: string;
  readonly LICENSING_API: LicensingSummaryService;
}

export interface LicensingServiceSession {
  readonly role: SiteSessionRole;
  readonly token: string;
}

export function parseLicensingInput<S extends Schema.Top>(
  schema: S,
  value: LicensingBoundaryInput,
  reason: string
): Effect.Effect<S['Type'], LicensingSummaryInvalidInput, S['DecodingServices']> {
  return Schema.decodeUnknownEffect(schema)(value).pipe(
    Effect.mapError(cause => new LicensingSummaryInvalidInput(reason, cause))
  );
}

function fetchCheckedResponse(
  service: LicensingSummaryService,
  request: Request,
  operation: LicensingServiceOperation
): Effect.Effect<Response, LicensingSummaryServiceUnavailable | LicensingSummaryWorkerRejected> {
  return Effect.tryPromise({
    try: () => service.fetch(request),
    catch: cause => new LicensingSummaryServiceUnavailable(cause),
  }).pipe(
    Effect.flatMap(response =>
      response.ok
        ? Effect.succeed(response)
        : Effect.tryPromise({
            try: async () => {
              await response.body?.cancel().catch(() => undefined);
            },
            catch: () => undefined,
          }).pipe(
            Effect.ignore,
            Effect.flatMap(() =>
              Effect.fail(new LicensingSummaryWorkerRejected(operation, response.status))
            )
          )
    )
  );
}

function readBoundedJson(
  response: Response,
  operation: LicensingServiceOperation,
  limit: number
): Effect.Effect<
  LicensingBoundaryInput,
  LicensingSummaryBodyTooLarge | LicensingSummaryInvalidPayload
> {
  return Effect.tryPromise({
    try: async () => JSON.parse(await readBoundedUtf8(response, limit)),
    catch: cause => {
      if (cause instanceof BoundedBodyTooLarge) {
        return new LicensingSummaryBodyTooLarge(operation);
      }
      if (cause instanceof BoundedBodyUnavailable) {
        return new LicensingSummaryInvalidPayload(operation);
      }
      return new LicensingSummaryInvalidPayload(operation, cause);
    },
  });
}

export function parseWorkerPayload<S extends Schema.Top>(
  schema: S,
  value: LicensingBoundaryInput,
  operation: LicensingServiceOperation
): Effect.Effect<S['Type'], LicensingSummaryInvalidPayload, S['DecodingServices']> {
  return Schema.decodeUnknownEffect(schema)(value).pipe(
    Effect.mapError(cause => new LicensingSummaryInvalidPayload(operation, cause))
  );
}

export function fetchWorkerPayload<S extends Schema.Top>(
  service: LicensingSummaryService,
  request: Request,
  operation: LicensingServiceOperation,
  limit: number,
  schema: S
): Effect.Effect<
  S['Type'],
  | LicensingSummaryServiceUnavailable
  | LicensingSummaryWorkerRejected
  | LicensingSummaryBodyTooLarge
  | LicensingSummaryInvalidPayload,
  S['DecodingServices']
> {
  return fetchCheckedResponse(service, request, operation).pipe(
    Effect.flatMap(response => readBoundedJson(response, operation, limit)),
    Effect.flatMap(json => parseWorkerPayload(schema, json, operation))
  );
}

type PrivateWorkerRequest =
  | { readonly method: 'GET' | 'DELETE' }
  | { readonly method: 'POST' | 'PUT'; readonly body: LicensingBoundaryInput };

/** Execute one authenticated private request without decoding a streaming response. */
export function requestPrivateWorkerResponse(
  env: LicensingSummaryEnvironment,
  session: LicensingServiceSession,
  path: `/${string}`,
  operation: LicensingServiceOperation,
  method: 'GET' | 'POST' = 'GET'
): Effect.Effect<Response, LicensingSummaryServiceUnavailable | LicensingSummaryWorkerRejected> {
  return fetchCheckedResponse(
    env.LICENSING_API,
    new Request(`${INTERNAL_ORIGIN}${path}`, {
      method,
      headers: { Authorization: `Bearer ${session.token}` },
    }),
    operation
  );
}

/** Execute one authenticated Worker request and decode its bounded JSON response. */
export function requestPrivateWorkerPayload<S extends Schema.Top>(
  env: LicensingSummaryEnvironment,
  session: LicensingServiceSession,
  path: `/${string}`,
  operation: LicensingServiceOperation,
  limit: number,
  schema: S,
  request: PrivateWorkerRequest
): Effect.Effect<
  S['Type'],
  | LicensingSummaryServiceUnavailable
  | LicensingSummaryWorkerRejected
  | LicensingSummaryBodyTooLarge
  | LicensingSummaryInvalidPayload,
  S['DecodingServices']
> {
  return fetchWorkerPayload(
    env.LICENSING_API,
    new Request(
      `${INTERNAL_ORIGIN}${path}`,
      !('body' in request)
        ? {
            method: request.method,
            headers: { Authorization: `Bearer ${session.token}` },
          }
        : {
            method: request.method,
            headers: {
              Authorization: `Bearer ${session.token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(request.body),
          }
    ),
    operation,
    limit,
    schema
  );
}

export function loadPrivateWorkerPayload<S extends Schema.Top>(
  env: LicensingSummaryEnvironment,
  session: LicensingServiceSession,
  path: `/${string}`,
  operation: LicensingServiceOperation,
  limit: number,
  schema: S
): Effect.Effect<
  S['Type'],
  | LicensingSummaryServiceUnavailable
  | LicensingSummaryWorkerRejected
  | LicensingSummaryBodyTooLarge
  | LicensingSummaryInvalidPayload,
  S['DecodingServices']
> {
  return requestPrivateWorkerPayload(env, session, path, operation, limit, schema, {
    method: 'GET',
  });
}

/** Send a bounded JSON request through an authenticated private Worker session. */
export function sendPrivateWorkerPayload<S extends Schema.Top>(
  env: LicensingSummaryEnvironment,
  session: LicensingServiceSession,
  path: `/${string}`,
  operation: LicensingServiceOperation,
  limit: number,
  schema: S,
  body: LicensingBoundaryInput
): Effect.Effect<
  S['Type'],
  | LicensingSummaryServiceUnavailable
  | LicensingSummaryWorkerRejected
  | LicensingSummaryBodyTooLarge
  | LicensingSummaryInvalidPayload,
  S['DecodingServices']
> {
  return requestPrivateWorkerPayload(env, session, path, operation, limit, schema, {
    method: 'POST',
    body,
  });
}

function internalWorkerPayload<S extends Schema.Top>(
  env: LicensingSummaryEnvironment,
  path: `/${string}`,
  operation: LicensingServiceOperation,
  limit: number,
  schema: S,
  init:
    | { readonly method: 'GET'; readonly trustedClientIp?: string | null }
    | {
        readonly method: 'POST';
        readonly body: LicensingBoundaryInput;
      }
): Effect.Effect<S['Type'], LicensingSummaryError, S['DecodingServices']> {
  return Effect.gen(function* () {
    const secret = yield* parseLicensingInput(
      NonEmptyString,
      env.SVELTE_BFF_SECRET,
      'Licensing BFF secret is invalid'
    );
    const headers = new Headers({
      'X-Admin-Secret': secret,
      'X-Internal-Call': 'service-binding',
    });
    if (init.method === 'POST') {
      headers.set('Content-Type', 'application/json');
    } else if (
      init.trustedClientIp !== undefined &&
      init.trustedClientIp !== null &&
      init.trustedClientIp.length > 0
    ) {
      // Only the caller's platform-derived address is forwarded, not incoming headers.
      headers.set('CF-Connecting-IP', init.trustedClientIp);
    }
    return yield* fetchWorkerPayload(
      env.LICENSING_API,
      new Request(
        `${INTERNAL_ORIGIN}${path}`,
        init.method === 'POST'
          ? { method: 'POST', headers, body: JSON.stringify(init.body) }
          : { method: 'GET', headers }
      ),
      operation,
      limit,
      schema
    );
  });
}

/** Load one bounded internal payload authenticated only for the Svelte Service Binding. */
export function loadInternalWorkerPayload<S extends Schema.Top>(
  env: LicensingSummaryEnvironment,
  path: `/${string}`,
  operation: LicensingServiceOperation,
  limit: number,
  schema: S,
  trustedClientIp?: string | null
): Effect.Effect<S['Type'], LicensingSummaryError, S['DecodingServices']> {
  return internalWorkerPayload(
    env,
    path,
    operation,
    limit,
    schema,
    trustedClientIp === undefined ? { method: 'GET' } : { method: 'GET', trustedClientIp }
  );
}

/** Send one bounded private payload through the Svelte-to-Worker service binding. */
export function sendInternalWorkerPayload<S extends Schema.Top>(
  env: LicensingSummaryEnvironment,
  path: `/${string}`,
  operation: LicensingServiceOperation,
  limit: number,
  schema: S,
  body: LicensingBoundaryInput
): Effect.Effect<S['Type'], LicensingSummaryError, S['DecodingServices']> {
  return internalWorkerPayload(env, path, operation, limit, schema, { method: 'POST', body });
}
