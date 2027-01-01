import * as Sentry from '@sentry/cloudflare';
import { runScheduledJobs } from './scheduled';
import { handleScheduledHealth } from './scheduled-health';
import { billingIsEnabled, deploymentIsReady, deploymentAccountOrigin } from './deployment';
import { createPgD1 } from '../../../shared/pg-d1';
import { forbiddenUnlessAdminSession } from './admin-auth';
import {
  type Env,
  apiSecurityHeaders,
  corsHeaders,
  jsonResponse,
  errorResponse,
  enforceRateLimit,
  getAuthToken,
} from './api';
import { InstallsBadgeRowSchema, readOptionalExtraRow } from './contracts/d1-extras';
import { casesHandled } from './prelude';
import { hashSessionToken } from './session-token';
import {
  handleSendCode,
  handleVerifyCode,
  handleVerifySession,
  handleLogout,
} from './handlers/auth';
import {
  handleUpdateProfile,
  handleRegenerateLicense,
  handleRevokeMachine,
  handleGetSessions,
  handleRevokeSession,
  handleGetAuditLog,
} from './handlers/dashboard';
import {
  handleValidateLicense,
  handleGetLicense,
  handleReportUsage,
  handleInstallPing,
  handleAnalytics,
} from './handlers/license';
import { handleDashboardLink } from './handlers/dashboard-link';
import {
  handleAdminDashboard,
  handleAdminCRMUsers,
  handleAdminUserDetail,
  handleAdminUpdateUser,
  handleAdminActivity,
  handleAdminHealth,
  handleAdminCohorts,
  handleAdminRevenue,
  handleAdminExportUsers,
  handleAdminExportUsage,
  handleAdminExportAudit,
  handleAdminAuditLog,
  handleAdminAnalytics,
  handleAdminGetNotes,
  handleAdminCreateNote,
  handleAdminUpdateNote,
  handleAdminDeleteNote,
  handleAdminGetTags,
  handleAdminGetCustomerTags,
  handleAdminCreateTag,
  handleAdminAssignTag,
  handleAdminRemoveTag,
  handleAdminGetCustomerHealth,
  handleAdminAdvancedMetrics,
} from './handlers/admin';
import {
  handleAdminOrganizations,
  handleAdminOrganizationSupport,
} from './handlers/admin-organizations';
import { handleGetFirehose, handleInternalFirehose } from './handlers/firehose';
import {
  handleCreateCheckout,
  handleCheckoutSessionStatus,
  handleBillingPortal,
  handleStripeWebhook,
  handleAdminStripeSync,
  handleAdminStripeMetrics,
} from './handlers/billing';
import { handleDocsAnalytics, handleDocsAnalyticsDashboard } from './handlers/docs-analytics';
import { handleGitHubProxy } from './handlers/github-proxy';
import { handleGetDashboard } from './handlers/account-dashboard';
import { handleCreateSiteSession } from './handlers/site-session';
import { handleMarketingOffer } from './handlers/marketing-offer';
import { handleOrganizationInvitationEmail } from './handlers/organization-invitation-email';
import { handleOrganizationAudit } from './handlers/organization-audit';
import { handleOrganizationUsage } from './handlers/organization-usage';
import { reportError, reportWarning } from './observability';
import {
  handleTrackEvent,
  handleGetGeoAnalytics,
  handleGetRealtimeAnalytics,
  handleGetAnalyticsOverview,
} from './handlers/site-analytics';
import { handleCliAuditLog, handleCliPolicies, handleCliTeamMembers } from './handlers/cli-license';
import { handleCliEvent, handleCliBatch } from './handlers/telemetry';
import {
  handleDeleteMyData,
  handleExportMyData,
  handleOptOut,
  handlePrivacyStatus,
} from './handlers/privacy';
import { normalizeLicensingPath, resolveLicensingRoute } from '../../../shared/licensing-routes';

// Install totals change slowly and tolerate brief staleness; SWR lets
// caches serve the previous count while revalidating instead of
// blocking on the D1 COUNT(DISTINCT) behind every expired entry.
const BADGE_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';
const BADGE_EDGE_CACHE_CONTROL = 'public, max-age=60';
const BADGE_CACHE_URL = 'https://omg-api.latham.cloud/api/badge/installs';

