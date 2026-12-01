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

async function handleInstallsBadge(env: Env): Promise<Response> {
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
    return badgeResponse(badgeLookup.value.total.toLocaleString());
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
    const route = URL.parse(request.url)?.pathname ?? 'unknown';
    let response: Response;
    if (needsPostgres(env) && (env.DB_BACKEND !== 'postgres' || env.HYPERDRIVE === undefined)) {
      reportError(
        'deployment.invalid_configuration',
        'Production PostgreSQL binding is unavailable'
      );
      response = errorResponse('Service configuration unavailable', 503);
    } else {
      response = await withPostgres(env, ctx, route, resolved => handler(request, resolved, ctx));
    }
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

        switch (route.path) {
          case '/health/scheduled':
            return handleScheduledHealth(env);
          case '/health':
            return jsonResponse({
              status: 'ok',
              timestamp: new Date().toISOString(),
              version: env.CF_VERSION_METADATA ?? null,
              features: { billing: billingIsEnabled(env) ? 'enabled' : 'disabled' },
            });
          case '/api/auth/send-code':
            return handleSendCode(request, env);
          case '/api/auth/verify-code':
            return handleVerifyCode(request, env);
          case '/api/auth/verify-session':
            return handleVerifySession(request, env);
          case '/api/auth/logout':
            return handleLogout(request, env);
          case '/api/validate-license':
            return handleValidateLicense(request, env);
          case '/api/get-license':
            return handleGetLicense(request, env);
          case '/api/dashboard/link':
            return handleDashboardLink(request, env);
          case '/api/report-usage':
            return handleReportUsage(request, env);
          case '/api/install-ping':
            return handleInstallPing(request, env);
          case '/api/analytics':
            return handleAnalytics(request, env);
          case '/api/cli/event':
            return handleCliEvent(request, env);
          case '/api/cli/batch':
            return handleCliBatch(request, env);
          case '/api/license/members':
            return handleCliTeamMembers(request, env);
          case '/api/license/policies':
            return handleCliPolicies(request, env);
          case '/api/license/audit':
            return handleCliAuditLog(request, env);
          case '/api/privacy/status':
            return handlePrivacyStatus(request, env);
          case '/api/privacy/export':
            return handleExportMyData(request, env);
          case '/api/privacy/delete':
            return handleDeleteMyData(request, env);
          case '/api/privacy/opt-out':
            return handleOptOut(request, env);
          case '/api/docs/analytics':
            return handleDocsAnalytics(request, env, ctx);
          case '/api/docs/analytics/dashboard':
            return adminGated(request, env, handleDocsAnalyticsDashboard);
          case '/api/site/analytics/track':
            return handleTrackEvent(request, env);
          case '/api/site/analytics/geo':
            return adminGated(request, env, handleGetGeoAnalytics);
          case '/api/site/analytics/realtime':
            return adminGated(request, env, handleGetRealtimeAnalytics);
          case '/api/site/analytics/overview':
            return adminGated(request, env, handleGetAnalyticsOverview);
          case '/api/github-stats':
            return handleGitHubProxy(request, ctx);
          case '/api/internal/site-session':
            // Gating lives in the handler alone: it requires the exact
            // 'service-binding' header value plus the timing-safe checked
            // caller-specific BFF secret. A second presence-only check here would just
            // be a weaker duplicate of that rule.
            return handleCreateSiteSession(request, env);
          case '/api/internal/marketing-offer':
            return handleMarketingOffer(request, env);
          case '/api/internal/organization-invitation-email':
            return handleOrganizationInvitationEmail(request, env);
          case '/api/internal/organization-usage':
            return handleOrganizationUsage(request, env);
          case '/api/internal/organization-audit':
            return handleOrganizationAudit(request, env);
          case '/api/dashboard':
            return handleGetDashboard(request, env);
          case '/api/user/profile':
            return handleUpdateProfile(request, env);
          case '/api/license/regenerate':
            return handleRegenerateLicense(request, env);
          case '/api/machines/revoke':
            return handleRevokeMachine(request, env);
          case '/api/sessions':
            return handleGetSessions(request, env);
          case '/api/sessions/revoke':
            return handleRevokeSession(request, env);
          case '/api/audit-log':
            return handleGetAuditLog(request, env);
          case '/api/admin/dashboard':
            return handleAdminDashboard(request, env);
          case '/api/admin/users':
            return handleAdminCRMUsers(request, env);
          case '/api/admin/organizations':
            return handleAdminOrganizations(request, env);
          case '/api/admin/organizations/support':
            return handleAdminOrganizationSupport(request, env);
          case '/api/admin/user':
            return route.method === 'GET'
              ? handleAdminUserDetail(request, env)
              : handleAdminUpdateUser(request, env);
          case '/api/admin/activity':
            return handleAdminActivity(request, env);
          case '/api/admin/health':
            return handleAdminHealth(request, env);
          case '/api/admin/cohorts':
            return handleAdminCohorts(request, env);
          case '/api/admin/revenue':
            return handleAdminRevenue(request, env);
          case '/api/admin/analytics':
            return handleAdminAnalytics(request, env);
          case '/api/admin/export/users':
            return handleAdminExportUsers(request, env);
          case '/api/admin/export/usage':
            return handleAdminExportUsage(request, env);
          case '/api/admin/export/audit':
            return handleAdminExportAudit(request, env);
          case '/api/admin/audit-log':
            return handleAdminAuditLog(request, env);
          case '/api/admin/notes':
            return handleAdminNotesRoute(route.method, request, env);
          case '/api/admin/tags':
            return route.method === 'GET'
              ? handleAdminGetTags(request, env)
              : handleAdminCreateTag(request, env);
          case '/api/admin/customer-tags':
            return handleAdminCustomerTagsRoute(route.method, request, env);
          case '/api/admin/customer-health':
            return handleAdminGetCustomerHealth(request, env);
          case '/api/admin/advanced-metrics':
            return handleAdminAdvancedMetrics(request, env);
          case '/api/admin/firehose':
            return handleGetFirehose(request, env);
          case '/api/internal/admin/firehose':
            return handleInternalFirehose(request, env);
          case '/api/stripe/webhook':
            return handleStripeWebhook(request, env);
          case '/api/billing/portal':
            return handleBillingPortal(request, env);
          case '/api/billing/checkout':
            return handleCreateCheckout(request, env);
          case '/api/billing/checkout-session':
            return handleCheckoutSessionStatus(request, env);
          case '/api/admin/stripe/sync':
            return handleAdminStripeSync(request, env);
          case '/api/admin/stripe/metrics':
            return handleAdminStripeMetrics(request, env);
          case '/api/badge/installs':
            return handleInstallsBadge(env);
          default:
            return casesHandled(route);
        }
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
