import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTestHarness, unstable_readConfig as readConfig } from 'wrangler';

test('production asset routing serves the legal and updates pages', async () => {
  const config = readConfig({ config: 'site/wrangler.production.jsonc' });
  const server = createTestHarness({
    workers: [
      {
        config: {
          name: 'site-route-test',
          main: 'site/worker.js',
          compatibility_date: config.compatibility_date,
          compatibility_flags: config.compatibility_flags,
          vars: config.vars,
          assets: { ...config.assets, directory: 'site/.svelte-kit/cloudflare' },
          hyperdrive: [
            {
              binding: 'HYPERDRIVE',
              id: '00000000000000000000000000000000',
              localConnectionString: 'postgresql://fixture:fixture@127.0.0.1:5432/fixture',
            },
          ],
        },
      },
    ],
  });
  try {
    await server.listen();
    for (const path of ['/privacy/', '/terms/', '/updates/']) {
      const url = new URL(path, 'https://getomg.dev');
      const response = await server.fetch(url.href);
      assert.equal(response.status, 200, path);
      const html = await response.text();
      const canonical = html.match(/<link[^>]*rel="canonical"[^>]*>/u)?.[0];
      assert.ok(canonical?.includes(url.href), path);
    }
  } finally {
    await server.close();
  }
});
