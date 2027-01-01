/** Admin customer directory, detail, license update, and health score handlers. */
import { Effect, Exit } from 'effect';

import { type Env, errorResponse, jsonResponse } from '../../api';
import { AdminUpdateUserBodySchema } from '../../contracts/http-bodies';
import * as AdminStore from '../../store/admin-store';
import {
  logAdminAudit,
  parsePage,
  parsePageSize,
  storeResponse,
  withAdminBody,
  withAdminQuery,
} from './shared';

/** Return the first allowed union member equal to `value`, else undefined. */
function matchUnion<T extends string>(
  allowed: readonly T[],
  value: string | undefined
): T | undefined {
  if (value === undefined) return undefined;
  return allowed.find(candidate => candidate === value);
}

/**
 * List CRM users with lifecycle scoring and pagination totals.
 *
 * @param request - Incoming GET with `page`, `limit`, and optional `search`.
 * @param env - Worker bindings.
 * @returns One user page plus `{ page, limit, total, pages }`.
 */
export async function handleAdminCRMUsers(request: Request, env: Env): Promise<Response> {
  return withAdminQuery(request, env, (context, url) => {
    const search = url.searchParams.get('search') ?? '';
    if (search.length > AdminStore.MAX_SEARCH_LENGTH) {
      return Promise.resolve(errorResponse('Search term too long', 400));
    }
    const page = parsePage(url.searchParams.get('page'));
    const limit = parsePageSize(url.searchParams.get('limit'));
    return storeResponse(
      AdminStore.listUsers(env.DB, { search, limit, offset: (page - 1) * limit }),
      'Failed to load users',
      ({ users, total }) =>
        jsonResponse({
          request_id: context.requestId,
          users,
          pagination: { page, limit, total, pages: Math.ceil(total / limit) },
        })
    );
  });
}

/**
 * Load one customer with license, machines, and recent usage.
 *
 * @param request - Incoming GET with required `id` query parameter.
 * @param env - Worker bindings.
 * @returns The customer detail payload, or 400/404 when the id is missing or unknown.
 */
export async function handleAdminUserDetail(request: Request, env: Env): Promise<Response> {
  return withAdminQuery(request, env, (context, url) => {
    const userId = url.searchParams.get('id');
    if (userId === null || userId.length === 0) {
      return Promise.resolve(errorResponse('User ID required', 400));
    }
    return storeResponse(
      AdminStore.loadUserDetail(env.DB, userId),
      'Failed to load user detail',
      detail => {
        if (detail._tag === 'user-missing') return errorResponse('User not found', 404);
        if (detail._tag === 'license-missing')
          return errorResponse('License not found for user', 404);
        return jsonResponse({
          request_id: context.requestId,
          user: detail.user,
          license: detail.license,
          machines: detail.machines,
          usage: detail.usage,
        });
      }
    );
  });
}

/**
 * Apply tier/status changes to a customer's license.
 *
 * Audits every outcome — success, unknown customer, and store failure — with
 * the caller's request context.
 *
 * @param request - Incoming POST with `{ userId, tier?, status? }`.
 * @param env - Worker bindings.
 * @returns Success payload, or 400/404/500 mapped per outcome.
 */
export async function handleAdminUpdateUser(request: Request, env: Env): Promise<Response> {
  return withAdminBody(request, env, AdminUpdateUserBodySchema, async (context, body) => {
    const tier = matchUnion(AdminStore.LICENSE_TIERS, body.tier);
    if (body.tier !== undefined && tier === undefined) {
      return errorResponse('Invalid tier', 400);
    }
    const status = matchUnion(AdminStore.LICENSE_STATUSES, body.status);
    if (body.status !== undefined && status === undefined) {
      return errorResponse('Invalid status', 400);
    }

    const auditMetadata = { ...body };
    const exit = await Effect.runPromiseExit(
      AdminStore.updateUser(env.DB, {
        userId: body.userId,
        ...(tier !== undefined && { tier }),
        ...(status !== undefined && { status }),
      })
    );
    if (Exit.isFailure(exit)) {
      await logAdminAudit(env.DB, {
        action: 'admin.update_user',
        userId: context.user.id,
        request,
        metadata: auditMetadata,
        success: false,
      });
      return errorResponse('Failed to update user', 500);
    }
    if (exit.value._tag === 'customer-not-found') {
      await logAdminAudit(env.DB, {
        action: 'admin.update_user',
        userId: context.user.id,
        request,
        metadata: { ...auditMetadata, reason: 'customer_not_found' },
        success: false,
      });
      return errorResponse('Customer not found', 404);
    }
    await logAdminAudit(env.DB, {
      action: 'admin.update_user',
      userId: context.user.id,
      request,
      metadata: auditMetadata,
    });
    return jsonResponse({ success: true });
  });
}

/**
 * Load one customer's computed health score.
 *
 * @param request - Incoming GET with required `customerId` query parameter.
 * @param env - Worker bindings.
 * @returns The health score payload, or 400/404 when missing or unknown.
 */
export async function handleAdminGetCustomerHealth(request: Request, env: Env): Promise<Response> {
  return withAdminQuery(request, env, (context, url) => {
    const customerId = url.searchParams.get('customerId');
    if (customerId === null || customerId.length === 0) {
      return Promise.resolve(errorResponse('Customer ID required', 400));
    }
    return storeResponse(
      AdminStore.getCustomerHealth(env.DB, customerId),
      'Failed to load customer health',
      health =>
        health === undefined
          ? errorResponse('Customer health not found', 404)
          : jsonResponse({ request_id: context.requestId, health })
    );
  });
}
