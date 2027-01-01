import * as Schema from 'effect/Schema';
import { Effect } from 'effect';
import { D1Number, NullableStringSchema } from '../../../../shared/d1-rows';
import { type Env, errorResponse, respondFromEffect, ACHIEVEMENTS, TIER_FEATURES } from '../api';
import { isAdminCustomer, requireSession, type SessionUnauthorizedError } from '../admin-auth';
import { casesHandled } from '../prelude';
import {
  AccountDashboardParseError,
  AchievementUnlockRowSchema,
  DailyUsageRowSchema,
  DashboardMachineRowSchema,
  InvoiceRowSchema,
  LeaderboardRowSchema,
  StreakDateRowSchema,
  SubscriptionRowSchema,
  UsageStatsRowSchema,
  TopPackageRowSchema,
  TopRuntimeRowSchema,
  decodeRow,
  decodeRowArray,
} from '../contracts/account-dashboard';

/** License columns loaded by general `/api/dashboard` reads (never selects raw `license_key`). */
const AccountLicenseRowSchema = Schema.Struct({
  id: Schema.String.pipe(Schema.minLength(1)),
  tier: Schema.String,
  status: Schema.String,
  max_seats: Schema.optional(Schema.Union(Schema.Null, Schema.Number)),
  max_machines: Schema.optional(Schema.Union(Schema.Null, Schema.Number)),
  expires_at: Schema.Union(Schema.Null, Schema.String),
});

/** Combined 30-day cohort rank and total active license count from one `usage_daily` scan. */
const PercentileCohortRowSchema = Schema.Struct({
  total_users: D1Number,
  better_users: D1Number,
});

/** Account dashboard wire schema without raw `license_key` credential material. */
export const AccountDashboardResponseSchema = Schema.Struct({
  user: Schema.Struct({
    id: Schema.String,
    email: Schema.String,
    name: NullableStringSchema,
    avatar_url: NullableStringSchema,
    created_at: Schema.String,
  }),
  license: Schema.Struct({
    id: Schema.String,
    tier: Schema.String,
    status: Schema.String,
    max_machines: Schema.Number,
    expires_at: NullableStringSchema,
    features: Schema.Array(Schema.String),
  }),
  machines: Schema.Array(DashboardMachineRowSchema),
  usage: Schema.Struct({
    total_commands: Schema.Number,
    total_packages_installed: Schema.Number,
    total_packages_searched: Schema.Number,
    total_runtimes_switched: Schema.Number,
    total_sbom_generated: Schema.Number,
    total_vulnerabilities_found: Schema.Number,
    total_time_saved_ms: Schema.Number,
    current_streak: Schema.Number,
    longest_streak: Schema.Number,
    daily: Schema.Array(
      Schema.Struct({
        date: Schema.String,
        commands_run: Schema.Number,
        time_saved_ms: Schema.Number,
      })
    ),
    breakdown: Schema.Struct({
      installed: Schema.Number,
      searched: Schema.Number,
      switched: Schema.Number,
      sbom: Schema.Number,
      vulns: Schema.Number,
    }),
  }),
  achievements: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      emoji: Schema.String,
      name: Schema.String,
      description: Schema.String,
      unlocked: Schema.Boolean,
      unlocked_at: NullableStringSchema,
    })
  ),
  subscription: Schema.Union(
    Schema.Null,
    Schema.Struct({
      status: Schema.String,
      current_period_start: NullableStringSchema,
      current_period_end: NullableStringSchema,
      cancel_at_period_end: Schema.Number,
    })
  ),
  invoices: Schema.Array(Schema.Unknown),
  is_admin: Schema.Boolean,
  leaderboard: Schema.Array(
    Schema.Struct({
      user: Schema.String,
      time_saved: Schema.Number,
    })
  ),
  global_stats: Schema.Struct({
    top_package: Schema.NullOr(Schema.String),
    top_runtime: Schema.NullOr(Schema.String),
    percentile: Schema.NullOr(Schema.Number),
  }),
});

export type AccountDashboardResponse = Schema.Schema.Type<typeof AccountDashboardResponseSchema>;

/** The customer has no license row. */
class LicenseNotFoundError extends Error {
  readonly _tag = 'LicenseNotFoundError';
  constructor() {
    super('License not found');
  }
}

