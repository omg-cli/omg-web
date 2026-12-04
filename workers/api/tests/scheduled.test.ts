import '../src/cloudflare-test.d.ts';
import { createExecutionContext, env, waitOnExecutionContext } from 'cloudflare:test';
import { describe, expect, it, vi } from 'vitest';
import worker from '../src/worker';
import { reportError } from '../src/observability';
import { checkStripeInboxHealth } from '../src/stripe-inbox-health';

async function invokeScheduled(cron: string): Promise<void> {
  const context = createExecutionContext();
  try {
    await worker.scheduled({ cron, scheduledTime: Date.now(), noRetry: vi.fn() }, env, context);
  } finally {
    await waitOnExecutionContext(context);
  }
}

async function seedExpiredStripeEvent(id: string): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO stripe_events
     (id, stripe_event_id, event_type, processed, processed_at, status)
     VALUES (?, ?, 'customer.updated', 1, datetime('now', '-100 days'), 'processed')`
  )
    .bind(id, id)
    .run();
}

describe('scheduled invocation outcome', () => {
  it('records the task outcome and emits bounded structured errors', async () => {
    const log = vi.spyOn(console, 'log');
    try {
      reportError('scheduled.test_error', 'x'.repeat(1001));
      expect(log.mock.calls.flat()).toContainEqual(
        expect.stringContaining(
          JSON.stringify({ event: 'scheduled.test_error', error: 'x'.repeat(1000) })
        )
      );
      await invokeScheduled('*/5 * * * *');
      expect(log.mock.calls.flat()).toContainEqual(
        expect.stringContaining('"event":"stripe_inbox.health_completed"')
      );
      const task = await env.DB.prepare(
        "SELECT attempt_token,last_attempt_succeeded FROM scheduled_task_health WHERE task='stripe_inbox.health'"
      ).first();
      expect(task).toMatchObject({
        attempt_token: expect.stringMatching(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/u),
        last_attempt_succeeded: 1,
      });
    } finally {
      log.mockRestore();
    }
  });

  it('keeps a task from running if its pending receipt is rejected', async () => {
    const id = crypto.randomUUID();
    await seedExpiredStripeEvent(id);
    const event = env.DB.prepare('SELECT id FROM stripe_events WHERE id = ?').bind(id);
    try {
      await env.DB.exec(
        "CREATE TRIGGER reject_cleanup_start BEFORE INSERT ON scheduled_task_health WHEN NEW.task = 'stripe_events.cleanup' BEGIN SELECT RAISE(FAIL, 'Start unavailable'); END"
      );
      try {
        await expect(invokeScheduled('0 2 * * *')).rejects.toThrow('scheduled OMG task(s) failed');
        expect(await event.first('id')).toBe(id);
      } finally {
        await env.DB.exec('DROP TRIGGER reject_cleanup_start');
      }
      await invokeScheduled('0 2 * * *');
      expect(await event.first('id')).toBeNull();
    } finally {
      await env.DB.prepare('DELETE FROM stripe_events WHERE id = ?').bind(id).run();
    }
  });

  it.each([
    ['dead', '-1 minute', null, true],
    ['failed', '-16 minutes', null, true],
    ['received', '-16 minutes', null, true],
    ['processing', '-1 hour', '-16 minutes', true],
    ['processing', '-16 minutes', null, true],
    ['received', null, null, true],
    ['failed', '-14 minutes', null, false],
    ['received', '-14 minutes', null, false],
    ['processing', '-1 hour', '-1 minute', false],
  ] as const)(
    'checks %s backlog with creation %s and lease %s without modifying the inbox',
    async (status, createdAge, leaseAge, shouldFail) => {
      const id = crypto.randomUUID();
      await env.DB.prepare(
        `INSERT INTO stripe_events
         (id, stripe_event_id, event_type, status, created_at, processing_started_at,
          claim_token, event_data, last_error)
         VALUES (?, ?, 'customer.updated', ?, datetime('now', ?), datetime('now', ?),
                 'retained-claim', 'retained-payload', 'retained-error')`
      )
        .bind(id, id, status, createdAge, leaseAge)
        .run();
      const select = () =>
        env.DB.prepare('SELECT * FROM stripe_events WHERE id = ?').bind(id).first();
      const before = await select();
      try {
        if (shouldFail) {
          await expect(invokeScheduled('*/5 * * * *')).rejects.toMatchObject({
            errors: [
              expect.objectContaining({
                message: 'Unresolved Stripe webhook backlog requires review',
              }),
            ],
          });
        } else {
          await expect(invokeScheduled('*/5 * * * *')).resolves.toBeUndefined();
        }
        expect(await select()).toEqual(before);
      } finally {
        await env.DB.prepare('DELETE FROM stripe_events WHERE id = ?').bind(id).run();
      }
    }
  );

  it.each([
    ['received', '-16 minutes', null, false],
    ['failed', '-16 minutes', null, false],
    ['processing', '-16 minutes', null, false],
    ['processing', '-16 minutes', '-1 minute', true],
    ['processing', '-1 minute', '-16 minutes', false],
    ['processing', '-1 minute', 'invalid', false],
    ['dead', '-1 minute', null, false],
  ] as const)(
    'reads %s backlog age (%s, %s) without changing the event',
    async (status, age, lease, healthy) => {
      const id = crypto.randomUUID();
      await env.DB.prepare(
        `INSERT INTO stripe_events (id,stripe_event_id,event_type,status,created_at,processing_started_at)
       VALUES (?,?,'customer.updated',?,datetime('now',?),CASE WHEN ? = 'invalid' THEN 'invalid' ELSE datetime('now',?) END)`
      )
        .bind(id, id, status, age, lease, lease)
        .run();
      try {
        const row = env.DB.prepare('SELECT * FROM stripe_events WHERE id = ?').bind(id);
        const before = await row.first();
        const health = checkStripeInboxHealth(env.DB);
        if (healthy) {
          await expect(health).resolves.toBeUndefined();
        } else {
          await expect(health).rejects.toMatchObject({
            message: 'Unresolved Stripe webhook backlog requires review',
          });
        }
        expect(await row.first()).toEqual(before);
      } finally {
        await env.DB.prepare('DELETE FROM stripe_events WHERE id = ?').bind(id).run();
      }
    }
  );

  it('keeps daily retention out of the five-minute aggregation job', async () => {
    const id = crypto.randomUUID();
    await seedExpiredStripeEvent(id);
    try {
      await expect(invokeScheduled('*/5 * * * *')).resolves.toBeUndefined();
      expect(
        await env.DB.prepare('SELECT id FROM stripe_events WHERE id = ?').bind(id).first('id')
      ).toBe(id);
      await expect(invokeScheduled('0 2 * * *')).resolves.toBeUndefined();
      expect(
        await env.DB.prepare('SELECT id FROM stripe_events WHERE id = ?').bind(id).first('id')
      ).toBeNull();
    } finally {
      await env.DB.prepare('DELETE FROM stripe_events WHERE id = ?').bind(id).run();
    }
  });

  it('keeps retention running when an unresolved dead event fails the health check', async () => {
    const expiredId = crypto.randomUUID();
    const deadId = crypto.randomUUID();
    await seedExpiredStripeEvent(expiredId);
    await env.DB.prepare(
      `INSERT INTO stripe_events (id, stripe_event_id, event_type, status)
       VALUES (?, ?, 'customer.updated', 'dead')`
    )
      .bind(deadId, deadId)
      .run();
    const log = vi.spyOn(console, 'log');
    try {
      await expect(invokeScheduled('0 2 * * *')).rejects.toThrow('scheduled OMG task(s) failed');
      expect(
        await env.DB.prepare('SELECT id FROM stripe_events WHERE id = ?')
          .bind(expiredId)
          .first('id')
      ).toBeNull();
      expect(
        await env.DB.prepare('SELECT id FROM stripe_events WHERE id = ?').bind(deadId).first('id')
      ).toBe(deadId);
      expect(log.mock.calls.flat()).toContainEqual(
        expect.stringContaining('"event":"stripe_inbox.health_failed"')
      );
    } finally {
      log.mockRestore();
      await env.DB.prepare('DELETE FROM stripe_events WHERE id IN (?, ?)')
        .bind(expiredId, deadId)
        .run();
    }
  });

  it.each(['docs_analytics_pageviews_daily', 'audit_log'])(
    'rejects a failure in %s while still completing independent Stripe retention',
    async table => {
      const id = crypto.randomUUID();
      await seedExpiredStripeEvent(id);
      await env.DB.exec(`ALTER TABLE ${table} RENAME TO scheduled_fault_table`);
      try {
        await expect(invokeScheduled('0 2 * * *')).rejects.toThrow('scheduled OMG task(s) failed');
        expect(
          await env.DB.prepare('SELECT id FROM stripe_events WHERE id = ?').bind(id).first('id')
        ).toBeNull();
      } finally {
        await env.DB.exec(`ALTER TABLE scheduled_fault_table RENAME TO ${table}`);
        await env.DB.prepare('DELETE FROM stripe_events WHERE id = ?').bind(id).run();
      }
    }
  );
});
