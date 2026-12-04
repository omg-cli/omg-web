import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isSecurityUpdate } from '../security-updates';

const sha = 'a'.repeat(40);
const commit = {
  sha,
  commit: {
    message: 'fix(security): contain installer inputs\n\nReject unexpected sources.',
    committer: { date: '2026-09-13T12:00:00Z' },
  },
};

describe('public security feed', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('includes security titles and excludes ordinary feature work', () => {
    expect(isSecurityUpdate('fix(security): validate sources')).toBe(true);
    expect(isSecurityUpdate('security: harden tool installs')).toBe(true);
    expect(isSecurityUpdate('feat: add another theme')).toBe(false);
  });

  it.each(['hardening', 'privilege', 'checksum', 'provenance', 'attestation'])(
    'recognizes %s in a change and excludes its merge title',
    term => {
      const title = `build: improve ${term} handling`;
      expect(isSecurityUpdate(title)).toBe(true);
      expect(isSecurityUpdate(`Merge branch containing ${term} changes`)).toBe(false);
    }
  );

  it('keeps repositories distinct, preserves main status and caches refreshes', async () => {
    const { securityFeed } = await import('./security-updates.server');
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => Response.json([commit]));
    const feed = await securityFeed(fetcher);
    expect(feed.stale).toBe(false);
    const entries = feed.updates.filter(update => update.sha === sha);
    expect(entries).toHaveLength(2);
    expect(entries.every(update => update.branch === 'main')).toBe(true);
    expect(entries[0]?.detail).toBe('Reject unexpected sources.');
    await securityFeed(fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);
    const requests = fetcher.mock.calls.map(([url, init]) => new Request(url, init));
    expect(requests.map(request => request.url).toSorted()).toEqual([
      'https://api.github.com/repos/omg-cli/omg-web/commits?sha=main&per_page=100',
      'https://api.github.com/repos/omg-cli/omg/commits?sha=main&per_page=100',
    ]);
    for (const request of requests) {
      expect(request.headers.has('Authorization')).toBe(false);
      expect(request.headers.has('Cookie')).toBe(false);
    }
  });

  it('bounds the combined result to the newest 150 repository commits', async () => {
    const { securityFeed } = await import('./security-updates.server');
    const commits = Array.from({ length: 100 }, (_, index) => ({
      sha: index.toString(16).padStart(40, '0'),
      commit: {
        message: 'security: reviewed change',
        committer: { date: new Date(Date.UTC(2030, 0, 1, 0, index)).toISOString() },
      },
    }));
    const feed = await securityFeed(async () => Response.json(commits));
    expect(feed.updates).toHaveLength(150);
    expect(feed.updates[0]?.date).toBe(commits.at(-1)?.commit.committer.date);
    expect(feed.updates.at(-1)?.date).toBe(commits[25]?.commit.committer.date);
  });

  it('passes an eight-second abort deadline to each upstream request', async () => {
    const { securityFeed } = await import('./security-updates.server');
    const deadline = vi.spyOn(AbortSignal, 'timeout');
    try {
      const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => Response.json([]));
      await securityFeed(fetcher);
      expect(deadline.mock.calls).toEqual([[8000], [8000]]);
      for (const [index, [, options]] of fetcher.mock.calls.entries()) {
        expect(options?.signal).toBe(deadline.mock.results[index]?.value);
      }
    } finally {
      deadline.mockRestore();
    }
  });

  it('requires browser and shared-cache revalidation on a stale public feed response', async () => {
    const { GET } = await import('../../routes/security/feed.json/+server');

    const event = {
      fetch: async () => new Response(null, { status: 503 }),
      platform: undefined,
      url: new URL('https://example.test/security/feed.json'),
    };
    const response = await GET(event);
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=0, must-revalidate');
    expect(await response.json()).toMatchObject({ stale: true });
  });

  it('awaits one in-process refresh across concurrent callers without edge bindings', async () => {
    const { securityFeed } = await import('./security-updates.server');
    const release = Promise.withResolvers<void>();
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => {
      await release.promise;
      return Response.json([commit]);
    });
    const requests = Array.from({ length: 10 }, () => securityFeed(fetcher));
    expect(fetcher).toHaveBeenCalledTimes(2);
    release.resolve();
    const responses = await Promise.all(requests);
    expect(responses.every(feed => feed === responses[0] && !feed.stale)).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('keeps saved entries when GitHub is rate limited', async () => {
    const { securityFeed } = await import('./security-updates.server');
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => new Response(null, { status: 403 }));
    const feed = await securityFeed(fetcher);
    expect(feed.stale).toBe(true);
    expect(feed.updates.length).toBeGreaterThan(0);
    expect(feed.updates.every(update => update.branch === 'main')).toBe(true);
  });

  it('retries a stale in-process feed after the same interval as the edge cache', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-10T04:00:00Z'));
    try {
      const { securityFeed } = await import('./security-updates.server');
      const fetcher = vi
        .fn<typeof fetch>()
        .mockImplementation(async () => new Response(null, { status: 503 }));
      expect((await securityFeed(fetcher)).stale).toBe(true);

      fetcher.mockImplementation(async () => Response.json([commit]));
      vi.setSystemTime(Date.now() + 59_999);
      expect((await securityFeed(fetcher)).stale).toBe(true);
      expect(fetcher).toHaveBeenCalledTimes(2);

      vi.setSystemTime(Date.now() + 1);
      const recovered = await securityFeed(fetcher);
      expect(recovered.stale).toBe(false);
      expect(recovered.updates.some(update => update.sha === sha)).toBe(true);
      expect(fetcher).toHaveBeenCalledTimes(4);
    } finally {
      vi.useRealTimers();
    }
  });

  it('rejects malformed API dates without breaking the public page', async () => {
    const { securityFeed } = await import('./security-updates.server');
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(async () =>
        Response.json([{ ...commit, commit: { ...commit.commit, committer: { date: 'invalid' } } }])
      );
    const feed = await securityFeed(fetcher);
    expect(feed.stale).toBe(true);
    expect(feed.updates.some(update => update.sha === sha)).toBe(false);
  });
});