/** D1 was unavailable while loading the account dashboard. */
class DashboardStoreUnavailable extends Error {
  readonly _tag = 'DashboardStoreUnavailable';
  constructor(
    readonly operation: string,
    override readonly cause?: unknown
  ) {
    super(`Dashboard store unavailable during ${operation}`);
  }
}

function queryFirst(
  db: D1Database,
  sql: string,
  params: ReadonlyArray<string | number>,
  operation: string
) {
  return Effect.tryPromise({
    try: () =>
      db
        .prepare(sql)
        .bind(...params)
        .first(),
    catch: cause => new DashboardStoreUnavailable(operation, cause),
  });
}

function queryDashboardReads(db: D1Database, customerId: string, licenseId: string) {
  return Effect.tryPromise({
    try: async () => {
      const [
        listMachines,
        usageStats,
        dailyUsage,
        achievements,
        streak,
        subscription,
        invoices,
        topPackage,
        topRuntime,
        leaderboard,
      ] = await db.batch([
        db
          .prepare(
            `SELECT id, machine_id, hostname, os, arch, omg_version, last_seen_at, first_seen_at, is_active
       FROM machines WHERE license_id = ? AND is_active = 1 ORDER BY last_seen_at DESC`
          )
          .bind(licenseId),
        db
          .prepare(
            `SELECT
         SUM(commands_run) as total_commands,
         SUM(packages_installed) as total_packages_installed,
         SUM(packages_searched) as total_packages_searched,
         SUM(runtimes_switched) as total_runtimes_switched,
         SUM(sbom_generated) as total_sbom_generated,
         SUM(vulnerabilities_found) as total_vulnerabilities_found,
         SUM(time_saved_ms) as total_time_saved_ms
       FROM usage_daily
       WHERE license_id = ? AND date >= date('now', '-30 days')`
          )
          .bind(licenseId),
        db
          .prepare(
            `SELECT date, commands_run, time_saved_ms
       FROM usage_daily
       WHERE license_id = ? AND date >= date('now', '-14 days')
       ORDER BY date ASC`
          )
          .bind(licenseId),
        db
          .prepare(`SELECT achievement_id, unlocked_at FROM achievements WHERE customer_id = ?`)
          .bind(customerId),
        db
          .prepare(
            `SELECT date FROM usage_daily
       WHERE license_id = ? AND commands_run > 0
       ORDER BY date DESC`
          )
          .bind(licenseId),
        db
          .prepare(
            `SELECT status, current_period_start, current_period_end, cancel_at_period_end
       FROM subscriptions WHERE customer_id = ? ORDER BY created_at DESC LIMIT 1`
          )
          .bind(customerId),
        db
          .prepare(
            `SELECT id, amount_cents, currency, status, invoice_url, invoice_pdf, period_start, period_end, created_at
       FROM invoices WHERE customer_id = ? ORDER BY created_at DESC LIMIT 10`
          )
          .bind(customerId),
        db
          .prepare(
            `SELECT package_name
       FROM usage_package_daily
       WHERE license_id = ? AND date >= date('now', '-30 days')
       GROUP BY package_name
       ORDER BY SUM(usage_count) DESC, package_name ASC
       LIMIT 1`
          )
          .bind(licenseId),
        db
          .prepare(
            `SELECT runtime AS dimension
       FROM usage_runtime_daily
       WHERE license_id = ? AND date >= date('now', '-30 days')
       GROUP BY runtime
       ORDER BY SUM(usage_count) DESC, runtime ASC
       LIMIT 1`
          )
          .bind(licenseId),
        db.prepare(
          `SELECT SUBSTR(c.email, 1, 1) || '***' as user, SUM(u.time_saved_ms) as time_saved
       FROM usage_daily u
       JOIN licenses l ON u.license_id = l.id
       JOIN customers c ON l.customer_id = c.id
       GROUP BY c.id
       ORDER BY time_saved DESC
       LIMIT 3`
        ),
      ]);
      if (
        !listMachines?.success ||
        !usageStats?.success ||
        !dailyUsage?.success ||
        !achievements?.success ||
        !streak?.success ||
        !subscription?.success ||
        !invoices?.success ||
        !topPackage?.success ||
        !topRuntime?.success ||
        !leaderboard?.success
      ) {
        throw new Error('Incomplete dashboard batch results');
      }
      return {
        listMachines,
        usageStats,
        dailyUsage,
        achievements,
        streak,
        subscription,
        invoices,
        topPackage,
        topRuntime,
        leaderboard,
      };
    },
    catch: cause => new DashboardStoreUnavailable('dashboardBatch', cause),
  });
}

