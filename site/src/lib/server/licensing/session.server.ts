import { Effect } from 'effect';
import type * as Schema from 'effect/Schema';
import type { SiteSessionRole } from '../../../../../shared/site-session';
import {
  AdminOverviewForbidden,
  LicensingSummaryInvalidInput,
  LicensingSummaryStoreUnavailable,
  type LicensingServiceOperation,
  type LicensingSummaryError,
} from './errors.server';
import {
  IdentitySchema,
  NonEmptyString,
  RoleRowSchema,
  SessionResponseSchema,
  type LicensingBoundaryInput,
} from './schemas.server';
import {
  fetchWorkerPayload,
  INTERNAL_ORIGIN,
  loadPrivateWorkerPayload,
  parseLicensingInput,
  parseWorkerPayload,
  sendPrivateWorkerPayload,
  type LicensingServiceSession,
  type LicensingSummaryEnvironment,
  type LicensingSummaryIdentity,
} from './transport.server';

const SESSION_BODY_LIMIT = 16 * 1024;
const ROLE_QUERY = 'SELECT role FROM auth_user WHERE id = ?';

interface LicensingServicePrincipal {
  readonly email: string;
  readonly id: string;
  readonly name: string;
  readonly role: SiteSessionRole;
  readonly secret: string;
  readonly sessionId?: string | undefined;
}

interface MintSiteSessionPayload {
  email: string;
  name: string;
  betterAuthUserId: string;
  betterAuthSessionId?: string;
  role: 'admin' | 'user';
}

function loadServicePrincipal(
  identity: LicensingSummaryIdentity,
  env: LicensingSummaryEnvironment
): Effect.Effect<LicensingServicePrincipal, LicensingSummaryError> {
  return Effect.gen(function* () {
    const parsedIdentity = yield* parseLicensingInput(
      IdentitySchema,
      identity,
      'Licensing identity is invalid'
    );
    const secret = yield* parseLicensingInput(
      NonEmptyString,
      env.SVELTE_BFF_SECRET,
      'Licensing BFF secret is invalid'
    );
    const roleValue = yield* Effect.tryPromise({
      try: () => env.DB.prepare(ROLE_QUERY).bind(parsedIdentity.id).first(),
      catch: cause => new LicensingSummaryStoreUnavailable(cause),
    });
    const role = yield* parseWorkerPayload(RoleRowSchema, roleValue, 'session').pipe(
      Effect.mapError(cause => new LicensingSummaryInvalidInput('Licensing role is invalid', cause))
    );
    if (parsedIdentity.sessionId !== undefined) {
      return {
        email: parsedIdentity.email,
        id: parsedIdentity.id,
        name: parsedIdentity.name,
        role: role.role,
        secret,
        sessionId: parsedIdentity.sessionId,
      };
    }
    return {
      email: parsedIdentity.email,
      id: parsedIdentity.id,
      name: parsedIdentity.name,
      role: role.role,
      secret,
    };
  });
}

function mintServiceSession(
  principal: LicensingServicePrincipal,
  env: LicensingSummaryEnvironment
): Effect.Effect<LicensingServiceSession, LicensingSummaryError> {
  const payload: MintSiteSessionPayload = {
    email: principal.email,
    name: principal.name,
    betterAuthUserId: principal.id,
    role: principal.role,
  };
  if (principal.sessionId !== undefined) {
    payload.betterAuthSessionId = principal.sessionId;
  }
  return fetchWorkerPayload(
    env.LICENSING_API,
    new Request(`${INTERNAL_ORIGIN}/api/internal/site-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Secret': principal.secret,
        'X-Internal-Call': 'service-binding',
      },
      body: JSON.stringify(payload),
    }),
    'session',
    SESSION_BODY_LIMIT,
    SessionResponseSchema
  ).pipe(Effect.map(session => ({ role: principal.role, token: session.token })));
}

export function loadUserServiceSession(
  identity: LicensingSummaryIdentity,
  env: LicensingSummaryEnvironment
): Effect.Effect<LicensingServiceSession, LicensingSummaryError> {
  return loadServicePrincipal(identity, env).pipe(
    Effect.flatMap(principal => mintServiceSession(principal, env))
  );
}

/** Mint a user Worker session and load one bounded private GET payload. */
export function loadUserPrivateWorkerPayload<S extends Schema.Top>(
  identity: LicensingSummaryIdentity,
  env: LicensingSummaryEnvironment,
  path: `/${string}`,
  operation: LicensingServiceOperation,
  limit: number,
  schema: S
): Effect.Effect<S['Type'], LicensingSummaryError, S['DecodingServices']> {
  return loadUserServiceSession(identity, env).pipe(
    Effect.flatMap(session =>
      loadPrivateWorkerPayload(env, session, path, operation, limit, schema)
    )
  );
}

/** Mint a user Worker session and send one bounded private POST payload. */
export function sendUserPrivateWorkerPayload<S extends Schema.Top>(
  identity: LicensingSummaryIdentity,
  env: LicensingSummaryEnvironment,
  path: `/${string}`,
  operation: LicensingServiceOperation,
  limit: number,
  schema: S,
  body: LicensingBoundaryInput
): Effect.Effect<S['Type'], LicensingSummaryError, S['DecodingServices']> {
  return loadUserServiceSession(identity, env).pipe(
    Effect.flatMap(session =>
      sendPrivateWorkerPayload(env, session, path, operation, limit, schema, body)
    )
  );
}

/** Re-read the Better Auth role from D1 without minting a Worker session. */
export function requireAdminServiceAccess(
  identity: LicensingSummaryIdentity,
  env: LicensingSummaryEnvironment
): Effect.Effect<void, LicensingSummaryError | AdminOverviewForbidden> {
  return loadServicePrincipal(identity, env).pipe(
    Effect.flatMap(principal =>
      principal.role === 'admin' ? Effect.void : Effect.fail(new AdminOverviewForbidden())
    )
  );
}

export function loadAdminServiceSession(
  identity: LicensingSummaryIdentity,
  env: LicensingSummaryEnvironment
): Effect.Effect<LicensingServiceSession, LicensingSummaryError | AdminOverviewForbidden> {
  return Effect.gen(function* () {
    const principal = yield* loadServicePrincipal(identity, env);
    if (principal.role !== 'admin') {
      return yield* Effect.fail(new AdminOverviewForbidden());
    }
    return yield* mintServiceSession(principal, env);
  });
}
