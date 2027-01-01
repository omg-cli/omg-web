/** Admin dashboard overview, activity feed, health probe, and audit-log handlers. */
import { type Env, errorResponse, jsonResponse } from '../../api';
import { reportError } from '../../observability';
import * as AdminStore from '../../store/admin-store';
import {
  computeMrr,
  numberOrZero,
  parsePage,
  parsePageSize,
  storeResponse,
  withAdminContext,
  withAdminQuery,
} from './shared';

/** Milliseconds in one hour, for converting saved-time aggregates to hours. */
const MS_PER_HOUR = 3_600_000;
/** Estimated USD value of one developer hour, used for the global-value metric. */
const VALUE_PER_HOUR_USD = 100;

const AUDIT_ACTION_PATTERN = /^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*){1,4}$/u;

function parseAuditAction(raw: string | null): string | null | undefined {
  if (raw === null || raw === '') return null;
  return raw.length <= 128 && AUDIT_ACTION_PATTERN.test(raw) ? raw : undefined;
}

/**
 * Load the admin dashboard snapshot.
 *
 * @param request - Incoming GET request.
 * @param env - Worker bindings.
 * @returns Overview metrics, fleet and tier breakdowns, and usage aggregates.
 */
export async function handleAdminDashboard(request: Request, env: Env): Promise<Response> {
  return withAdminContext(request, env, context =>
    storeResponse(AdminStore.loadDashboard(env.DB), 'Failed to load dashboard', data => {
      const globalUsageMs = numberOrZero(data.globalUsage?.total_time_saved);
      const globalValueUSD = Math.round((globalUsageMs / MS_PER_HOUR) * VALUE_PER_HOUR_USD);
      return jsonResponse({
        request_id: context.requestId,
        overview: {
          total_users: numberOrZero(data.counts?.total_users),
          active_licenses: numberOrZero(data.counts?.active_licenses),
          active_machines: numberOrZero(data.counts?.active_machines),
          total_installs: numberOrZero(data.counts?.total_installs),
          mrr: computeMrr(data.mrrData),
          global_value_usd: globalValueUSD,
          command_health: {
            success: numberOrZero(data.commandStats?.success),
            failure: numberOrZero(data.commandStats?.failure),
          },
        },
        fleet: { versions: data.fleetVersions },
        tiers: data.tierBreakdown,
        usage: {
          total_commands: numberOrZero(data.usageTotals?.total_commands),
          total_packages_installed: numberOrZero(data.usageTotals?.total_packages_installed),
          total_searches: numberOrZero(data.usageTotals?.total_searches),
          total_time_saved_ms: numberOrZero(data.usageTotals?.total_time_saved_ms),
        },
        daily_active_users: data.dailyActiveUsers,
        recent_signups: data.recentSignups,
        installs_by_platform: data.installsByPlatform,
        installs_by_version: data.installsByVersion,
        subscriptions: data.subscriptionStats,
        geo_distribution: data.geoDistribution,
      });
    })
  );
}

/**
 * Load the latest admin activity events.
 *
 * @param request - Incoming GET with optional `page` and `limit`.
 * @param env - Worker bindings.
 * @returns The most recent activity rows, newest first.
 */
export async function handleAdminActivity(request: Request, env: Env): Promise<Response> {
  return withAdminQuery(request, env, (context, url) => {
    const page = parsePage(url.searchParams.get('page'));
    const limit = parsePageSize(url.searchParams.get('limit'));
    return storeResponse(
      AdminStore.listActivity(env.DB, limit, (page - 1) * limit),
      'Failed to load activity',
      activity => jsonResponse({ request_id: context.requestId, activity })
    );
  });
}

/**
 * Probe database connectivity for the admin health panel.
 *
 * @param request - Incoming GET request.
 * @param env - Worker bindings.
 * @returns Overall status plus per-dependency connectivity flags.
 */
export async function handleAdminHealth(request: Request, env: Env): Promise<Response> {
  return withAdminContext(request, env, async () => {
    let db: 'connected' | 'unavailable' = 'connected';
    try {
      await env.DB.prepare('SELECT 1').first();
    } catch (error: unknown) {
      reportError('Admin health database probe failed', error);
      db = 'unavailable';
    }
    return jsonResponse({
      status: db === 'connected' ? 'ok' : 'degraded',
      db,
    });
  });
}

/**
 * Load one page of the enriched admin audit log.
 *
 * @param request - Incoming GET with `page` and `limit`.
 * @param env - Worker bindings.
 * @returns Audit rows plus `{ page, limit, total, pages }`.
 */
export async function handleAdminAuditLog(request: Request, env: Env): Promise<Response> {
  return withAdminQuery(request, env, async (context, url) => {
    const page = parsePage(url.searchParams.get('page'));
    const limit = parsePageSize(url.searchParams.get('limit'));
    const action = parseAuditAction(url.searchParams.get('action'));
    if (action === undefined) {
      return errorResponse('Invalid audit action', 400);
    }
    return storeResponse(
      AdminStore.listAuditLog(env.DB, limit, (page - 1) * limit, action),
      'Failed to load audit log',
      ({ logs, total }) =>
        jsonResponse({
          request_id: context.requestId,
          logs,
          pagination: { page, limit, total, pages: Math.ceil(total / limit) },
        })
    );
  });
}