function getDefaultCache(): Cache | undefined {
  return 'caches' in globalThis && 'default' in caches ? caches.default : undefined;
}

function badgeResponse(
  message: string,
  color: 'blue' | 'lightgrey' = 'blue',
  status = 200,
  cacheControl = BADGE_CACHE_CONTROL
): Response {
  return new Response(JSON.stringify({ schemaVersion: 1, label: 'installs', message, color }), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': cacheControl,
      ...corsHeaders,
    },
  });
}

async function handleInstallsBadge(
  env: Env,
  cache: Cache | undefined,
  cacheKey: Request
): Promise<Response> {
  try {
    const result = await env.DB.prepare(
      `SELECT COUNT(DISTINCT install_id) as total FROM install_stats`
    ).first();
    const badgeLookup = await readOptionalExtraRow(
      InstallsBadgeRowSchema,
      'Installs badge row has an invalid shape',
      result
    );
    if (badgeLookup._tag !== 'present') {
      Sentry.captureMessage('Installs badge row is unavailable or has an invalid shape');
      return badgeResponse('unavailable', 'lightgrey', 503, 'no-store');
    }
    const response = badgeResponse(badgeLookup.value.total.toLocaleString());
    if (cache !== undefined) {
      const cacheHeaders = new Headers(response.headers);
      cacheHeaders.set('Cache-Control', BADGE_EDGE_CACHE_CONTROL);
      try {
        await cache.put(cacheKey, new Response(response.clone().body, { headers: cacheHeaders }));
      } catch (error: unknown) {
        reportWarning('Failed to write installs badge response to cache:', error);
      }
    }
    return response;
  } catch (error: unknown) {
    Sentry.captureException(error);
    return badgeResponse('unavailable', 'lightgrey', 503, 'no-store');
  }
}

function handleAdminNotesRoute(
  method: string,
  request: Request,
  env: Env
): Response | Promise<Response> {
  switch (method) {
    case 'GET':
      return handleAdminGetNotes(request, env);
    case 'POST':
      return handleAdminCreateNote(request, env);
    case 'PUT':
      return handleAdminUpdateNote(request, env);
    case 'DELETE':
      return handleAdminDeleteNote(request, env);
    default:
      return errorResponse('Not found', 404);
  }
}

function handleAdminCustomerTagsRoute(
  method: string,
  request: Request,
  env: Env
): Response | Promise<Response> {
  switch (method) {
    case 'GET':
      return handleAdminGetCustomerTags(request, env);
    case 'POST':
      return handleAdminAssignTag(request, env);
    case 'DELETE':
      return handleAdminRemoveTag(request, env);
    default:
      return errorResponse('Not found', 404);
  }
}

async function rateLimitTokenKey(request: Request): Promise<string> {
  const token = getAuthToken(request);
  return token === null || token.length === 0 || token.length > 256
    ? 'invalid'
    : hashSessionToken(token);
}

async function enforceSessionRouteRateLimit(request: Request, env: Env): Promise<Response | null> {
  const clientIp = request.headers.get('CF-Connecting-IP');
  if (clientIp !== null) {
    const ipLimited = await enforceRateLimit(env.API_RATE_LIMITER, `session_ip:${clientIp}`);
    if (ipLimited !== null) {
      return ipLimited;
    }
  }

  const tokenKey = await rateLimitTokenKey(request);
  return enforceRateLimit(env.API_RATE_LIMITER, `session_token:${tokenKey}`);
}

/**
 * Deny non-admin sessions, otherwise delegate to `handler`.
 *
 * Denied attempts are logged (path only — query strings can carry PII such as
 * search terms) so repeated probing of admin surfaces is detectable in Worker
 * logs even when Sentry is unconfigured.
 */
