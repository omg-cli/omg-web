/** Admin product analytics, retention cohorts, revenue, and advanced metrics handlers. */
import { type Env, jsonResponse } from '../../api';
import * as AdminStore from '../../store/admin-store';
import { computeMrr, numberOrZero, storeResponse, withAdminContext } from './shared';

/**
 * Load product, growth, performance, and usage analytics.
 *
 * @param request - Incoming GET request.
 * @param env - Worker bindings.
 * @returns Computed analytics payload including real week-over-week growth.
 */
export async function handleAdminAnalytics(request: Request, env: Env): Promise<Response> {
  return withAdminContext(request, env, context =>
    storeResponse(AdminStore.loadAnalytics(env.DB), 'Failed to load analytics', data =>
      jsonResponse({
        request_id: context.requestId,
        commands_by_type: data.commandsByType,
        errors_by_type: data.errorsByType,
        growth: {
          new_users_7d: numberOrZero(data.growth?.new_users_7d),
          new_paid_7d: numberOrZero(data.growth?.new_paid_7d),
          growth_rate: numberOrZero(data.growthRate?.rate),
        },
        time_saved: { total_hours: numberOrZero(data.timeSaved?.total_hours) },
        funnel: {
          installs: numberOrZero(data.funnel?.installs),
          activated: numberOrZero(data.funnel?.activated),
          power_users: numberOrZero(data.funnel?.power_users),
        },
        churn_risk: { at_risk_users: numberOrZero(data.churnRisk?.at_risk_users) },
        retention_rate: numberOrZero(data.retentionRate?.rate),
        performance: {
          avg_latency_ms: numberOrZero(data.performance?.avg_ms),
          min_ms: numberOrZero(data.performance?.min_ms),
          max_ms: numberOrZero(data.performance?.max_ms),
          query_count: numberOrZero(data.performance?.count),
        },
        sessions: {
          total_30d: numberOrZero(data.sessions?.total_sessions),
          sessions_started: numberOrZero(data.sessions?.sessions_started),
          heartbeats_sent: numberOrZero(data.sessions?.heartbeats_sent),
          avg_duration_seconds: numberOrZero(data.sessions?.avg_duration_seconds),
          max_duration_seconds: numberOrZero(data.sessions?.max_duration_seconds),
        },
        user_journey: {
          funnel: {
            installed: numberOrZero(data.userJourney?.installed),
            activated: numberOrZero(data.userJourney?.activated),
            first_command: numberOrZero(data.userJourney?.first_command),
            exploring: numberOrZero(data.userJourney?.exploring),
            engaged: numberOrZero(data.userJourney?.engaged),
            power_user: numberOrZero(data.userJourney?.power_user),
          },
        },
        runtime_usage: data.runtimeUsage,
      })
    )
  );
}

/**
 * Load monthly signup/activity retention cohorts.
 *
 * @param request - Incoming GET request.
 * @param env - Worker bindings.
 * @returns Cohort month/index pairs with active-user counts.
 */
export async function handleAdminCohorts(request: Request, env: Env): Promise<Response> {
  return withAdminContext(request, env, context =>
    storeResponse(AdminStore.listCohorts(env.DB), 'Failed to load cohorts', cohorts =>
      jsonResponse({ request_id: context.requestId, cohorts })
    )
  );
}

/**
 * Load revenue history, MRR, and ARR.
 *
 * @param request - Incoming GET request.
 * @param env - Worker bindings.
 * @returns Monthly revenue, per-tier revenue, MRR, and projected ARR.
 */
export async function handleAdminRevenue(request: Request, env: Env): Promise<Response> {
  return withAdminContext(request, env, context =>
    storeResponse(AdminStore.loadRevenue(env.DB), 'Failed to load revenue', data => {
      const mrr = computeMrr(data.mrrTiers);
      return jsonResponse({
        request_id: context.requestId,
        mrr,
        arr: mrr * 12,
        monthly_revenue: data.monthly,
        revenue_by_tier: data.byTier,
      });
    })
  );
}

/**
 * Load advanced engagement, retention, adoption, and revenue metrics.
 *
 * @param request - Incoming GET request.
 * @param env - Worker bindings.
 * @returns Computed advanced-metrics payload including real expansion figures.
 */
export async function handleAdminAdvancedMetrics(request: Request, env: Env): Promise<Response> {
  return withAdminContext(request, env, context =>
    storeResponse(
      AdminStore.loadAdvancedMetrics(env.DB),
      'Failed to load advanced metrics',
      data => {
        const denominator = data.mau.count === 0 ? 1 : data.mau.count;
        const currentMrr = data.revenue.current_mrr;
        return jsonResponse({
          request_id: context.requestId,
          engagement: {
            dau: data.dau.count,
            wau: data.wau.count,
            mau: data.mau.count,
            stickiness: {
              daily_to_monthly: `${((data.dau.count / denominator) * 100).toFixed(1)}%`,
              weekly_to_monthly: `${((data.wau.count / denominator) * 100).toFixed(1)}%`,
            },
          },
          retention: { cohorts: data.retention },
          ltv_by_tier: data.ltvByTier,
          feature_adoption: data.adoption,
          command_heatmap: data.heatmap,
          runtime_adoption: data.runtimeRows,
          churn_risk_segments: data.churn,
          expansion_opportunities: data.expansion,
          time_to_value: data.timeToValue,
          revenue_metrics: {
            current_mrr: currentMrr,
            projected_arr: currentMrr * 12,
            expansion_mrr_12m: numberOrZero(data.expansionMrr?.rate),
          },
        });
      }
    )
  );
}
