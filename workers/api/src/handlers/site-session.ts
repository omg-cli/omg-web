import { Effect } from 'effect';
import { type Env, errorResponse, logAudit, respondFromEffect } from '../api';
import { decodeJsonBody, type InvalidJsonBodyError } from '../body';
import * as Schema from 'effect/Schema';
import {
  decodeCustomerRow,
  SessionToken,
  SiteSessionRequestSchema,
  type SiteSessionWorkerResponse,
} from '../../../../shared/site-session';
import { casesHandled } from '../prelude';
import { deriveSiteSessionToken, hashSessionToken } from '../session-token';
import {
  enforceInternalPrincipalRateLimit,
  InternalRateLimitError,
  requireInternalRequest,
} from '../internal-rate-limit';

const SiteSessionActionRequestSchema = Schema.extend(
  SiteSessionRequestSchema,
  Schema.Struct({
    betterAuthSessionId: Schema.optional(
      Schema.String.pipe(Schema.minLength(1), Schema.maxLength(256))
    ),
    action: Schema.optional(Schema.Literal('mint', 'revoke')),
  })
);

type SiteSessionActionResponse =
  | SiteSessionWorkerResponse
  | { readonly revoked: true; readonly customerId: string }
  | { readonly revoked: false };

/** The database was unavailable or returned an unreadable row during site-session minting. */
class CustomerStoreUnavailable extends Error {
  readonly _tag = 'CustomerStoreUnavailable';
  constructor(
    readonly operation:
      | 'findByEmail'
      | 'insertCustomer'
      | 'insertLicense'
      | 'syncRole'
      | 'revokeSessionsOnRoleChange'
      | 'revokeSession'
      | 'deriveSessionToken'
      | 'insertSession',
    override readonly cause?: unknown
  ) {
    super(`Customer store unavailable during ${operation}`);
  }
}

function storeOperation<A>(
  operation: CustomerStoreUnavailable['operation'],
  run: () => Promise<A>
): Effect.Effect<A, CustomerStoreUnavailable> {
  return Effect.tryPromise({
    try: run,
    catch: cause => new CustomerStoreUnavailable(operation, cause),
  });
}

/**
 * Mint or reuse a Worker session for a server-authenticated Better Auth user.
 *
 * @param request - Incoming POST with `X-Admin-Secret` and JSON body.
 * @param env - Worker bindings, including D1 and caller-specific BFF secrets.
 * @returns The session wire payload, or a tagged site-session error.
 */
function mintSiteSession(
  request: Request,
  env: Env
): Effect.Effect<
  SiteSessionActionResponse,
  InvalidJsonBodyError | CustomerStoreUnavailable | InternalRateLimitError
