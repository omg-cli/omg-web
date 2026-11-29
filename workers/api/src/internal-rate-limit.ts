import { Effect } from 'effect';
import { type Env, enforceRateLimit, errorResponse, rateLimitClientIp } from './api';
import { timingSafeEqualUtf8 } from './prelude';
import { hashSessionToken } from './session-token';

export class InternalRateLimitError extends Error {
  readonly _tag = 'InternalRateLimitError';
  constructor(
    readonly response: Response,
    override readonly cause?: unknown
  ) {
    super('Private request rate limit rejected');
  }
}

interface InternalRequestOptions {
  readonly scope: string;
  readonly mode: 'rate-limit-first' | 'secret-first';
  readonly secrets: () => ReadonlyArray<string | undefined>;
  readonly unauthorizedStatus?: 401 | 404;
  readonly unauthorizedMessage?: string;
}

function hasValidInternalSecret(
  provided: string | null,
  expectedSecrets: ReadonlyArray<string | undefined>
): boolean {
  if (provided === null) {
    return false;
  }
  return expectedSecrets.some(
    expected =>
      expected !== undefined && expected.length > 0 && timingSafeEqualUtf8(provided, expected)
  );
}

async function enforceInternalRateLimit(env: Env, key: string): Promise<Response | null> {
  const response = await enforceRateLimit(env.API_RATE_LIMITER, key);
  if (response?.status === 429) response.headers.set('Retry-After', '60');
  return response;
}

/**
 * Enforce the private service-binding boundary, caller-specific secret check,
 * and public IP throttling for `/api/internal/*` handlers.
 *
 * Uses a lazy `secrets` thunk so `rate-limit-first` routes never read secret
 * bindings when a request is rejected by the edge IP limiter.
 */
export async function requireInternalRequest(
  request: Request,
  env: Env,
  options: InternalRequestOptions
): Promise<Response | null> {
  if (request.headers.get('X-Internal-Call') !== 'service-binding') {
    return errorResponse('Not found', 404);
  }
  const key = `${options.scope}:${rateLimitClientIp(request)}`;
  const provided = request.headers.get('X-Admin-Secret');
  if (options.mode === 'rate-limit-first') {
    const limited = await enforceRateLimit(env.API_RATE_LIMITER, key);
    if (limited !== null) {
      return limited;
    }
    return hasValidInternalSecret(provided, options.secrets())
      ? null
      : errorResponse('Not found', 404);
  }
  if (hasValidInternalSecret(provided, options.secrets())) {
    return null;
  }
  const limited = await enforceInternalRateLimit(env, key);
  return (
    limited ??
    errorResponse(options.unauthorizedMessage ?? 'Not found', options.unauthorizedStatus ?? 404)
  );
}

export function enforceInternalPrincipalRateLimit(
  env: Env,
  scope: string,
  principal: string
): Effect.Effect<void, InternalRateLimitError> {
  return Effect.tryPromise({
    try: async () => {
      const digest = await hashSessionToken(principal);
      return enforceInternalRateLimit(env, `${scope}:${digest}`);
    },
    catch: cause =>
      new InternalRateLimitError(errorResponse('Rate limiting unavailable', 503), cause),
  }).pipe(
    Effect.flatMap(response =>
      response === null ? Effect.void : Effect.fail(new InternalRateLimitError(response))
    )
  );
}
