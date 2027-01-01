import { Effect, Exit } from 'effect';
import * as Schema from 'effect/Schema';
import { type Env, errorResponse } from '../../api';
import { authenticateSession, isAdminCustomer, type AuthedSession } from '../../admin-auth';
import { decodeBoundedJsonResponse } from '../../body';
import { type BillingCatalog } from '../../contracts/billing-offer';
import { IdRowSchema, optionalRowValue, readOptionalExtraRow } from '../../contracts/d1-extras';
import { decodeStripeJson } from '../../contracts/stripe';
import { reportError } from '../../observability';

const MAX_STRIPE_API_RESPONSE_BYTES = 2 * 1024 * 1024;

/** A Stripe object reference: present after decoding or SQL null when absent. */
export const OptionalStripeReferenceId = Schema.Union(
  Schema.Null,
  Schema.String.pipe(Schema.minLength(1))
);

/**
 * Fetch a Stripe API resource and decode its JSON payload.
 *
 * Network failures, non-JSON responses, and schema violations all resolve to
 * null so callers share one uniform "Stripe call failed" channel; every
 * failure cause is reported to observability before null is returned.
 */
export async function fetchStripeJson<S extends Schema.Schema.AnyNoContext>(
  apiKey: string,
  url: string | URL,
  schema: S,
  reason: string,
  init: RequestInit = {},
  stripeFetch: typeof fetch = fetch
): Promise<Schema.Schema.Type<S> | null> {
  try {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${apiKey}`);
    const response = await stripeFetch(url, { ...init, headers });
    const payload = await Effect.runPromise(
      decodeBoundedJsonResponse(response, MAX_STRIPE_API_RESPONSE_BYTES)
    );
    const decoded = await Effect.runPromiseExit(decodeStripeJson(schema, reason, payload));
    if (Exit.isFailure(decoded)) {
      reportError(reason, decoded.cause);
      return null;
    }
    return decoded.value;
  } catch (error: unknown) {
    reportError(reason, error);
    return null;
  }
}

export function billingCatalog(env: Env): BillingCatalog {
  return {
    proPriceId: env.STRIPE_PRO_PRICE_ID,
    teamPriceId: env.STRIPE_TEAM_PRICE_ID,
  };
}

/** Require an admin session plus a configured Stripe key; Response denies the caller. */
export async function requireAdmin(request: Request, env: Env): Promise<AuthedSession | Response> {
  const authOrDenied = await authenticateSession(request, env);
  if (authOrDenied instanceof Response) return authOrDenied;

  const adminExit = await Effect.runPromiseExit(isAdminCustomer(env.DB, authOrDenied.user.id));
  if (Exit.isFailure(adminExit)) {
    reportError('Billing admin authorization failed', adminExit.cause);
    return errorResponse('Admin authorization unavailable', 503);
  }
  if (!adminExit.value) {
    return errorResponse('Forbidden', 403);
  }
  if (!env.STRIPE_SECRET_KEY) {
    return errorResponse('Billing is not configured', 503);
  }
  return authOrDenied;
}

/** Resolve an internal customer id from a Stripe customer id. */
export async function resolveStripeCustomerId(
  db: D1Database,
  stripeCustomerId: string | null | undefined
): Promise<
  | { readonly ok: true; readonly customerId: string }
  | { readonly ok: false; readonly reason: 'invalid-row' | 'unlinked' }
> {
  const customerRow = await db
    .prepare('SELECT id FROM customers WHERE stripe_customer_id = ?')
    .bind(stripeCustomerId)
    .first();
  const customerLookup = await readOptionalExtraRow(
    IdRowSchema,
    'Billing customer id row has an invalid shape',
    customerRow
  );
  if (customerLookup._tag === 'invalid') {
    return { ok: false, reason: 'invalid-row' };
  }
  const customer = optionalRowValue(customerLookup);
  if (customer === undefined) {
    return { ok: false, reason: 'unlinked' };
  }
  return { ok: true, customerId: customer.id };
}

/**
 * The subscription that generated an invoice, when the invoice is a
 * subscription invoice.
 *
 * Fields are already boundary-decoded (`StripeInvoiceFields`); this collapses
 * both wire shapes into one domain value. Pre-basil API versions carry
 * top-level `subscription`; basil (2025-03-31) deprecated it in favor of
 * `parent.subscription_details.subscription` guarded by `parent.type`
 * (docs.stripe.com/changelog/basil/2025-03-31/adds-new-parent-field-to-invoicing-objects).
 */
export function invoiceSubscriptionId(invoice: {
  readonly subscription?: string | null | undefined;
  readonly parent?:
    | {
        readonly type?: string | undefined;
        readonly subscription_details?:
          { readonly subscription?: string | null | undefined } | undefined;
      }
    | undefined;
}): string | undefined {
  const topLevel = Schema.decodeEither(OptionalStripeReferenceId)(invoice.subscription ?? null);
  if (topLevel._tag === 'Right' && topLevel.right !== null) return topLevel.right;
  if (invoice.parent?.type !== 'subscription_details') return undefined;
  const viaParent = Schema.decodeEither(OptionalStripeReferenceId)(
    invoice.parent.subscription_details?.subscription ?? null
  );
  return viaParent._tag === 'Right' && viaParent.right !== null ? viaParent.right : undefined;
}

/** Idempotent invoice upsert shared by webhook and admin-sync ingestion paths. */
export function buildInvoiceUpsert(
  db: D1Database,
  invoice: {
    readonly stripeInvoiceId: string;
    readonly customerId: string;
    readonly amountCents: number | null;
    readonly currency: string | null;
    readonly status: string | null;
    readonly invoiceUrl: string | null;
    readonly invoicePdf: string | null;
    readonly periodStart: number | null;
    readonly periodEnd: number | null;
    readonly createdAtEpoch: number;
  }
): D1PreparedStatement {
  // COALESCE keeps previously stored URL/period fields when Stripe omits them
  // on a later delivery (webhook-first invoices keep fresh URLs after sync).
  return db
    .prepare(
      `INSERT INTO invoices (id, customer_id, stripe_invoice_id, amount_cents, currency, status, invoice_url, invoice_pdf, period_start, period_end, created_at)
       VALUES (COALESCE((SELECT id FROM invoices WHERE stripe_invoice_id = ?), ?), ?, ?, ?, ?, ?, ?, ?, datetime(?, 'unixepoch'), datetime(?, 'unixepoch'), datetime(?, 'unixepoch'))
       ON CONFLICT (id) DO UPDATE SET
         customer_id = excluded.customer_id,
         amount_cents = excluded.amount_cents,
         currency = excluded.currency,
         status = excluded.status,
         invoice_url = COALESCE(excluded.invoice_url, invoices.invoice_url),
         invoice_pdf = COALESCE(excluded.invoice_pdf, invoices.invoice_pdf),
         period_start = COALESCE(excluded.period_start, invoices.period_start),
         period_end = COALESCE(excluded.period_end, invoices.period_end)`
    )
    .bind(
      invoice.stripeInvoiceId,
      crypto.randomUUID(),
      invoice.customerId,
      invoice.stripeInvoiceId,
      invoice.amountCents,
      invoice.currency,
      invoice.status,
      invoice.invoiceUrl,
      invoice.invoicePdf,
      invoice.periodStart,
      invoice.periodEnd,
      invoice.createdAtEpoch
    );
}
