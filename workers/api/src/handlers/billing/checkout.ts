import { Effect, Exit } from 'effect';
import * as Schema from 'effect/Schema';
import { EmailAddress } from '../../../../../shared/site-session';
import { type Env, enforceRateLimit, errorResponse, jsonResponse, logAudit } from '../../api';
import { authenticateSession, isAdminCustomer } from '../../admin-auth';
import { decodeJsonBody } from '../../body';
import { CheckoutRequestSchema, resolveBillingPrice } from '../../contracts/billing-offer';
import {
  StripeCustomerIdRowSchema,
  optionalRowValue,
  readOptionalExtraRow,
} from '../../contracts/d1-extras';
import {
  StripeCheckoutSessionSchema,
  StripeCheckoutStatusSchema,
  StripePortalSessionSchema,
} from '../../contracts/stripe';
import { deploymentAccountOrigin } from '../../deployment';
import { reportError, reportWarning } from '../../observability';
import { OptionalStripeReferenceId, billingCatalog, fetchStripeJson } from './shared';

const PortalBodySchema = Schema.Struct({
  email: Schema.optional(EmailAddress),
});

/** An active license provisioned for a paid checkout customer. */
const LicenseKeyTierRowSchema = Schema.Struct({
  license_key: Schema.String.pipe(Schema.minLength(1)),
  tier: Schema.String,
});

const MarketingPromotionRowSchema = Schema.Struct({
  stripe_promotion_code_id: Schema.String.pipe(Schema.pattern(/^promo_[A-Za-z0-9_]+$/)),
});

/** Checkout Session ids are high-entropy Stripe capabilities; bound the shape. */
const CheckoutSessionIdPattern = /^cs_(?:live|test)_[A-Za-z0-9]{10,200}$/;

interface StripeProviderDiagnostic {
  readonly code?: string | undefined;
  readonly type?: string | undefined;
  readonly param?: string | undefined;
}

/** Report bounded provider diagnostics without logging messages, customer data, or Stripe ids. */
function reportStripeRejection(event: string, error: StripeProviderDiagnostic): void {
  reportWarning(
    event,
    `type=${error.type ?? 'unspecified'} code=${error.code ?? 'unspecified'} param=${error.param ?? 'unspecified'}`
  );
}

/**
 * Deterministic Stripe Idempotency-Key so double-taps and retries reuse one
 * Checkout Session instead of minting a new one per click. Rotates daily so a
 * deliberate later purchase of the same offer is never blocked.
 */
async function checkoutIdentity(
  userId: string,
  offer: string,
  priceId: string,
  promotionCode: string | undefined
): Promise<{ readonly idempotencyKey: string; readonly integrationIdentifier: string }> {
  const day = new Date().toISOString().slice(0, 10);
  const digest = new Uint8Array(
    await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(
        `checkout:${userId}:${offer}:${priceId}:${promotionCode ?? 'standard'}:${day}`
      )
    )
  );
  const idempotencyKey = Array.from(digest.slice(0, 16))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');
  const suffix = Array.from(digest.slice(16, 24), byte =>
    String.fromCharCode('a'.charCodeAt(0) + (byte % 26))
  ).join('');
  return { idempotencyKey, integrationIdentifier: `omg_checkout_${suffix}` };
}

/** Stored Stripe customer id for an email, or a read failure marker. */
async function lookupStripeCustomerId(
  db: D1Database,
  email: string
): Promise<
  { readonly ok: true; readonly stripeCustomerId: string | null } | { readonly ok: false }
> {
  const row = await db
    .prepare('SELECT stripe_customer_id FROM customers WHERE email = ?')
    .bind(email.toLowerCase())
    .first();
  const lookup = await readOptionalExtraRow(
    StripeCustomerIdRowSchema,
    'Billing customer row has an invalid shape',
    row
  );
  if (lookup._tag === 'invalid') return { ok: false };
  return {
    ok: true,
    stripeCustomerId: lookup._tag === 'present' ? lookup.value.stripe_customer_id : null,
  };
}

