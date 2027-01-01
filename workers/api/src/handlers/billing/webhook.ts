import { Effect, Exit } from 'effect';
import { type Env } from '../../api';
import { readBoundedBodyText } from '../../body';
import {
  BillingCustomerRowSchema,
  StripeEventStateRowSchema,
  optionalRowValue,
  readOptionalExtraRow,
} from '../../contracts/d1-extras';
import { decodeThrownMessage } from '../../contracts/http-bodies';
import { decodeStripeWebhookText, type StripeWebhookEvent } from '../../contracts/stripe';
import { reportError, reportInfo, reportWarning } from '../../observability';
import { STRIPE_EVENT_RETENTION_DAYS } from '../../retention';
import { reconcileStripeSubscriptionSignal, type StripeFetch } from '../../stripe-reconciliation';
import {
  billingCatalog,
  buildInvoiceUpsert,
  invoiceSubscriptionId,
  resolveStripeCustomerId,
} from './shared';

const MAX_STRIPE_WEBHOOK_BODY_BYTES = 512 * 1024;
const MAX_STRIPE_EVENT_ATTEMPTS = 20;

async function claimStripeEvent(
  db: D1Database,
  event: StripeWebhookEvent,
  eventData: string
): Promise<{
  outcome: 'claimed' | 'processed' | 'busy' | 'dead' | 'invalid';
  claimToken?: string;
}> {
  await db
    .prepare(
      `INSERT OR IGNORE INTO stripe_events (
        id, stripe_event_id, event_type, event_data, processed, status, attempt_count
      ) VALUES (?, ?, ?, ?, 0, 'received', 0)`
    )
    .bind(crypto.randomUUID(), event.id, event.type, eventData)
    .run();

  const exhausted = await db
    .prepare(
      `UPDATE stripe_events
       SET status = 'dead', claim_token = NULL, processing_started_at = NULL,
           event_data = '',
           last_error = COALESCE(last_error, 'Retry limit reached without a completed processing attempt')
       WHERE stripe_event_id = ? AND processed = 0 AND attempt_count >= ? AND (
         status IN ('received', 'failed') OR
         (status = 'processing' AND processing_started_at < datetime('now', '-5 minutes'))
       )
       RETURNING stripe_event_id`
    )
    .bind(event.id, MAX_STRIPE_EVENT_ATTEMPTS)
    .first();
  if (exhausted !== null) {
    reportError(
      'stripe_webhook.retry_limit_exhausted',
      'Final processing attempt did not complete'
    );
    return { outcome: 'dead' };
  }

  const claimToken = crypto.randomUUID();
  // RETURNING makes the claim decision authoritative without relying on
  // meta.changes, which is not populated by every D1 runtime. The 5-minute
  // lease assumes every handler finishes well inside that window — a handler
  // running longer could be double-executed concurrently after reclaim.
  const claimed = await db
    .prepare(
      `UPDATE stripe_events
       SET status = 'processing', attempt_count = attempt_count + 1,
           processing_started_at = CURRENT_TIMESTAMP, last_error = NULL,
           claim_token = ?
       WHERE stripe_event_id = ? AND attempt_count < ? AND (
         status IN ('received', 'failed') OR
         (status = 'processing' AND processing_started_at < datetime('now', '-5 minutes'))
       )
       RETURNING stripe_event_id`
    )
    .bind(claimToken, event.id, MAX_STRIPE_EVENT_ATTEMPTS)
    .first();
  if (claimed !== null) {
    return { outcome: 'claimed', claimToken };
  }

  const stateRow = await db
    .prepare(`SELECT status, processed FROM stripe_events WHERE stripe_event_id = ?`)
    .bind(event.id)
    .first();
  const stateLookup = await readOptionalExtraRow(
    StripeEventStateRowSchema,
    'Stripe event inbox row has an invalid shape',
    stateRow
  );
  if (stateLookup._tag !== 'present') {
    return { outcome: 'invalid' };
  }
  return {
    outcome:
      stateLookup.value.processed === 1 || stateLookup.value.status === 'processed'
        ? 'processed'
        : stateLookup.value.status === 'dead'
          ? 'dead'
          : 'busy',
  };
}

