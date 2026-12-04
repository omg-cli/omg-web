import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createTestHarness } from 'wrangler';

for (const stage of ['prod', 'staging']) {
  test(`serves built assets and adapter cache hits with ${stage} policy`, async () => {
    const server = createTestHarness({
      root: fileURLToPath(new URL('../../', import.meta.url)),
      workers: [
        {
          config: {
            name: 'website-fixture',
            main: 'tools/website/fixture.mjs',
            compatibility_date: '2026-03-17',
            compatibility_flags: ['nodejs_compat'],
            vars: { DEPLOYMENT_STAGE: stage },
            assets: {
              directory: 'site/.svelte-kit/cloudflare',
              binding: 'ASSETS',
              run_worker_first: true,
            },
          },
        },
      ],
    });
    try {
      await server.listen();
      const path = 'https://example.test/docs/installation/';
      for (const cached of [false, true]) {
        if (cached) assert.equal((await server.fetch(new URL('/seed', path))).status, 204);
        for (const method of ['GET', 'HEAD']) {
          const response = await server.fetch(path, { method });
          assert.equal(response.status, 200);
          assert.equal(
            response.headers.get('X-Robots-Tag'),
            stage === 'prod' ? null : 'noindex, nofollow'
          );
          if (cached)
            assert.equal(response.headers.get('Content-Security-Policy'), "default-src 'none'");
          const body = await response.text();
          if (method === 'HEAD') assert.equal(body, '');
          else if (cached) assert.equal(body, 'cached documentation');
          else assert.match(body, /<h1[ >]/u);
        }
      }
    } finally {
      await server.close();
    }
  });
}
