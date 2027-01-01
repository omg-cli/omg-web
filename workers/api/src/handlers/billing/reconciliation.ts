import { Effect } from 'effect';
import type * as Schema from 'effect/Schema';
import { type Env, jsonResponse, logAudit } from '../../api';
import { IdRowSchema, optionalRowValue, readOptionalExtraRow } from '../../contracts/d1-extras';
import { decodeThrownMessage } from '../../contracts/http-bodies';
import {
  StripeCustomerListSchema,
  StripeInvoiceListSchema,
  StripeSubscriptionListSchema,
} from '../../contracts/stripe';
import { reconcileStripeSubscriptionSignal } from '../../stripe-reconciliation';
import {
  billingCatalog,
  buildInvoiceUpsert,
  fetchStripeJson,
  invoiceSubscriptionId,
  requireAdmin,
  resolveStripeCustomerId,
} from './shared';

/** Page a Stripe list and sync each item with uniform counting and error reporting. */
async function syncStripeList<
  S extends Schema.Schema.AnyNoContext & {
    readonly Type: {
      readonly data: ReadonlyArray<{ readonly id: string }>;
      readonly has_more: boolean;
    };
  },
>(
  apiKey: string,
  path: string,
  extraParams: ReadonlyArray<readonly [string, string]>,
  label: string,
  schema: S,
  errors: string[],
  itemLabel: (item: Schema.Schema.Type<S>['data'][number]) => string,
  syncItem: (item: Schema.Schema.Type<S>['data'][number]) => Promise<boolean>,
  recordSynced: () => void
): Promise<void> {
  let startingAfter: string | undefined;
  for (;;) {
    const url = URL.parse(`https://api.stripe.com/v1/${path}`);
    if (url === null) {
      errors.push(`Stripe ${label} list URL is invalid`);
      return;
    }
    url.searchParams.set('limit', '100');
    for (const [key, value] of extraParams) url.searchParams.set(key, value);
    if (startingAfter) url.searchParams.set('starting_after', startingAfter);

    const page = await fetchStripeJson(
      apiKey,
      url,
      schema,
      `Stripe ${label} list has an invalid shape`
    );
    if (!page) {
      errors.push(`Stripe ${label} list has an invalid shape`);
      return;
    }

    for (const item of page.data) {
      try {
        if (await syncItem(item)) recordSynced();
      } catch (error: unknown) {
        errors.push(`${itemLabel(item)}: ${decodeThrownMessage(error) || 'unknown error'}`);
      }
    }

    if (!page.has_more) return;
    const cursor = page.data.at(-1)?.id;
    if (cursor === undefined) {
      errors.push(`Stripe ${label} pagination cursor is missing`);
      return;
    }
    startingAfter = cursor;
  }
}

/**
 * Admin: Sync all Stripe data (customers, subscriptions, invoices)
 * This is useful for initial setup or data recovery
 */
