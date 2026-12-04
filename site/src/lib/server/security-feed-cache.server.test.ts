import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SECURITY_SNAPSHOT } from '../security-snapshot';

function runtime(origin = 'https://getomg.xyz') {
  const entries = new Map<string, Response>();
  const tasks: Promise<unknown>[] = [];
  const cache = {
    match: vi.fn(async (key: RequestInfo | URL) => entries.get(String(key))?.clone()),
    put: vi.fn(async (key: RequestInfo | URL, response: Response) => {
      entries.set(String(key), response.clone());
    }),
  };
  return {
    origin,
    cache,
    ctx: { waitUntil: (task: Promise<unknown>) => tasks.push(task) },
    tasks,
    entries,
  };
}

describe('security feed edge cache', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-10T04:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it.each(['cold', 'expired'] as const)(
    'coalesces ten concurrent %s cache requests into one upstream refresh',
    async condition => {
      const { securityFeed } = await import('./security-updates.server');
      const state = runtime();
      const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => Response.json([]));
      if (condition === 'expired') {
        await securityFeed(fetcher, state);
        await Promise.all(state.tasks);
        vi.setSystemTime(Date.now() + 300_001);
        fetcher.mockClear();
      }

      const upstream = Promise.withResolvers<Response>();
      fetcher.mockImplementation(async () => (await upstream.promise).clone());
      const responses = await Promise.all(
        Array.from({ length: 10 }, () => securityFeed(fetcher, state))
      );
      upstream.resolve(Response.json([]));
      await Promise.all(state.tasks);

      expect(responses.every(feed => feed.stale)).toBe(true);
      expect(fetcher).toHaveBeenCalledTimes(2);
      expect((await securityFeed(fetcher, state)).stale).toBe(false);
      expect(fetcher).toHaveBeenCalledTimes(2);
    }
  );

  it('starts another coalesced refresh after a cache write rejects', async () => {
    const { securityFeed } = await import('./security-updates.server');
    const state = runtime();
    state.cache.put.mockRejectedValueOnce(new Error('cache write unavailable'));
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => Response.json([]));
    await securityFeed(fetcher, state);
    await Promise.all(state.tasks);

    const upstream = Promise.withResolvers<Response>();
    fetcher.mockImplementation(async () => (await upstream.promise).clone());
    await Promise.all(Array.from({ length: 10 }, () => securityFeed(fetcher, state)));
    upstream.resolve(Response.json([]));
    await Promise.all(state.tasks);

    expect(fetcher).toHaveBeenCalledTimes(4);
    expect((await securityFeed(fetcher, state)).stale).toBe(false);
  });

  it('coalesces by origin while allowing different origins to refresh concurrently', async () => {
    const { securityFeed } = await import('./security-updates.server');
    const state = runtime();
    const upstream = Promise.withResolvers<Response>();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => (await upstream.promise).clone());
    await Promise.all([
      securityFeed(fetcher, state),
      securityFeed(fetcher, { ...state, origin: 'https://getomg.xyz/security/?ignored=true' }),
      securityFeed(fetcher, { ...state, origin: 'https://staging.getomg.xyz' }),
    ]);
    upstream.resolve(Response.json([]));
    await Promise.all(state.tasks);

    expect(fetcher).toHaveBeenCalledTimes(4);
    expect([...state.entries.keys()]).toEqual([
      'https://getomg.xyz/__omg-cache/security-feed/v1',
      'https://staging.getomg.xyz/__omg-cache/security-feed/v1',
    ]);
  });

  it('returns the stale snapshot while upstream requests are still pending, then shares the refresh across module reloads', async () => {
    const { securityFeed } = await import('./security-updates.server');
    const state = runtime();
    const upstream = Promise.withResolvers<Response>();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => (await upstream.promise).clone());
    const result = await Promise.race([
      securityFeed(fetcher, state),
      new Promise<'blocked'>(resolve => setTimeout(() => resolve('blocked'), 100)),
    ]);
    upstream.resolve(Response.json([]));
    await Promise.all(state.tasks);
    expect(result).not.toBe('blocked');
    expect(result).toEqual({ ...SECURITY_SNAPSHOT, stale: true });
    expect(fetcher).toHaveBeenCalledTimes(2);
    vi.resetModules();
    const reloaded = await import('./security-updates.server');
    const fresh = await reloaded.securityFeed(fetcher, state);
    expect(fresh.stale).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('returns expired entries immediately and retains history and sync time during an outage', async () => {
    const { securityFeed } = await import('./security-updates.server');
    const state = runtime();
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => Response.json([]));
    await securityFeed(fetcher, state);
    await Promise.all(state.tasks);
    const fresh = await securityFeed(fetcher, state);
    const stored = [...state.entries.values()];
    expect(stored).toHaveLength(1);
    expect(stored[0]?.headers.get('Cache-Control')).toBe('public, max-age=86400');
    vi.setSystemTime(Date.now() + 299_999);
    expect(await securityFeed(fetcher, state)).toEqual(fresh);
    vi.setSystemTime(Date.now() + 2);
    const upstream = Promise.withResolvers<Response>();
    fetcher.mockImplementation(async () => (await upstream.promise).clone());
    const stale = await securityFeed(fetcher, state);
    expect(stale).toEqual({ ...fresh, stale: true });
    upstream.resolve(new Response(null, { status: 403 }));
    await Promise.all(state.tasks);
    expect(await securityFeed(fetcher, state)).toEqual(stale);
    expect(fetcher).toHaveBeenCalledTimes(4);
    vi.setSystemTime(Date.now() + 60_001);
    await securityFeed(fetcher, state);
    await Promise.all(state.tasks);
    expect(fetcher).toHaveBeenCalledTimes(6);
  });

  it('opens the versioned public feed cache and uses an origin-specific key', async () => {
    const { securityFeed, securityFeedRuntime } = await import('./security-updates.server');
    const state = runtime();
    const open = vi.fn(async () => state.cache);
    const binding = securityFeedRuntime(state.origin, { open }, state.ctx);
    await securityFeed(async () => Response.json([]), binding);
    await Promise.all(state.tasks);
    expect(open.mock.calls).toEqual([['omg-security-feed-v1']]);
    expect([...state.entries.keys()]).toEqual([`${state.origin}/__omg-cache/security-feed/v1`]);
  });

  it('isolates origins and never adds caller cookies or query parameters to the key', async () => {
    const { securityFeed } = await import('./security-updates.server');
    const state = runtime('https://getomg.xyz/security/feed.json?token=ignored');
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => Response.json([]));
    await securityFeed(fetcher, state);
    await Promise.all(state.tasks);
    await securityFeed(fetcher, { ...state, origin: 'https://staging.getomg.xyz' });
    await Promise.all(state.tasks);
    expect(fetcher).toHaveBeenCalledTimes(4);
    expect([...state.entries.keys()]).toEqual([
      'https://getomg.xyz/__omg-cache/security-feed/v1',
      'https://staging.getomg.xyz/__omg-cache/security-feed/v1',
    ]);
  });

  it('serves the fallback and completes background work when cache reads or writes fail', async () => {
    const { securityFeed } = await import('./security-updates.server');
    const state = runtime();
    const log = vi.spyOn(console, 'log');
    try {
      state.cache.match.mockRejectedValue(new Error('private-fixture-detail'));
      state.cache.put.mockRejectedValue(new Error('private-fixture-detail'));
      const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => Response.json([]));
      expect(await securityFeed(fetcher, state)).toEqual({ ...SECURITY_SNAPSHOT, stale: true });
      await expect(Promise.all(state.tasks)).resolves.toBeDefined();
      const output = JSON.stringify(log.mock.calls);
      expect(output).toContain('security_feed.cache_read_failed');
      expect(output).toContain('security_feed.cache_refresh_failed');
      expect(output).not.toContain('private-fixture-detail');
    } finally {
      log.mockRestore();
    }
  });

  it('rejects malformed cached feed data and replaces it with a validated refresh', async () => {
    const { securityFeed } = await import('./security-updates.server');
    const state = runtime();
    state.entries.set(
      'https://getomg.xyz/__omg-cache/security-feed/v1',
      Response.json({ feed: {} })
    );
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => Response.json([]));
    expect(await securityFeed(fetcher, state)).toEqual({ ...SECURITY_SNAPSHOT, stale: true });
    await Promise.all(state.tasks);
    expect((await securityFeed(fetcher, state)).stale).toBe(false);
  });
});