/**
 * Load the Worker account dashboard for the authenticated customer.
 *
 * @param request - Incoming GET with Bearer token.
 * @param env - Worker bindings.
 * @returns The dashboard payload, or a tagged dashboard error.
 */
function getAccountDashboard(
  request: Request,
  env: Env
): Effect.Effect<
  AccountDashboardResponse,
  | SessionUnauthorizedError
  | LicenseNotFoundError
  | AccountDashboardParseError
  | DashboardStoreUnavailable
> {
  return Effect.gen(function* () {
    const auth = yield* requireSession(request, env).pipe(
      Effect.catchTag('SessionStoreUnavailableError', error =>
        Effect.fail(new DashboardStoreUnavailable('session', error))
      )
    );
    const user = auth.user;

    const isAdmin = yield* isAdminCustomer(env.DB, user.id).pipe(
      Effect.mapError(error => new DashboardStoreUnavailable('adminFlag', error))
    );

    const licenseRow = yield* queryFirst(
      env.DB,
      `SELECT id, tier, status, max_seats, max_machines, expires_at
       FROM licenses WHERE customer_id = ?`,
      [user.id],
      'findLicense'
    );
    if (licenseRow === null) {
      return yield* Effect.fail(new LicenseNotFoundError());
    }
    const license = yield* decodeRow(
      AccountLicenseRowSchema,
      'License row has an invalid shape',
      licenseRow
    );

    const reads = yield* queryDashboardReads(env.DB, user.id, license.id);

    const machineResult = reads.listMachines;
    const machines = yield* decodeRowArray(
      DashboardMachineRowSchema,
      'Machine rows have an invalid shape',
      machineResult.results
    );

    const usageRow = reads.usageStats.results[0] ?? null;
    const usageStats =
      usageRow === null
        ? {
            total_commands: 0,
            total_packages_installed: 0,
            total_packages_searched: 0,
            total_runtimes_switched: 0,
            total_sbom_generated: 0,
            total_vulnerabilities_found: 0,
            total_time_saved_ms: 0,
          }
        : yield* decodeRow(UsageStatsRowSchema, 'Usage stats row has an invalid shape', usageRow);

    const dailyResult = reads.dailyUsage;
    const daily = yield* decodeRowArray(
      DailyUsageRowSchema,
      'Daily usage rows have an invalid shape',
      dailyResult.results
    );

    const unlockResult = reads.achievements;
    const unlocks = yield* decodeRowArray(
      AchievementUnlockRowSchema,
      'Achievement rows have an invalid shape',
      unlockResult.results
    );
    const unlockMap = new Map(unlocks.map(row => [row.achievement_id, row.unlocked_at]));
    const achievements = ACHIEVEMENTS.map(item => ({
      id: item.id,
      emoji: item.emoji,
      name: item.name,
      description: item.description,
      unlocked: unlockMap.has(item.id),
      unlocked_at: unlockMap.get(item.id) ?? null,
    }));

    const streakResult = reads.streak;
    const streakRows = yield* decodeRowArray(
      StreakDateRowSchema,
      'Streak rows have an invalid shape',
      streakResult.results
    );
    const streakDates = streakRows.map(row => row.date);
    const dayNumbers = streakDates
      .map(date => Date.parse(`${date}T00:00:00Z`) / 86_400_000)
      .filter(Number.isFinite);
    let longestStreak = 0;
    let runLength = 0;
    let previousDay: number | undefined;
    for (const day of dayNumbers) {
      runLength = previousDay !== undefined && previousDay - day === 1 ? runLength + 1 : 1;
      longestStreak = Math.max(longestStreak, runLength);
      previousDay = day;
    }

    const today = Math.floor(Date.now() / 86_400_000);
    const startsNow = dayNumbers[0] === today || dayNumbers[0] === today - 1;
    let currentStreak = startsNow ? 1 : 0;
    if (startsNow) {
      for (let index = 1; index < dayNumbers.length; index += 1) {
        const previous = dayNumbers[index - 1];
        const current = dayNumbers[index];
        if (previous === undefined || current === undefined || previous - current !== 1) {
          break;
        }
        currentStreak += 1;
      }
    }

    const subscriptionRow = reads.subscription.results[0] ?? null;
    const subscription =
      subscriptionRow === null
        ? null
        : yield* decodeRow(
            SubscriptionRowSchema,
            'Subscription row has an invalid shape',
            subscriptionRow
          );

    const invoiceResult = reads.invoices;
    const invoices = yield* decodeRowArray(
      InvoiceRowSchema,
      'Invoice rows have an invalid shape',
      invoiceResult.results
    );

    const breakdown = {
      installed: usageStats.total_packages_installed,
      searched: usageStats.total_packages_searched,
      switched: usageStats.total_runtimes_switched,
      sbom: usageStats.total_sbom_generated,
      vulns: usageStats.total_vulnerabilities_found,
    };

    const topPackageRow = reads.topPackage.results[0] ?? null;
    const topPackage =
      topPackageRow === null
        ? null
        : (yield* decodeRow(
            TopPackageRowSchema,
            'Top package row has an invalid shape',
            topPackageRow
          )).package_name;

    const topRuntimeRow = reads.topRuntime.results[0] ?? null;
    const topRuntime =
      topRuntimeRow === null
        ? null
        : (yield* decodeRow(
            TopRuntimeRowSchema,
            'Top runtime row has an invalid shape',
            topRuntimeRow
          )).dimension;

    const cohortRow = yield* queryFirst(
      env.DB,
      `SELECT
         COUNT(*) AS total_users,
         SUM(CASE WHEN total_commands > ? THEN 1 ELSE 0 END) AS better_users
       FROM (
         SELECT license_id, COALESCE(SUM(commands_run), 0) AS total_commands
         FROM usage_daily
         WHERE date >= date('now', '-30 days')
         GROUP BY license_id
       ) AS ranked_licenses`,
      [usageStats.total_commands],
      'percentileRank'
    );
    const cohort =
      cohortRow === null
        ? null
        : yield* decodeRow(PercentileCohortRowSchema, 'Rank row has an invalid shape', cohortRow);
    const percentile =
      cohort === null || cohort.total_users === 0
        ? null
        : Math.round((1 - cohort.better_users / cohort.total_users) * 100);

    const leaderboardResult = reads.leaderboard;
    const leaderboard = yield* decodeRowArray(
      LeaderboardRowSchema,
      'Leaderboard rows have an invalid shape',
      leaderboardResult.results
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar_url: user.avatar_url,
        created_at: user.created_at,
      },
      license: {
        id: license.id,
        tier: license.tier,
        status: license.status,
        max_machines: license.max_seats ?? license.max_machines ?? 1,
        expires_at: license.expires_at,
        features:
          license.tier === 'pro' || license.tier === 'team' || license.tier === 'enterprise'
            ? TIER_FEATURES[license.tier].features
            : TIER_FEATURES.free.features,
      },
      machines,
      usage: {
        total_commands: usageStats.total_commands,
        total_packages_installed: usageStats.total_packages_installed,
        total_packages_searched: usageStats.total_packages_searched,
        total_runtimes_switched: usageStats.total_runtimes_switched,
        total_sbom_generated: usageStats.total_sbom_generated,
        total_vulnerabilities_found: usageStats.total_vulnerabilities_found,
        total_time_saved_ms: usageStats.total_time_saved_ms,
        current_streak: currentStreak,
        longest_streak: longestStreak,
        daily,
        breakdown,
      },
      achievements,
      subscription,
      invoices,
      is_admin: isAdmin,
      leaderboard,
      global_stats: {
        top_package: topPackage,
        top_runtime: topRuntime,
        percentile,
      },
    };
  });
}

/**
 * HTTP adapter for `GET /api/dashboard`.
 *
 * @param request - Incoming request.
 * @param env - Worker bindings.
 * @returns JSON dashboard payload or a mapped error response.
 */
export function handleGetDashboard(request: Request, env: Env): Promise<Response> {
  const dashboard = getAccountDashboard(request, env).pipe(
    Effect.flatMap(payload =>
      Schema.decodeUnknown(AccountDashboardResponseSchema)(payload).pipe(
        Effect.mapError(
          cause => new AccountDashboardParseError('Dashboard response has an invalid shape', cause)
        )
      )
    )
  );
  return respondFromEffect(dashboard, error => {
    switch (error._tag) {
      case 'SessionUnauthorizedError':
        return errorResponse(error.message, 401);
      case 'LicenseNotFoundError':
        return errorResponse(error.message, 404);
      case 'AccountDashboardParseError':
      case 'DashboardStoreUnavailable':
        return errorResponse(error.message, 500);
      default:
        return casesHandled(error);
    }
  });
}
