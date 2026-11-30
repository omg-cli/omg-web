import { expect, it, vi } from 'vitest';
import { GET } from './+server';

function routeEvent(fetcher: typeof fetch): Parameters<typeof GET>[0] {
  // SAFETY: The handler reads only the supplied fetch binding.
  return { fetch: fetcher } as Parameters<typeof GET>[0];
}

it('stops reading an oversized release marker without a content length', async () => {
  const pull = vi.fn((controller: ReadableStreamDefaultController<Uint8Array>) =>
    controller.close()
  );
  const cancel = vi.fn();
  const body = new ReadableStream<Uint8Array>(
    {
      start(controller) {
        controller.enqueue(new Uint8Array(1025));
      },
      pull,
      cancel,
    },
    { highWaterMark: 0 }
  );
  const result = await GET(routeEvent(vi.fn(async () => new Response(body))));

  expect(result.status).toBe(503);
  expect(cancel).toHaveBeenCalledOnce();
  expect(pull).not.toHaveBeenCalled();
  expect(body.locked).toBe(false);
});

it('returns a small release marker with the existing version format', async () => {
  const result = await GET(routeEvent(vi.fn(async () => new Response('0.1.230\n'))));
  expect(result.status).toBe(200);
  expect(await result.text()).toBe('v0.1.230');
});
