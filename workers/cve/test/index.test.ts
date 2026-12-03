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

test('redirects legacy cve.getomg.dev requests to security.getomg.dev with 301', async () => {
  const environment = {
    ASSETS: { fetch: async () => new Response(null) },
    ADVISORY_STREAM: {
      getByName: () => ({ fetch: async () => new Response(null) }),
    },
  };
  const context = { waitUntil() {} };

  const redirected = await worker.fetch(
    new Request('https://cve.getomg.dev/cves/CVE-2026-12345?from=bookmark'),
    environment,
    context
  );
  assert.equal(redirected.status, 301);
  assert.equal(
    redirected.headers.get('Location'),
    'https://security.getomg.dev/cves/CVE-2026-12345?from=bookmark'
  );

  const robots = await worker.fetch(
    new Request('https://security.getomg.dev/robots.txt'),
    environment,
    context
  );
  assert.equal(robots.status, 200);
  const robotsBody = await robots.text();
  assert.ok(robotsBody.includes('Disallow: /api/'));
  assert.ok(robotsBody.includes('Sitemap: https://security.getomg.dev/sitemap.xml'));

  const sitemap = await worker.fetch(
    new Request('https://security.getomg.dev/sitemap.xml'),
    environment,
    context
  );
  assert.equal(sitemap.status, 200);
  assert.equal(sitemap.headers.get('Content-Type'), 'application/xml; charset=utf-8');
  const sitemapBody = await sitemap.text();
  assert.ok(sitemapBody.includes('<loc>https://security.getomg.dev/</loc>'));
  assert.ok(sitemapBody.includes('<loc>https://security.getomg.dev/packages</loc>'));

  const liveError = await worker.fetch(
    new Request('https://security.getomg.dev/live/sections'),
    environment,
    context
  );
  assert.equal(liveError.headers.get('Cache-Control'), 'no-store');
});
