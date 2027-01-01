/** Shared admin authentication, audit logging, pagination, and store-response helpers. */
import { Cause, Effect, Exit, Option, type Schema } from 'effect';

import { type Env, errorResponse, getAuthToken, validateSession } from '../../api';
import { decodeJsonBody } from '../../body';
import { reportError, reportWarning } from '../../observability';
import * as AdminStore from '../../store/admin-store';
import { CrmTargetMissingError } from '../../store/crm';

interface AdminContext {
  readonly user: { readonly id: string; readonly email: string };
  readonly requestId: string;
}

/** Highest page index accepted; larger values are clamped to bound OFFSET cost. */
const MAX_PAGE = 10_000;
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;

function parsePaginationParam(raw: string | null, fallback: number): number {
  const parsed = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

/** Parse a 1-based page parameter, clamped so OFFSET stays bounded. */
export function parsePage(raw: string | null): number {
  return Math.min(parsePaginationParam(raw, 1), MAX_PAGE);
}

/** Parse a page-size parameter capped at MAX_PAGE_SIZE. */
export function parsePageSize(raw: string | null): number {
  return Math.min(parsePaginationParam(raw, DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE);
}

/** String-keyed view of the store's tier price table for handler-side MRR math. */
const TIER_MONTHLY_PRICE_BY_TIER: ReadonlyMap<string, number> = new Map(
  Object.entries(AdminStore.TIER_MONTHLY_PRICES)
);

export function computeMrr(
  rows: ReadonlyArray<{ readonly tier: string; readonly count: number }>
): number {
  return rows.reduce(
    (mrr, row) => mrr + (TIER_MONTHLY_PRICE_BY_TIER.get(row.tier) ?? 0) * row.count,
    0
  );
}

export function numberOrZero(value: number | null | undefined): number {
  return value || 0;
}

export async function logAdminAudit<TMetadata extends object>(
  db: D1Database,
  entry: {
    readonly action: string;
    readonly userId: string;
    readonly request?: Request;
    readonly resourceType?: string;
    readonly resourceId?: string;
    readonly metadata?: TMetadata;
    readonly success?: boolean;
  }
): Promise<void> {
  try {
    const ipAddress = entry.request?.headers.get('CF-Connecting-IP');
    const userAgent = entry.request?.headers.get('User-Agent');
    const country = entry.request?.headers.get('CF-IPCountry');
    await Effect.runPromise(
      AdminStore.writeAudit(db, {
        action: entry.action,
        userId: entry.userId,
        ...(entry.resourceType !== undefined && { resourceType: entry.resourceType }),
        ...(entry.resourceId !== undefined && { resourceId: entry.resourceId }),
        ...(entry.metadata !== undefined && { metadata: entry.metadata }),
        ...(entry.success !== undefined && { success: entry.success }),
        ...(ipAddress !== null && ipAddress !== undefined && { ipAddress }),
        ...(userAgent !== null && userAgent !== undefined && { userAgent }),
        ...(country !== null && country !== undefined && { country }),
      })
    );
  } catch (error: unknown) {
    // Best-effort by design, but never silent: every failure surfaces through
    // the structured error pipeline with the denied/lost action attached.
    reportError(`Admin audit log error (${entry.action})`, error);
  }
}

async function validateAdmin(
  request: Request,
  env: Env
): Promise<{ readonly context: AdminContext } | { readonly error: Response }> {
  const token = getAuthToken(request);
  if (token === null) {
    reportWarning('admin.auth.rejected', 'Admin route hit without a bearer token');
    return { error: errorResponse('Unauthorized', 401) };
  }
  const auth = await validateSession(env.DB, token);
  if (auth === null) {
    reportWarning('admin.auth.rejected', 'Admin route hit with an invalid or expired session');
    return { error: errorResponse('Invalid or expired session', 401) };
  }

  if (!(await Effect.runPromise(AdminStore.isAdmin(env.DB, auth.user.id)))) {
    await logAdminAudit(env.DB, {
      action: 'admin.unauthorized_access',
      userId: auth.user.id,
      request,
      metadata: {
        attempted_path: (URL.parse(request.url)?.pathname ?? request.url).slice(0, 256),
      },
      success: false,
    });
    return { error: errorResponse('Unauthorized', 403) };
  }
  return {
    context: {
      user: auth.user,
      requestId: crypto.randomUUID(),
    },
  };
}

export async function withAdminContext(
  request: Request,
  env: Env,
  handler: (context: AdminContext) => Promise<Response>
): Promise<Response> {
  const result = await validateAdmin(request, env);
  return 'error' in result ? result.error : handler(result.context);
}

export async function withAdminQuery(
  request: Request,
  env: Env,
  handler: (context: AdminContext, url: URL) => Promise<Response>
): Promise<Response> {
  const url = URL.parse(request.url);
  if (url === null) {
    return errorResponse('Invalid request URL', 400);
  }
  return withAdminContext(request, env, context => handler(context, url));
}

export async function withAdminBody<S extends Schema.Schema.AnyNoContext>(
  request: Request,
  env: Env,
  schema: S,
  handler: (context: AdminContext, body: Schema.Schema.Type<S>) => Promise<Response>
): Promise<Response> {
  return withAdminContext(request, env, async context => {
    const decoded = await Effect.runPromise(
      decodeJsonBody(request, schema).pipe(
        Effect.match({
          onFailure: failure => {
            reportError('Admin request body rejected', failure);
            return undefined;
          },
          onSuccess: value => value,
        })
      )
    );
    return decoded === undefined
      ? errorResponse('Invalid JSON body', 400)
      : handler(context, decoded);
  });
}

export async function storeResponse<A, E>(
  effect: Effect.Effect<A, E>,
  failureMessage: string,
  respond: (value: A) => Response | Promise<Response>
): Promise<Response> {
  const exit = await Effect.runPromiseExit(effect);
  if (Exit.isFailure(exit)) {
    const failure = Cause.failureOption(exit.cause);
    if (Option.isSome(failure) && failure.value instanceof CrmTargetMissingError) {
      return errorResponse('Target resource not found', 404);
    }
    // Store errors are unexpected by definition; report them instead of
    // rendering a bare 500 with no server-side trace.
    reportError(
      'Admin store operation failed',
      Option.isSome(failure) ? failure.value : exit.cause
    );
    return errorResponse(Option.isSome(failure) ? failureMessage : 'Internal server error', 500);
  }
  return respond(exit.value);
}
