import * as Schema from 'effect/Schema';
import { type Env, errorResponse, jsonResponse } from '../../api';
import { type BillingCatalog } from '../../contracts/billing-offer';
import { billingCatalog, fetchStripeJson, requireAdmin } from './shared';

/**
 * Admin: Get real-time Stripe metrics (MRR, subscriber counts, etc.)
 *
 * MRR math operates on fully-typed subscription items: recurring amounts are
 * normalized to a monthly value per interval (month/year/week/day), one-time
 * items are excluded from recurring revenue, each subscription is classified
 * into a tier exactly once via server-owned price IDs, and everything is
 * paginated past Stripe's 100-item page cap. Only USD amounts are summed;
 * mixing currencies into one number would be fiction.
 */
const MetricsPriceSchema = Schema.Struct({
  id: Schema.String.pipe(Schema.minLength(1)),
  unit_amount: Schema.optional(Schema.Union(Schema.Null, Schema.Number)),
  currency: Schema.optional(Schema.Union(Schema.Null, Schema.String)),
  recurring: Schema.optional(
    Schema.Struct({
      interval: Schema.optional(Schema.String),
      interval_count: Schema.optional(Schema.Number),
    })
  ),
});

const MetricsItemSchema = Schema.Struct({
  quantity: Schema.optional(Schema.Union(Schema.Null, Schema.Number)),
  price: MetricsPriceSchema,
});

const MetricsSubscriptionSchema = Schema.Struct({
  id: Schema.String.pipe(Schema.minLength(1)),
  items: Schema.Struct({
    data: Schema.Array(MetricsItemSchema),
  }),
});

const MetricsListSchema = Schema.Struct({
  has_more: Schema.Boolean,
  data: Schema.Array(MetricsSubscriptionSchema),
});

const BalanceFundsSchema = Schema.Struct({
  amount: Schema.Number,
  currency: Schema.optional(Schema.Union(Schema.Null, Schema.String)),
});

const BalanceSchema = Schema.Struct({
  available: Schema.Array(BalanceFundsSchema),
  pending: Schema.Array(BalanceFundsSchema),
});

type MetricsPrice = Schema.Schema.Type<typeof MetricsPriceSchema>;

type BalanceFunds = Schema.Schema.Type<typeof BalanceFundsSchema>;

/** Sum only USD funds so the reported balance matches its `currency` label. */
function usdTotal(funds: ReadonlyArray<BalanceFunds>): number {
  return funds.filter(fund => fund.currency === 'usd').reduce((sum, fund) => sum + fund.amount, 0);
}

type MetricsTier = 'pro' | 'team' | 'enterprise';

/** Monthly-normalized cents for a recurring price; null for one-time prices. */
function monthlyNormalizedCents(price: MetricsPrice): number | null {
  const recurring = price.recurring;
  if (recurring === undefined) return null;
  const amount = price.unit_amount ?? 0;
  const count = recurring.interval_count ?? 1;
  if (!Number.isInteger(count) || count <= 0) return null;
  switch (recurring.interval) {
    case 'month':
      return amount / count;
    case 'year':
      return amount / (12 * count);
    case 'week':
      return (amount * 52) / (12 * count);
    case 'day':
      return (amount * 365) / (12 * count);
    default:
      return null;
  }
}

/**
 * Classify a price by the server-owned catalog. Prices outside it get no tier
 * bucket — an amount heuristic would let any custom >= $200/mo price inflate
 * "enterprise".
 */
function classifyPriceTier(
  priceId: string,
  catalog: BillingCatalog,
  enterprisePriceId: string | undefined
): MetricsTier | undefined {
  if (catalog.proPriceId !== undefined && priceId === catalog.proPriceId) return 'pro';
  if (catalog.teamPriceId !== undefined && priceId === catalog.teamPriceId) return 'team';
  if (enterprisePriceId !== undefined && priceId === enterprisePriceId) return 'enterprise';
  return undefined;
}

export async function handleAdminStripeMetrics(request: Request, env: Env): Promise<Response> {
  const authOrDenied = await requireAdmin(request, env);
  if (authOrDenied instanceof Response) return authOrDenied;

  const catalog = billingCatalog(env);
  let mrrCents = 0;
  let activeSubscriptions = 0;
  const tierCounts = { pro: 0, team: 0, enterprise: 0 } satisfies Record<MetricsTier, number>;
  let startingAfter: string | undefined;

  for (;;) {
    const url = URL.parse('https://api.stripe.com/v1/subscriptions');
    if (url === null) {
      return errorResponse('Failed to load Stripe metrics', 500);
    }
    url.searchParams.set('status', 'active');
    url.searchParams.set('limit', '100');
    if (startingAfter !== undefined) url.searchParams.set('starting_after', startingAfter);

    const page = await fetchStripeJson(
      env.STRIPE_SECRET_KEY,
      url,
      MetricsListSchema,
      'Stripe metrics subscription list has an invalid shape'
    );
    if (!page) {
      return errorResponse('Failed to load Stripe metrics', 502);
    }

    for (const sub of page.data) {
      activeSubscriptions++;
      let tierAssigned = false;
      for (const item of sub.items.data) {
        const monthly = monthlyNormalizedCents(item.price);
        if (monthly !== null && item.price.currency === 'usd') {
          mrrCents += monthly * (item.quantity ?? 1);
        }
        // Tier is counted once per subscription even when it carries multiple
        // items, keeping tier_breakdown consistent with active_subscriptions.
        if (!tierAssigned) {
          const tier = classifyPriceTier(item.price.id, catalog, env.STRIPE_ENT_PRICE_ID);
          if (tier !== undefined) {
            tierCounts[tier]++;
            tierAssigned = true;
          }
        }
      }
    }

    if (!page.has_more) break;
    const cursor = page.data.at(-1)?.id;
    if (cursor === undefined) {
      return errorResponse('Failed to load Stripe metrics', 502);
    }
    startingAfter = cursor;
  }

  // Fetch recent balance (available + pending)
  const balance = await fetchStripeJson(
    env.STRIPE_SECRET_KEY,
    'https://api.stripe.com/v1/balance',
    BalanceSchema,
    'Stripe balance has an invalid shape'
  );
  if (!balance) {
    return errorResponse('Failed to load Stripe balance', 502);
  }

  const availableBalance = usdTotal(balance.available);
  const pendingBalance = usdTotal(balance.pending);

  return jsonResponse({
    mrr: Math.round(mrrCents),
    arr: Math.round(mrrCents * 12),
    active_subscriptions: activeSubscriptions,
    tier_breakdown: tierCounts,
    balance: {
      available: availableBalance,
      pending: pendingBalance,
      currency: 'usd',
    },
  });
}
