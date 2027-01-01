import '../src/cloudflare-test.d.ts';
import { createExecutionContext, env, waitOnExecutionContext } from 'cloudflare:test';
import { describe, expect, it, vi } from 'vitest';
import { fetchWorker } from './test-utils';
import worker from '../src/worker';

const health = 'https://omg-api.latham.cloud/health';

describe('production API PostgreSQL selection', () => {
  it.each([undefined, 'postgres', 'd1'])(
    'refuses production without Hyperdrive for backend %s',
    async backend => {
      const environment = { ...env, DEPLOYMENT_STAGE: 'prod', DB_BACKEND: backend };
      const response = await fetchWorker(new Request(health), environment);
      expect(response.status).toBe(503);
      expect(response.headers.get('Cache-Control')).toContain('no-store');
    }
  );
  it('rejects a production cron invocation before using a D1 fallback', async () => {
    const context = createExecutionContext();
    const environment = {
      ...env,
      DEPLOYMENT_STAGE: 'prod',
      DB_BACKEND: 'postgres',
      get DB() {
        throw new Error('D1 fallback attempted');
      },
    };
    await expect(
      worker.scheduled(
        { cron: '*/5 * * * *', scheduledTime: Date.now(), noRetry: vi.fn() },
        environment,
        context
      )
    ).rejects.toThrow('Production PostgreSQL binding is unavailable');
    await waitOnExecutionContext(context);
  });

  it('does not allocate a Postgres client for OPTIONS, /health, /api/github-stats, or unknown 404s', async () => {
    let connectionStringReads = 0;
    const hyperdrive = {
      get connectionString(): string {
        connectionStringReads += 1;
        return 'postgres://unused.invalid/db';
      },
      host: 'unused.invalid',
      ip: '127.0.0.1',
      port: 5432,
      user: 'unused',
      password: 'unused',
      database: 'db',
      connect() {
        throw new Error('Hyperdrive connect should not be called');
      },
    } satisfies Hyperdrive;
    const environment = {
      ...env,
      DEPLOYMENT_STAGE: 'prod',
      DB_BACKEND: 'postgres',
      HYPERDRIVE: hyperdrive,
    };

    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(JSON.stringify([{ days: [1, 0, 0, 0, 0, 0, 0], total: 1, week: 1755990000 }]), {
        status: 200,
      });
    try {
      const optionsRes = await fetchWorker(new Request(health, { method: 'OPTIONS' }), environment);
      expect(optionsRes.status).toBe(200);

      const healthRes = await fetchWorker(new Request(health), environment);
      expect(healthRes.status).toBe(200);

      const missingRes = await fetchWorker(
        new Request('https://omg-api.latham.cloud/does-not-exist'),
        environment
      );
      expect(missingRes.status).toBe(404);

      const githubRes = await fetchWorker(
        new Request('https://omg-api.latham.cloud/api/github-stats'),
        environment
      );
      expect(githubRes.status).toBe(200);

      expect(connectionStringReads).toBe(0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