export async function handleAdminStripeSync(request: Request, env: Env): Promise<Response> {
  const authOrDenied = await requireAdmin(request, env);
  if (authOrDenied instanceof Response) return authOrDenied;
  const auth = authOrDenied;

  const errors: string[] = [];
  const results = {
    customers_synced: 0,
    subscriptions_synced: 0,
    invoices_synced: 0,
    errors,
  };

  const stripeCustomerIds = new Map<string, string>();
  const resolveSyncedCustomerId = async (stripeCustomerId: string | null | undefined) => {
    if (stripeCustomerId) {
      const cached = stripeCustomerIds.get(stripeCustomerId);
      if (cached !== undefined) {
        return { ok: true as const, customerId: cached };
      }
    }
    const resolved = await resolveStripeCustomerId(env.DB, stripeCustomerId);
    if (resolved.ok && stripeCustomerId) {
      stripeCustomerIds.set(stripeCustomerId, resolved.customerId);
    }
    return resolved;
  };

  try {
    await syncStripeList(
      env.STRIPE_SECRET_KEY,
      'customers',
      [],
      'customer',
      StripeCustomerListSchema,
      errors,
      customer => `Customer ${customer.email}`,
      async customer => {
        if (!customer.email) {
          errors.push(`Customer ${customer.id}: Stripe customer has no email`);
          return false;
        }
        // Explicit select-then-update/insert preserves the existing customer id:
        // INSERT OR REPLACE would delete-and-reinsert the parent row that every
        // ON DELETE CASCADE child (licenses, subscriptions, machines) hangs off.
        const existingRow = await env.DB.prepare(
          'SELECT id FROM customers WHERE stripe_customer_id = ? OR email = ?'
        )
          .bind(customer.id, customer.email)
          .first();
        const existingLookup = await readOptionalExtraRow(
          IdRowSchema,
          'Customer id row has an invalid shape',
          existingRow
        );
        if (existingLookup._tag === 'invalid') {
          errors.push(`Customer ${customer.email}: customer row has an invalid shape`);
          return false;
        }
        const company = customer.metadata?.company ?? null;
        const existing = optionalRowValue(existingLookup);
        if (existing === undefined) {
          const customerId = crypto.randomUUID();
          await env.DB.prepare(
            `INSERT INTO customers (id, stripe_customer_id, email, company, created_at)
             VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`
          )
            .bind(customerId, customer.id, customer.email, company)
            .run();
          stripeCustomerIds.set(customer.id, customerId);
        } else {
          await env.DB.prepare(
            'UPDATE customers SET stripe_customer_id = ?, email = ?, company = COALESCE(?, company) WHERE id = ?'
          )
            .bind(customer.id, customer.email, company, existing.id)
            .run();
          stripeCustomerIds.set(customer.id, existing.id);
        }
        return true;
      },
      () => results.customers_synced++
    );

    await syncStripeList(
      env.STRIPE_SECRET_KEY,
      'subscriptions',
      [['status', 'all']],
      'subscription',
      StripeSubscriptionListSchema,
      errors,
      sub => `Subscription ${sub.id}`,
      async sub => {
        const resolved = await resolveSyncedCustomerId(sub.customer);
        if (!resolved.ok) {
          if (resolved.reason === 'invalid-row') {
            errors.push(`Subscription ${sub.id}: customer row has an invalid shape`);
          }
          return false;
        }
        // List results can already be stale. Use the same fenced current-object
        // read as webhooks so admin recovery cannot overwrite a newer signal.
        await reconcileStripeSubscriptionSignal(
          env.DB,
          sub.id,
          env.STRIPE_SECRET_KEY,
          billingCatalog(env),
          fetch
        );
        return true;
      },
      () => results.subscriptions_synced++
    );

    const twelveMonthsAgo = Math.floor(Date.now() / 1000) - 365 * 24 * 60 * 60;
    await syncStripeList(
      env.STRIPE_SECRET_KEY,
      'invoices',
      [['created[gte]', twelveMonthsAgo.toString()]],
      'invoice',
      StripeInvoiceListSchema,
      errors,
      invoice => `Invoice ${invoice.id}`,
      async invoice => {
        // Mirror the webhook gate: only subscription invoices belong in the
        // revenue-facing invoices table; one-offs are skipped without error.
        if (invoice.status !== 'paid' || invoiceSubscriptionId(invoice) === undefined) {
          return false;
        }

        const resolved = await resolveSyncedCustomerId(invoice.customer);
        if (!resolved.ok) {
          if (resolved.reason === 'invalid-row') {
            errors.push(`Invoice ${invoice.id}: customer row has an invalid shape`);
          }
          return false;
        }
        await buildInvoiceUpsert(env.DB, {
          stripeInvoiceId: invoice.id,
          customerId: resolved.customerId,
          amountCents: invoice.amount_paid ?? null,
          currency: invoice.currency ?? null,
          status: invoice.status ?? null,
          invoiceUrl: invoice.hosted_invoice_url ?? null,
          invoicePdf: invoice.invoice_pdf ?? null,
          periodStart: invoice.period_start ?? null,
          periodEnd: invoice.period_end ?? null,
          createdAtEpoch: invoice.created ?? Math.floor(Date.now() / 1000),
        }).run();
        return true;
      },
      () => results.invoices_synced++
    );
  } catch (error: unknown) {
    results.errors.push(`Sync error: ${decodeThrownMessage(error) || 'unknown error'}`);
  }

  await Effect.runPromise(
    logAudit(env.DB, auth.user.id, 'admin.stripe_sync', 'stripe', null, request, results)
  );

  return jsonResponse(results);
}