> {
  return Effect.gen(function* () {
    const body = yield* decodeJsonBody(request, SiteSessionActionRequestSchema);
    yield* enforceInternalPrincipalRateLimit(env, 'internal_site_session:customer', body.email);
    const customerRow = yield* storeOperation('findByEmail', () =>
      env.DB.prepare(`SELECT id, email, admin FROM customers WHERE email = ?`)
        .bind(body.email)
        .first()
    );
    let customer =
      customerRow === null
        ? null
        : yield* decodeCustomerRow(customerRow).pipe(
            Effect.mapError(cause => new CustomerStoreUnavailable('findByEmail', cause))
          );

    if (body.action === 'revoke') {
      if (customer === null) {
        return { revoked: false as const };
      }
      const customerId = customer.id;
      if (body.betterAuthSessionId !== undefined) {
        const token = Schema.decodeUnknownSync(SessionToken)(
          yield* Effect.tryPromise({
            try: () =>
              deriveSiteSessionToken(
                env.JWT_SECRET,
                customerId,
                body.betterAuthUserId ?? body.email,
                body.betterAuthSessionId
              ),
            catch: cause => new CustomerStoreUnavailable('deriveSessionToken', cause),
          })
        );
        const tokenHash = yield* Effect.tryPromise({
          try: () => hashSessionToken(token),
          catch: cause => new CustomerStoreUnavailable('deriveSessionToken', cause),
        });
        yield* storeOperation('revokeSession', () =>
          env.DB.prepare(
            `DELETE FROM sessions WHERE customer_id = ? AND (token_hash = ? OR token = ?)`
          )
            .bind(customerId, tokenHash, tokenHash)
            .run()
        );
      } else {
        yield* storeOperation('revokeSession', () =>
          env.DB.prepare(`DELETE FROM sessions WHERE customer_id = ?`).bind(customerId).run()
        );
      }
      yield* logAudit(env.DB, customerId, 'site.session_revoked', 'customer', customerId, request);
      return { revoked: true as const, customerId };
    }

    const admin = body.role === 'admin' ? 1 : 0;
    if (customer === null) {
      // Unique constraint on email + ON CONFLICT DO NOTHING closes the
      // find-then-insert race. Note: miniflare/D1 .run() meta may not carry
      // `changes`, so success is determined by re-selecting, never by meta.
      yield* storeOperation('insertCustomer', () =>
        env.DB.prepare(
          `INSERT INTO customers (id, email, company, tier, admin) VALUES (?, ?, ?, 'free', ?)
           ON CONFLICT (email) DO NOTHING`
        )
          .bind(crypto.randomUUID(), body.email, body.name ?? null, admin)
          .run()
      );
      const adoptedRow = yield* storeOperation('findByEmail', () =>
        env.DB.prepare(`SELECT id, email, admin FROM customers WHERE email = ?`)
          .bind(body.email)
          .first()
      );
      if (adoptedRow === null) {
        return yield* Effect.fail(new CustomerStoreUnavailable('findByEmail'));
      }
      const adopted = yield* decodeCustomerRow(adoptedRow).pipe(
        Effect.mapError(cause => new CustomerStoreUnavailable('findByEmail', cause))
      );
      customer = adopted;
    }
    const customerId = customer.id;
    const insertedLicense = yield* storeOperation('insertLicense', () =>
      env.DB.prepare(
        `INSERT INTO licenses (id, customer_id, license_key, tier, status, max_seats)
           VALUES (?, ?, ?, 'free', 'active', 1)
           ON CONFLICT (customer_id) DO NOTHING
           RETURNING id`
      )
        .bind(crypto.randomUUID(), customerId, crypto.randomUUID())
        .first()
    );
    if (insertedLicense !== null) {
      yield* logAudit(env.DB, customerId, 'site.session_created', 'customer', customerId, request);
    }

    if (customer.admin !== admin) {
      // Atomically update role and revoke outstanding sessions so a stored
      // Bearer token cannot survive demotion until expiry. The fresh session
      // minted below keeps the current login working.
      yield* storeOperation('syncRole', () =>
        env.DB.batch([
          env.DB.prepare(`UPDATE customers SET admin = ? WHERE id = ?`).bind(admin, customerId),
          env.DB.prepare('DELETE FROM sessions WHERE customer_id = ?').bind(customerId),
        ])
      );
      customer = { ...customer, admin };
    }

    const token = Schema.decodeUnknownSync(SessionToken)(
      yield* Effect.tryPromise({
        try: () =>
          deriveSiteSessionToken(
            env.JWT_SECRET,
            customer.id,
            body.betterAuthUserId ?? body.email,
            body.betterAuthSessionId
          ),
        catch: cause => new CustomerStoreUnavailable('deriveSessionToken', cause),
      })
    );
    const tokenHash = yield* Effect.tryPromise({
      try: () => hashSessionToken(token),
      catch: cause => new CustomerStoreUnavailable('deriveSessionToken', cause),
    });
    const sessionId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    yield* storeOperation('insertSession', () =>
      env.DB.batch([
        env.DB.prepare(
          `DELETE FROM sessions WHERE customer_id = ? AND julianday(expires_at) <= julianday('now')`
        ).bind(customer.id),
        env.DB.prepare(
          `INSERT INTO sessions (id, customer_id, token, token_hash, expires_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (token) DO UPDATE SET expires_at = excluded.expires_at`
        ).bind(sessionId, customer.id, tokenHash, tokenHash, expiresAt),
      ])
    );
    return { token, expiresAt, customerId: customer.id };
  });
}

/**
 * HTTP adapter for the internal site-session endpoint.
 *
 * @param request - Incoming request.
 * @param env - Worker bindings.
 * @returns JSON session payload or a mapped error response.
 */
export async function handleCreateSiteSession(request: Request, env: Env): Promise<Response> {
  // Defense-in-depth: this route is publicly reachable; only the BFF service
  // binding should ever call it.
  const denied = await requireInternalRequest(request, env, {
    scope: 'internal_site_session',
    mode: 'secret-first',
    secrets: () => [env.ADMIN_API_SECRET, env.SVELTE_BFF_SECRET],
    unauthorizedStatus: 401,
    unauthorizedMessage: 'Unauthorized',
  });
  if (denied !== null) {
    return denied;
  }
  return respondFromEffect(mintSiteSession(request, env), error => {
    switch (error._tag) {
      case 'InternalRateLimitError':
        return error.response;
      case 'InvalidJsonBodyError':
        return errorResponse(error.message, 400);
      case 'CustomerStoreUnavailable':
        return errorResponse('Site session unavailable', 500);
      default:
        return casesHandled(error);
    }
  });
}
