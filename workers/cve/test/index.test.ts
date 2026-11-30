import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../src/index.ts';

test(
  'dashboard and asset HEAD return before discarded bodies finish cleaning up',
  { timeout: 500 },
  async () => {
    const cleanup = new AbortController();
    const pendingBody = () =>
      new ReadableStream<Uint8Array>({
        cancel() {
          return new Promise<void>(resolve => {
            cleanup.signal.addEventListener('abort', () => resolve(), { once: true });
          });
        },
      });
    const environment = {
      ASSETS: { fetch: async () => new Response(pendingBody()) },
      ADVISORY_STREAM: {
        getByName: () => ({ fetch: async () => new Response(pendingBody(), { status: 503 }) }),
      },
    };
    const context = { waitUntil() {} };

    try {
      const [index, asset] = await Promise.all([
        worker.fetch(new Request('https://cve.example/'), environment, context),
        worker.fetch(
          new Request('https://cve.example/dashboard.css', { method: 'HEAD' }),
          environment,
          context
        ),
      ]);
      assert.equal(index.status, 503);
      assert.equal(asset.status, 200);
      assert.equal(asset.body, null);
    } finally {
      cleanup.abort();
    }
  }
);

test('intake publication reports the queue error even when body cleanup fails', async () => {
  const body = new ReadableStream<Uint8Array>({
    cancel() {
      throw new Error('queue body cleanup failed');
    },
  });
  const environment = {
    ASSETS: { fetch: async () => new Response(null) },
    ADVISORY_STREAM: {
      getByName: () => ({ fetch: async () => new Response(body, { status: 503 }) }),
    },
  };

  await assert.rejects(
    worker.tail(
      [{ scriptName: 'omg-advisories', outcome: 'ok', event: { cron: '* * * * *' } }],
      environment
    ),
    /Could not queue advisory dashboard update/u
  );
});