export async function handleCreateCheckout(
  request: Request,
  env: Env,
  stripeFetch: typeof fetch = fetch
): Promise<Response> {
  const authOrDenied = await authenticateSession(request, env);
  if (authOrDenied instanceof Response) return authOrDenied;
  const auth = authOrDenied;

  const limited = await enforceRateLimit(env.API_RATE_LIMITER, `billing_checkout:${auth.user.id}`);
  if (limited !== null) {
    return limited;
  }

  const decoded = await Effect.runPromiseExit(decodeJsonBody(request, CheckoutRequestSchema));
  if (Exit.isFailure(decoded)) {
    return errorResponse('Invalid billing offer', 400);
  }
  const { offer, promotionCode } = decoded.value;
  const priceExit = await Effect.runPromiseExit(resolveBillingPrice(offer, billingCatalog(env)));
  if (Exit.isFailure(priceExit)) {
    return errorResponse('Billing offer unavailable', 503);
  }
  const priceId = priceExit.value;
  if (!env.STRIPE_SECRET_KEY) {
    return errorResponse('Billing is not configured', 503);
  }

  const email = auth.user.email.toLowerCase();
  const stripeCustomerId = auth.user.stripe_customer_id;

  let stripePromotionCodeId: string | null = null;
  if (promotionCode !== undefined) {
    const promotionRow = await env.DB.prepare(
      `SELECT stripe_promotion_code_id
       FROM marketing_offer_leads
       WHERE email = ? AND promotion_code = ? AND status = 'ready'
         AND julianday(expires_at) > julianday('now')`
    )
      .bind(email, promotionCode)
      .first();
    const promotionLookup = await readOptionalExtraRow(
      MarketingPromotionRowSchema,
      'Marketing promotion row has an invalid shape',
      promotionRow
    );
    if (promotionLookup._tag === 'invalid') {
      return errorResponse('Failed to load promotion code', 500);
    }
    const promotion = optionalRowValue(promotionLookup);
    if (promotion === undefined) {
      return errorResponse('Promotion code is not valid for this account', 400);
    }
    stripePromotionCodeId = promotion.stripe_promotion_code_id;
  }

  const identity = await checkoutIdentity(auth.user.id, offer, priceId, promotionCode);
  const params = new URLSearchParams({
    mode: 'subscription',
    'line_items[0][price]': priceId,
    'line_items[0][quantity]': '1',
    integration_identifier: identity.integrationIdentifier,
    // The landing page hosts the post-checkout modal; the template lets it
    // correlate the redirect with a real Checkout Session instead of trusting
    // a forgeable ?success=true flag.
    success_url: `${deploymentAccountOrigin(env)}/?success=true&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${deploymentAccountOrigin(env)}/#pricing`,
  });
  if (stripePromotionCodeId !== null) {
    params.set('discounts[0][promotion_code]', stripePromotionCodeId);
  }
  // Known buyers attach the stored Stripe customer so repeated checkouts do
  // not mint a fresh pending Customer object per attempt.
  if (stripeCustomerId === null) {
    params.set('customer_email', email);
  } else {
    params.set('customer', stripeCustomerId);
  }

  const session = await fetchStripeJson(
    env.STRIPE_SECRET_KEY,
    'https://api.stripe.com/v1/checkout/sessions',
    StripeCheckoutSessionSchema,
    'Stripe checkout session has an invalid shape',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': identity.idempotencyKey,
        'Stripe-Version': '2026-07-29.dahlia',
      },
      body: params,
    },
    stripeFetch
  );
  if (!session) {
    return errorResponse('Failed to create checkout session', 502);
  }

  if (session.error) {
    reportStripeRejection('Stripe checkout session rejected', session.error);
    return errorResponse('Failed to create checkout session', 502);
  }

  if (!session.url) {
    return errorResponse('Failed to create checkout session', 500);
  }

  await Effect.runPromise(
    logAudit(env.DB, auth.user.id, 'billing.checkout_created', 'checkout', session.id, request, {
      offer,
    })
  );

  return jsonResponse({ sessionId: session.id, url: session.url });
}

/**
 * Post-checkout fulfillment probe for the success modal.
 *
 * The caller must hold the same authenticated account session that created
 * checkout. Returns payment status and, once the signed webhook has provisioned
 * a license for that account, the license key itself. Entitlement enforcement
 * never depends on this endpoint — only webhook reconciliation grants tiers.
 */