async function markStripeEventProcessed(
  db: D1Database,
  eventId: string,
  claimToken: string | undefined
): Promise<void> {
  // Drop the raw signed payload once processed: it embeds full customer/
  // invoice objects (PII) and would otherwise grow stripe_events without
  // bound over the account's billing lifetime.
  const tokenClause = claimToken !== undefined ? 'claim_token = ?' : 'claim_token IS NULL';
  const params = claimToken !== undefined ? [eventId, claimToken] : [eventId];
  await db
    .prepare(
      `UPDATE stripe_events SET processed = 1, status = 'processed',
         processed_at = CURRENT_TIMESTAMP, event_data = ''
       WHERE stripe_event_id = ? AND status = 'processing' AND ${tokenClause}`
    )
    .bind(...params)
    .run();
}

async function failedStripeEventResponse(
  db: D1Database,
  eventId: string,
  detail: string,
  claimToken?: string
): Promise<Response> {
  reportError(`Stripe webhook event ${eventId} processing failed`, detail);
  const tokenClause = claimToken !== undefined ? 'claim_token = ?' : 'claim_token IS NULL';
  const params =
    claimToken !== undefined
      ? [
          MAX_STRIPE_EVENT_ATTEMPTS,
          detail.slice(0, 1000),
          MAX_STRIPE_EVENT_ATTEMPTS,
          eventId,
          claimToken,
        ]
      : [MAX_STRIPE_EVENT_ATTEMPTS, detail.slice(0, 1000), MAX_STRIPE_EVENT_ATTEMPTS, eventId];
  await db
    .prepare(
      `UPDATE stripe_events
       SET status = CASE WHEN attempt_count >= ? THEN 'dead' ELSE 'failed' END,
           processed = 0,
           processing_started_at = NULL,
           last_error = ?,
           event_data = CASE WHEN attempt_count >= ? THEN '' ELSE event_data END
       WHERE stripe_event_id = ? AND status = 'processing' AND ${tokenClause}`
    )
    .bind(...params)
    .run();
  return new Response('Stripe event reconciliation failed', { status: 500 });
}

/**
 * Prune processed Stripe webhook inbox rows past the retention window.
 *
 * Raw event bodies were already truncated on completion (see
 * `markStripeEventProcessed`); this removes the rows themselves. Failed rows
 * are kept so persistent delivery failures stay diagnosable — Stripe gives up
 * retrying after 3 days, so their count stays small.
 */
export async function cleanupStripeEvents(db: D1Database): Promise<void> {
  await db
    .prepare(
      `DELETE FROM stripe_events
       WHERE processed = 1 AND processed_at < datetime('now', ?)`
    )
    .bind(`-${STRIPE_EVENT_RETENTION_DAYS} days`)
    .run();
  reportInfo('Cleaned up processed stripe_events rows');
}

/**
 * Verify Stripe webhook signature using HMAC-SHA256
 * This is CRITICAL for security - prevents webhook spoofing
 */
