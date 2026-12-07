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
});