export async function handleCheckoutSessionStatus(
  request: Request,
  env: Env,
  stripeFetch: typeof fetch = fetch
): Promise<Response> {
  const authOrDenied = await authenticateSession(request, env);
  if (authOrDenied instanceof Response) return authOrDenied;
  const auth = authOrDenied;
  if (!env.STRIPE_SECRET_KEY) {
    return errorResponse('Billing is not configured', 503);
  }
  const limited = await enforceRateLimit(env.API_RATE_LIMITER, `checkout_session:${auth.user.id}`);
  if (limited !== null) {
    return limited;
  }

  const sessionId = URL.parse(request.url)?.searchParams.get('id') ?? null;
  if (sessionId === null || !CheckoutSessionIdPattern.test(sessionId)) {
    return errorResponse('Invalid checkout session id', 400);
  }

  const session = await fetchStripeJson(
    env.STRIPE_SECRET_KEY,
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    StripeCheckoutStatusSchema,
    'Stripe checkout session has an invalid shape',
    {},
    stripeFetch
  );
  if (!session) {
    // Unknown ids surface as Stripe error payloads; one generic upstream
    // failure covers both without revealing which session ids exist.
    return errorResponse('Unable to verify checkout session', 502);
  }

  const paymentStatus = session.payment_status ?? 'unknown';
  if (paymentStatus !== 'paid') {
    return jsonResponse({ status: paymentStatus });
  }

  const email = session.customer_details?.email ?? session.customer_email ?? null;
  if (email !== null && email.toLowerCase() !== auth.user.email.toLowerCase()) {
    return errorResponse('Checkout session does not belong to this account', 403);
  }

  // Fulfillment is eventual: license rows are created by webhook projection,
  // so a paid session may briefly have nothing to hand out yet.
  const decodedCustomer = Schema.decodeEither(OptionalStripeReferenceId)(session.customer ?? null);
  const stripeCustomerId =
    decodedCustomer._tag === 'Right' && decodedCustomer.right !== null
      ? decodedCustomer.right
      : null;
  if (stripeCustomerId === null) {
    return jsonResponse({ status: paymentStatus, license: null });
  }

  const licenseRow = await env.DB.prepare(
    `SELECT l.license_key, l.tier FROM licenses l
     JOIN customers c ON l.customer_id = c.id
     WHERE c.id = ? AND c.stripe_customer_id = ? AND l.status = 'active'
     ORDER BY l.created_at DESC LIMIT 1`
  )
    .bind(auth.user.id, stripeCustomerId)
    .first();
  const lookup = await readOptionalExtraRow(
    LicenseKeyTierRowSchema,
    'License row has an invalid shape',
    licenseRow
  );
  if (lookup._tag === 'invalid') {
    reportError(`Checkout fulfillment license row has an invalid shape`, sessionId);
    return errorResponse('Internal server error', 500);
  }
  const license = optionalRowValue(lookup);
  return jsonResponse({
    status: paymentStatus,
    license:
      license === undefined ? null : { license_key: license.license_key, tier: license.tier },
  });
}

export async function handleBillingPortal(request: Request, env: Env): Promise<Response> {
  const authOrDenied = await authenticateSession(request, env);
  if (authOrDenied instanceof Response) return authOrDenied;
  const auth = authOrDenied;

  const decoded = await Effect.runPromiseExit(decodeJsonBody(request, PortalBodySchema));
  if (Exit.isFailure(decoded)) {
    return errorResponse('Invalid JSON body', 400);
  }
  const requestedEmail = decoded.value.email;
  const selfEmail = auth.user.email.toLowerCase();
  let email = selfEmail;
  if (requestedEmail !== undefined && requestedEmail !== selfEmail) {
    const adminExit = await Effect.runPromiseExit(isAdminCustomer(env.DB, auth.user.id));
    if (Exit.isSuccess(adminExit) && adminExit.value) {
      email = requestedEmail;
    }
  }

  let stripeCustomerId: string | null;
  if (email === selfEmail) {
    stripeCustomerId = auth.user.stripe_customer_id;
  } else {
    const storedCustomer = await lookupStripeCustomerId(env.DB, email);
    if (!storedCustomer.ok) {
      return errorResponse('Failed to load billing account', 500);
    }
    stripeCustomerId = storedCustomer.stripeCustomerId;
  }
  if (stripeCustomerId === null) {
    return errorResponse('No billing account found for this email', 404);
  }
  if (!env.STRIPE_SECRET_KEY) {
    return errorResponse('Billing is not configured', 503);
  }

  const session = await fetchStripeJson(
    env.STRIPE_SECRET_KEY,
    'https://api.stripe.com/v1/billing_portal/sessions',
    StripePortalSessionSchema,
    'Stripe portal session has an invalid shape',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        customer: stripeCustomerId,
        return_url: `${deploymentAccountOrigin(env)}/dashboard?portal=closed`,
      }),
    }
  );
  if (!session) {
    return errorResponse('Failed to create portal session', 502);
  }

  if (session.error) {
    reportStripeRejection('Stripe portal session rejected', session.error);
    return errorResponse('Failed to create portal session', 502);
  }
  if (!session.url) {
    return errorResponse('Failed to create portal session', 502);
  }

  await Effect.runPromise(
    logAudit(env.DB, auth.user.id, 'billing.portal_opened', 'portal', null, request, {
      target_email: email,
      stripe_customer_id: stripeCustomerId,
    })
  );

  return jsonResponse({ success: true, url: session.url });
}