async function verifyStripeSignature(
  payload: string,
  signature: string,
  secret: string
): Promise<boolean> {
  try {
    const encoder = new TextEncoder();

    // Parse the Stripe signature header (format: t=timestamp,v1=signature,...).
    // Multiple v1 values are legitimate during signing-secret rotation; every
    // one must be accepted candidate. https://docs.stripe.com/webhooks
    const parts = new Map<string, string[]>();
    for (const part of signature.split(',')) {
      const eq = part.indexOf('=');
      if (eq <= 0) continue;
      const key = part.slice(0, eq).trim();
      const value = part.slice(eq + 1).trim();
      const values = parts.get(key) ?? [];
      values.push(value);
      parts.set(key, values);
    }

    const timestamp = parts.get('t')?.[0];
    const candidates = parts.get('v1') ?? [];

    if (!timestamp || candidates.length === 0) {
      reportError('Stripe signature missing timestamp or v1 signature');
      return false;
    }

    // Check timestamp to prevent replay attacks (5 minute tolerance).
    // Strict numeric parse: NaN would bypass the age predicate.
    const timestampNum = Number.parseInt(timestamp, 10);
    if (!Number.isInteger(timestampNum) || /[^0-9]/.test(timestamp)) {
      reportError('Stripe webhook timestamp malformed');
      return false;
    }
    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestampNum) > 300) {
      reportError('Stripe webhook timestamp too old or in future');
      return false;
    }

    // Compute expected signature: HMAC-SHA256(timestamp.payload)
    const signedPayload = `${timestamp}.${payload}`;
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );

    const signatureBytes = await crypto.subtle.sign('HMAC', key, encoder.encode(signedPayload));

    // Convert to hex string
    const computedSig = Array.from(new Uint8Array(signatureBytes))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');

    // Timing-safe comparison against EACH candidate v1 signature; any match
    // validates the delivery (covers secret rotation windows).
    for (const expectedSig of candidates) {
      if (computedSig.length !== expectedSig.length) continue;
      let result = 0;
      for (let i = 0; i < computedSig.length; i++) {
        result |= computedSig.charCodeAt(i) ^ expectedSig.charCodeAt(i);
      }
      if (result === 0) return true;
    }
    return false;
  } catch (error: unknown) {
    reportError('Stripe signature verification error', error);
    return false;
  }
}

