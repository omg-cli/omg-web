import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Schema } from 'effect';
import { advisoryJson, readLimitedText, UpstreamError } from '../src/sources.ts';

function pendingCleanup(cleanup: AbortSignal) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array([1, 2]));
    },
    cancel() {
      return new Promise<void>(resolve => {
        cleanup.addEventListener('abort', () => resolve(), { once: true });
      });
    },
  });
}

test('reports an oversized source body without waiting for cleanup', { timeout: 500 }, async () => {
  const cleanup = new AbortController();

  try {
    await assert.rejects(
      readLimitedText(new Response(pendingCleanup(cleanup.signal)), 1),
      /exceeds size limit/u
    );
  } finally {
    cleanup.abort();
  }
});

test(
  'preserves the advisory upstream status while cleanup is pending',
  { timeout: 500 },
  async t => {
    const cleanup = new AbortController();
    t.mock.method(
      globalThis,
      'fetch',
      async () => new Response(pendingCleanup(cleanup.signal), { status: 503 })
    );

    try {
      await assert.rejects(
        advisoryJson('/fixture', Schema.String),
        (error: Error) => error instanceof UpstreamError && error.status === 503
      );
    } finally {
      cleanup.abort();
    }
  }
);