async function adminGated(
  request: Request,
  env: Env,
  handler: (request: Request, env: Env) => Promise<Response>
): Promise<Response> {
  const denial = await forbiddenUnlessAdminSession(request, env);
  if (denial !== null) {
    const url = URL.parse(request.url);
    reportWarning('admin.gate_denied', `${request.method} ${url?.pathname ?? request.url}`);
  }
  return denial ?? handler(request, env);
}

function needsPostgres(env: Env): boolean {
  return env.DEPLOYMENT_STAGE === 'prod' || env.DB_BACKEND === 'postgres';
}

async function withPostgres<T>(
  env: Env,
  context: ExecutionContext,
  route: string,
  handler: (resolved: Env) => Promise<T>
): Promise<T> {
  if (!needsPostgres(env)) return handler(env);
  if (env.DB_BACKEND !== 'postgres' || env.HYPERDRIVE === undefined) {
    throw new Error('Production PostgreSQL binding is unavailable');
  }
  const postgres = createPgD1(env.HYPERDRIVE.connectionString, {
    application: 'omg-saas',
    route: route.slice(0, 64),
  });
  try {
    return await handler({ ...env, DB: postgres.db });
  } finally {
    context.waitUntil(postgres.close());
  }
}

/** Decorate every outgoing response, including legacy cache entries and preflight. */
function withApiSecurityHeaders(
  handler: (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response>
) {
  return async (request: Request, env: Env, ctx: ExecutionContext): Promise<Response> => {
    const response = await handler(request, env, ctx);
    // Cached responses can have immutable headers; retain the streaming body and metadata.
    const secured = new Response(response.body, response);
    for (const [name, value] of Object.entries(apiSecurityHeaders)) {
      secured.headers.set(name, value);
    }
    secured.headers.set('Access-Control-Allow-Origin', deploymentAccountOrigin(env));
    return secured;
  };
}

export default Sentry.withSentry(
  (env: Env) => ({
    dsn: env.SENTRY_DSN,
    tracesSampleRate: 0.1,
    environment: env.DEPLOYMENT_STAGE === 'staging' ? 'staging' : 'production',
  }),
  {
    fetch: withApiSecurityHeaders(async (request, env, ctx) => {
      if (needsPostgres(env) && (env.DB_BACKEND !== 'postgres' || env.HYPERDRIVE === undefined)) {
        reportError(
          'deployment.invalid_configuration',
          'Production PostgreSQL binding is unavailable'
        );
        return errorResponse('Service configuration unavailable', 503);
      }
      if (!deploymentIsReady(env)) {
        reportError(
          'deployment.invalid_configuration',
          'Invalid stage, billing mode or staging Stripe key'
        );
        return errorResponse('Service configuration unavailable', 503);
      }
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          headers: {
            ...corsHeaders,
            'Access-Control-Max-Age': '86400',
          },
        });
      }

      try {
        const url = new URL(request.url);
        const path = normalizeLicensingPath(url.pathname);

        const route = resolveLicensingRoute(request.method, path);
        if (route === undefined) {
          return errorResponse('Not found', 404);
        }
        if (
          !billingIsEnabled(env) &&
          (route.path.startsWith('/api/billing/') ||
            route.path.startsWith('/api/admin/stripe/') ||
            route.path === '/api/stripe/webhook' ||
            route.path === '/api/internal/marketing-offer')
        ) {
          return errorResponse('Billing is not enabled', 404);
        }
        switch (route.path) {
          case '/health':
            return jsonResponse({
              status: 'ok',
              timestamp: new Date().toISOString(),
              version: env.CF_VERSION_METADATA ?? null,
              features: { billing: billingIsEnabled(env) ? 'enabled' : 'disabled' },
            });
          case '/api/github-stats':
            return await handleGitHubProxy(request, ctx);
          case '/api/badge/installs': {
            const cache = getDefaultCache();
            const cacheKey = new Request(BADGE_CACHE_URL);
            if (cache !== undefined) {
              const cached = await cache.match(cacheKey);
              if (cached !== undefined) {
                const headers = new Headers(cached.headers);
                headers.set('Cache-Control', BADGE_CACHE_CONTROL);
                for (const [name, value] of Object.entries(corsHeaders)) {
                  headers.set(name, value);
                }
                return new Response(cached.body, { status: cached.status, headers });
              }
            }
            return await withPostgres(env, ctx, route.path, resolved =>
              handleInstallsBadge(resolved, cache, cacheKey)
            );
          }
          default:
            break;
        }
        if (route.authentication === 'admin-session' || route.path.startsWith('/api/admin/')) {
          const clientIp = request.headers.get('CF-Connecting-IP');
          const limited = await enforceRateLimit(
            env.ADMIN_RATE_LIMITER,
            clientIp === null
              ? `admin_token:${await rateLimitTokenKey(request)}`
              : `admin:${clientIp}`
          );
          if (limited !== null) {
            return limited;
          }
        }
        if (route.authentication === 'session') {
          const limited = await enforceSessionRouteRateLimit(request, env);
          if (limited !== null) {
            return limited;
          }
        }

        return await withPostgres(env, ctx, route.path, async resolvedEnv => {
          switch (route.path) {
            case '/health/scheduled':
              return handleScheduledHealth(resolvedEnv);
            case '/api/auth/send-code':
              return handleSendCode(request, resolvedEnv);
            case '/api/auth/verify-code':
              return handleVerifyCode(request, resolvedEnv);
            case '/api/auth/verify-session':
              return handleVerifySession(request, resolvedEnv);
            case '/api/auth/logout':
              return handleLogout(request, resolvedEnv);
            case '/api/validate-license':
              return handleValidateLicense(request, resolvedEnv);
            case '/api/get-license':
              return handleGetLicense(request, resolvedEnv);
            case '/api/dashboard/link':
              return handleDashboardLink(request, resolvedEnv);
            case '/api/report-usage':
              return handleReportUsage(request, resolvedEnv);
            case '/api/install-ping':
              return handleInstallPing(request, resolvedEnv);
            case '/api/analytics':
              return handleAnalytics(request, resolvedEnv);
            case '/api/cli/event':
              return handleCliEvent(request, resolvedEnv);
            case '/api/cli/batch':
              return handleCliBatch(request, resolvedEnv);
            case '/api/license/members':
              return handleCliTeamMembers(request, resolvedEnv);
            case '/api/license/policies':
              return handleCliPolicies(request, resolvedEnv);
            case '/api/license/audit':
              return handleCliAuditLog(request, resolvedEnv);
            case '/api/privacy/status':
              return handlePrivacyStatus(request, resolvedEnv);
            case '/api/privacy/export':
              return handleExportMyData(request, resolvedEnv);
            case '/api/privacy/delete':
              return handleDeleteMyData(request, resolvedEnv);
            case '/api/privacy/opt-out':
              return handleOptOut(request, resolvedEnv);
            case '/api/docs/analytics':
              return handleDocsAnalytics(request, resolvedEnv, ctx);
            case '/api/docs/analytics/dashboard':
              return adminGated(request, resolvedEnv, handleDocsAnalyticsDashboard);
            case '/api/site/analytics/track':
              return handleTrackEvent(request, resolvedEnv);
            case '/api/site/analytics/geo':
              return adminGated(request, resolvedEnv, handleGetGeoAnalytics);
            case '/api/site/analytics/realtime':
              return adminGated(request, resolvedEnv, handleGetRealtimeAnalytics);
            case '/api/site/analytics/overview':
              return adminGated(request, resolvedEnv, handleGetAnalyticsOverview);
            case '/api/internal/site-session':
              // Gating lives in the handler alone: it requires the exact
              // 'service-binding' header value plus the timing-safe checked
              // caller-specific BFF secret. A second presence-only check here would just
              // be a weaker duplicate of that rule.
              return handleCreateSiteSession(request, resolvedEnv);
            case '/api/internal/marketing-offer':
              return handleMarketingOffer(request, resolvedEnv);
            case '/api/internal/organization-invitation-email':
              return handleOrganizationInvitationEmail(request, resolvedEnv);
            case '/api/internal/organization-usage':
              return handleOrganizationUsage(request, resolvedEnv);
            case '/api/internal/organization-audit':
              return handleOrganizationAudit(request, resolvedEnv);
            case '/api/dashboard':
              return handleGetDashboard(request, resolvedEnv);
            case '/api/user/profile':
              return handleUpdateProfile(request, resolvedEnv);
            case '/api/license/regenerate':
              return handleRegenerateLicense(request, resolvedEnv);
            case '/api/machines/revoke':
              return handleRevokeMachine(request, resolvedEnv);
            case '/api/sessions':
              return handleGetSessions(request, resolvedEnv);
            case '/api/sessions/revoke':
              return handleRevokeSession(request, resolvedEnv);
            case '/api/audit-log':
              return handleGetAuditLog(request, resolvedEnv);
            case '/api/admin/dashboard':
              return handleAdminDashboard(request, resolvedEnv);
            case '/api/admin/users':
              return handleAdminCRMUsers(request, resolvedEnv);
            case '/api/admin/organizations':
              return handleAdminOrganizations(request, resolvedEnv);
            case '/api/admin/organizations/support':
              return handleAdminOrganizationSupport(request, resolvedEnv);
            case '/api/admin/user':
              return route.method === 'GET'
                ? handleAdminUserDetail(request, resolvedEnv)
                : handleAdminUpdateUser(request, resolvedEnv);
            case '/api/admin/activity':
              return handleAdminActivity(request, resolvedEnv);
            case '/api/admin/health':
              return handleAdminHealth(request, resolvedEnv);
            case '/api/admin/cohorts':
              return handleAdminCohorts(request, resolvedEnv);
            case '/api/admin/revenue':
              return handleAdminRevenue(request, resolvedEnv);
            case '/api/admin/analytics':
              return handleAdminAnalytics(request, resolvedEnv);
            case '/api/admin/export/users':
              return handleAdminExportUsers(request, resolvedEnv);
            case '/api/admin/export/usage':
              return handleAdminExportUsage(request, resolvedEnv);
            case '/api/admin/export/audit':
              return handleAdminExportAudit(request, resolvedEnv);
            case '/api/admin/audit-log':
              return handleAdminAuditLog(request, resolvedEnv);
            case '/api/admin/notes':
              return handleAdminNotesRoute(route.method, request, resolvedEnv);
            case '/api/admin/tags':
              return route.method === 'GET'
                ? handleAdminGetTags(request, resolvedEnv)
                : handleAdminCreateTag(request, resolvedEnv);
            case '/api/admin/customer-tags':
              return handleAdminCustomerTagsRoute(route.method, request, resolvedEnv);
            case '/api/admin/customer-health':
              return handleAdminGetCustomerHealth(request, resolvedEnv);
            case '/api/admin/advanced-metrics':
              return handleAdminAdvancedMetrics(request, resolvedEnv);
            case '/api/admin/firehose':
              return handleGetFirehose(request, resolvedEnv);
            case '/api/internal/admin/firehose':
              return handleInternalFirehose(request, resolvedEnv);
            case '/api/stripe/webhook':
              return handleStripeWebhook(request, resolvedEnv);
            case '/api/billing/portal':
              return handleBillingPortal(request, resolvedEnv);
            case '/api/billing/checkout':
              return handleCreateCheckout(request, resolvedEnv);
            case '/api/billing/checkout-session':
              return handleCheckoutSessionStatus(request, resolvedEnv);
            case '/api/admin/stripe/sync':
              return handleAdminStripeSync(request, resolvedEnv);
            case '/api/admin/stripe/metrics':
              return handleAdminStripeMetrics(request, resolvedEnv);
            default:
              return casesHandled(route);
          }
        });
      } catch (error: unknown) {
        Sentry.captureException(error);
        return errorResponse('Internal server error', 500);
      }
    }),

    async scheduled(
      controller: ScheduledController,
      env: Env,
      ctx: ExecutionContext
    ): Promise<void> {
      await withPostgres(env, ctx, 'cron:' + controller.cron, resolved =>
        runScheduledJobs(
          resolved.DB,
          controller,
          resolved.DB_BACKEND === 'postgres' ? 'postgres' : 'd1'
        )
      );
    },
  }
);