export async function handleStripeWebhook(
  request: Request,
  env: Env,
  stripeFetch: StripeFetch = fetch
): Promise<Response> {
  const signature = request.headers.get('stripe-signature');
  if (!signature || !env.STRIPE_WEBHOOK_SECRET) {
    reportWarning('Stripe webhook rejected: missing signature or secret');
    return new Response('Missing signature or secret', { status: 400 });
  }

  const bodyExit = await Effect.runPromiseExit(
    readBoundedBodyText(request, MAX_STRIPE_WEBHOOK_BODY_BYTES)
  );
  if (Exit.isFailure(bodyExit)) {
    reportWarning('Stripe webhook rejected: body exceeds the accepted boundary');
    return new Response('Payload too large', { status: 413 });
  }
  const body = bodyExit.value;

  // Verify Stripe signature
  const isValid = await verifyStripeSignature(body, signature, env.STRIPE_WEBHOOK_SECRET);
  if (!isValid) {
    reportWarning('Stripe webhook rejected: signature verification failed');
    return new Response('Invalid signature', { status: 401 });
  }

  const decodedEvent = await Effect.runPromiseExit(decodeStripeWebhookText(body));
  if (Exit.isFailure(decodedEvent)) {
    return new Response('Invalid JSON', { status: 400 });
  }
  const event = decodedEvent.value;
  if (env.DEPLOYMENT_STAGE === 'staging' && event.livemode !== false) {
    reportWarning('stripe_webhook.non_test_event_rejected');
    return new Response('Staging requires a test-mode event', { status: 400 });
  }
  const claim = await claimStripeEvent(env.DB, event, body);
  const claimToken = claim.claimToken;
  if (claim.outcome === 'processed') {
    return new Response('OK');
  }
  if (claim.outcome === 'dead') {
    // Acknowledge terminal poison events so Stripe stops redelivering them.
    // The final failed attempt was already reported and its bounded error is
    // retained in the inbox while the raw PII-bearing payload is cleared.
    return new Response('Event permanently failed');
  }
  if (claim.outcome === 'busy') {
    return new Response('Event processing in progress', {
      status: 409,
      headers: { 'Retry-After': '5' },
    });
  }
  if (claim.outcome === 'invalid') {
    return new Response('Failed to load webhook inbox', { status: 500 });
  }

  try {
    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const subscriptionId = event.data.object.id;
        if (subscriptionId === undefined || subscriptionId.length === 0) {
          return failedStripeEventResponse(
            env.DB,
            event.id,
            'Subscription event has no object id',
            claimToken
          );
        }

        await reconcileStripeSubscriptionSignal(
          env.DB,
          subscriptionId,
          env.STRIPE_SECRET_KEY,
          billingCatalog(env),
          stripeFetch
        );
        break;
      }

      case 'invoice.paid':
      case 'invoice.payment_failed': {
        const invoice = event.data.object;
        if (invoice.id === undefined || invoice.id.length === 0) {
          return failedStripeEventResponse(
            env.DB,
            event.id,
            'Invoice event has no object id',
            claimToken
          );
        }
        // One-off (non-subscription) invoices are deliberately ignored, not
        // retried: the invoices table feeds subscription revenue views, and
        // payment failures on one-offs say nothing about license health.
        if (invoiceSubscriptionId(invoice) === undefined) {
          reportInfo(`Ignoring non-subscription Stripe invoice ${invoice.id} (${event.type})`);
          break;
        }
        const resolved = await resolveStripeCustomerId(env.DB, invoice.customer);
        if (!resolved.ok) {
          if (resolved.reason === 'invalid-row') {
            return failedStripeEventResponse(
              env.DB,
              event.id,
              'Customer row has an invalid shape',
              claimToken
            );
          }
          // Unlinked customers must retry instead of being marked processed:
          // Stripe does not guarantee delivery order, so the linking event
          // (customer.created / first reconciliation) may arrive after this
          // invoice. Consuming it here would drop the revenue record forever.
          return failedStripeEventResponse(
            env.DB,
            event.id,
            'Stripe customer is not linked to a local customer yet',
            claimToken
          );
        }

        if (event.type === 'invoice.paid') {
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
        } else {
          // Preserve the historical payment signal without mutating current
          // subscription state.
          await env.DB.prepare(
            `INSERT INTO audit_log (id, customer_id, action, metadata, created_at)
             VALUES (?, ?, 'billing.payment_failed', ?, datetime('now'))`
          )
            .bind(
              crypto.randomUUID(),
              resolved.customerId,
              JSON.stringify({ invoice_id: invoice.id, amount: invoice.amount_due })
            )
            .run();
        }
        break;
      }

      case 'customer.created': {
        const stripeCustomer = event.data.object;

        // Customers without an email (possible at fixture/checkout start) cannot
        // be keyed; the row is created by later events that carry one.
        if (!stripeCustomer.email) {
          break;
        }

        // Check if customer already exists
        const existingRow = await env.DB.prepare(
          'SELECT id, stripe_customer_id FROM customers WHERE stripe_customer_id = ? OR email = ?'
        )
          .bind(stripeCustomer.id, stripeCustomer.email)
          .first();
        const existingLookup = await readOptionalExtraRow(
          BillingCustomerRowSchema,
          'Billing customer link row has an invalid shape',
          existingRow
        );
        if (existingLookup._tag === 'invalid') {
          return failedStripeEventResponse(
            env.DB,
            event.id,
            'Customer row has an invalid shape',
            claimToken
          );
        }
        // Never auto-link an existing bare-email match; invoice.paid proves payment.
        if (optionalRowValue(existingLookup) !== undefined) break;

        await env.DB.prepare(
          `INSERT INTO customers (id, stripe_customer_id, email, company, created_at)
           VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`
        )
          .bind(
            crypto.randomUUID(),
            stripeCustomer.id,
            stripeCustomer.email,
            stripeCustomer.metadata?.company || null
          )
          .run();
        break;
      }
      default:
        // Unknown-but-real Stripe event types are durable no-ops so Stripe does
        // not retry them indefinitely; surface them so flows like refunds or
        // paused subscriptions get implemented instead of vanishing silently.
        reportWarning(`Unhandled Stripe webhook event type: ${event.type}`);
        break;
    }
  } catch (error: unknown) {
    // Any thrown store error must release the inbox claim via the failed path;
    // escaping would wedge the event in status='processing' until lease expiry
    // and turn every Stripe retry into a 409 storm.
    return failedStripeEventResponse(
      env.DB,
      event.id,
      decodeThrownMessage(error) || 'Unknown webhook processing failure',
      claimToken
    );
  }

  await markStripeEventProcessed(env.DB, event.id, claimToken);
  return new Response('OK');
}
