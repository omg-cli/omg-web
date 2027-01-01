import { Effect, Exit } from 'effect';
import type { AdminBreakdownItem, AdminOverview } from '../../../../shared/admin-overview';
import type { LicensingSummary, LicensingSummaryState } from '../../../../shared/licensing-summary';
import { compactLabelRows, normalizedOptionalText } from './shared-schemas.server';
import { reportEffectFailure } from './observability.server';
import type { AdminOverviewForbidden, LicensingSummaryError } from './licensing/errors.server';
import {
  AdminActivityResponseSchema,
  AdminOverviewResponseSchema,
  DashboardResponseSchema,
} from './licensing/schemas.server';
import {
  loadPrivateWorkerPayload,
  type LicensingSummaryEnvironment,
  type LicensingSummaryIdentity,
} from './licensing/transport.server';
import { loadAdminServiceSession, loadUserPrivateWorkerPayload } from './licensing/session.server';

export {
  AdminOverviewForbidden,
  LicensingSummaryBodyTooLarge,
  LicensingSummaryInvalidInput,
  LicensingSummaryInvalidPayload,
  LicensingSummaryServiceUnavailable,
  LicensingSummaryStoreUnavailable,
  LicensingSummaryWorkerRejected,
  type LicensingServiceOperation,
  type LicensingSummaryError,
} from './licensing/errors.server';

export {
  loadInternalWorkerPayload,
  loadPrivateWorkerPayload,
  parseLicensingInput,
  requestPrivateWorkerPayload,
  requestPrivateWorkerResponse,
  sendInternalWorkerPayload,
  sendPrivateWorkerPayload,
  type LicensingServiceSession,
  type LicensingSummaryEnvironment,
  type LicensingSummaryIdentity,
} from './licensing/transport.server';

export {
  loadAdminServiceSession,
  loadUserPrivateWorkerPayload,
  loadUserServiceSession,
  requireAdminServiceAccess,
  sendUserPrivateWorkerPayload,
} from './licensing/session.server';

const DASHBOARD_BODY_LIMIT = 1024 * 1024;
const ADMIN_ACTIVITY_BODY_LIMIT = 128 * 1024;

type NullableAdminBreakdownItem = Omit<AdminBreakdownItem, 'label'> & {
  readonly label: string | null;
};

function compactBreakdown(
  rows: ReadonlyArray<NullableAdminBreakdownItem>
): ReadonlyArray<AdminBreakdownItem> {
  return compactLabelRows(
    rows,
    row => row.label,
    (row, label) => ({ label, count: row.count })
  );
}

/** Load the private, browser-safe operator overview for one verified admin. */
export function loadAdminOverview(
  identity: LicensingSummaryIdentity,
  env: LicensingSummaryEnvironment
): Effect.Effect<AdminOverview, LicensingSummaryError | AdminOverviewForbidden> {
  return Effect.gen(function* () {
    const session = yield* loadAdminServiceSession(identity, env);
    const [overview, activity] = yield* Effect.all(
      [
        loadPrivateWorkerPayload(
          env,
          session,
          '/api/admin/dashboard',
          'admin-overview',
          DASHBOARD_BODY_LIMIT,
          AdminOverviewResponseSchema
        ),
        loadPrivateWorkerPayload(
          env,
          session,
          '/api/admin/activity?page=1&limit=10',
          'admin-activity',
          ADMIN_ACTIVITY_BODY_LIMIT,
          AdminActivityResponseSchema
        ),
      ],
      { concurrency: 'unbounded' }
    );

    return {
      totalUsers: overview.overview.total_users,
      activeLicenses: overview.overview.active_licenses,
      activeMachines: overview.overview.active_machines,
      totalInstalls: overview.overview.total_installs,
      commands30d: overview.usage.total_commands,
      packagesInstalled30d: overview.usage.total_packages_installed,
      searches30d: overview.usage.total_searches,
      timeSavedMs30d: overview.usage.total_time_saved_ms,
      commandSuccess24h: overview.overview.command_health.success,
      commandFailure24h: overview.overview.command_health.failure,
      dailyActivity: overview.daily_active_users.map(day => ({
        date: day.date,
        activeUsers: day.active_users,
        commands: day.commands,
      })),
      recentSignups: overview.recent_signups,
      fleetVersions: compactBreakdown(
        overview.fleet.versions.map(item => ({ label: item.omg_version, count: item.count }))
      ),
      installsByPlatform: compactBreakdown(
        overview.installs_by_platform.map(item => ({ label: item.platform, count: item.count }))
      ),
      tiers: compactBreakdown(
        overview.tiers.map(item => ({ label: item.tier, count: item.count }))
      ),
      subscriptions: compactBreakdown(
        overview.subscriptions.map(item => ({ label: item.status, count: item.count }))
      ),
      activity: activity.activity.map(item => ({
        action: item.action,
        resourceType: normalizedOptionalText(item.resource_type),
        createdAt: item.created_at,
      })),
    };
  });
}

