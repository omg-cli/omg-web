import { expect, it } from 'vitest';
import { BoundedBodyTooLarge, readBoundedBody } from './bounded-body';

it('releases the stream reader after consuming a body', async () => {
  const response = new Response('ok');
  expect(new TextDecoder().decode(await readBoundedBody(response, 2))).toBe('ok');
  expect(response.body?.locked).toBe(false);
});

it('rejects the size overflow without waiting for cancellation and releases the reader', async () => {
  const cleanup = new AbortController();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array(2));
    },
    cancel() {
      return new Promise<void>(resolve => {
        cleanup.signal.addEventListener('abort', () => resolve(), { once: true });
      });
    },
  });
  const read = readBoundedBody(new Response(body), 1);
  try {
    await expect(
      Promise.race([
        read,
        Promise.resolve().then(async () => {
          for (let turn = 0; turn < 4; turn++) await Promise.resolve();
          throw new Error('cleanup blocked the size error');
        }),
      ])
    ).rejects.toBeInstanceOf(BoundedBodyTooLarge);
    expect(body.locked).toBe(false);
  } finally {
    cleanup.abort();
    await read.catch(() => undefined);
  }
});