export function loadLicensingSummary(
  identity: LicensingSummaryIdentity,
  env: LicensingSummaryEnvironment
): Effect.Effect<LicensingSummary, LicensingSummaryError> {
  return Effect.gen(function* () {
    const dashboard = yield* loadUserPrivateWorkerPayload(
      identity,
      env,
      '/api/dashboard',
      'dashboard',
      DASHBOARD_BODY_LIMIT,
      DashboardResponseSchema
    );
    return {
      tier: dashboard.license.tier,
      status: dashboard.license.status,
      maxMachines: dashboard.license.max_machines,
      activeMachines: dashboard.machines.length,
      isAdmin: dashboard.is_admin,
      machines: dashboard.machines.map(machine => ({
        hostname: normalizedOptionalText(machine.hostname),
        operatingSystem: normalizedOptionalText(machine.os),
        architecture: normalizedOptionalText(machine.arch),
        version: normalizedOptionalText(machine.omg_version),
        lastSeenAt: machine.last_seen_at,
        firstSeenAt: machine.first_seen_at,
      })),
      expiresAt: dashboard.license.expires_at,
      subscription:
        dashboard.subscription === null
          ? null
          : {
              status: dashboard.subscription.status,
              periodEnd: dashboard.subscription.current_period_end,
              cancelAtPeriodEnd: dashboard.subscription.cancel_at_period_end === 1,
            },
      usage: {
        totalCommands: dashboard.usage.total_commands,
        packagesInstalled: dashboard.usage.total_packages_installed,
        runtimeSwitches: dashboard.usage.total_runtimes_switched,
        timeSavedMs: dashboard.usage.total_time_saved_ms,
        currentStreak: dashboard.usage.current_streak,
        topPackage: dashboard.global_stats.top_package,
        topRuntime: dashboard.global_stats.top_runtime,
      },
    };
  });
}

/** Ground a verified-account Effect into a serializable route state. */
export async function runAccountFeatureState<T, R>(
  identity: LicensingSummaryIdentity,
  effect: Effect.Effect<T, LicensingSummaryError>,
  failureEvent: string,
  onSuccess: (value: T) => R
): Promise<R | { readonly status: 'verification-required' } | { readonly status: 'unavailable' }> {
  if (!identity.emailVerified) {
    return { status: 'verification-required' };
  }
  const exit = await Effect.runPromiseExit(effect);
  if (Exit.isSuccess(exit)) {
    return onSuccess(exit.value);
  }
  reportEffectFailure(failureEvent, exit.cause);
  return { status: 'unavailable' };
}

/** Ground the typed licensing Effect into the serializable dashboard state. */
export function loadLicensingSummaryState(
  identity: LicensingSummaryIdentity,
  env: LicensingSummaryEnvironment
): Promise<LicensingSummaryState> {
  return runAccountFeatureState(
    identity,
    loadLicensingSummary(identity, env),
    'licensing.summary_unavailable',
    summary => ({ status: 'available', summary })
  );
}
