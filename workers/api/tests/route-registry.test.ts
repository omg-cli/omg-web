import '../src/cloudflare-test.d.ts';
import { env } from 'cloudflare:test';
import { fetchWorker } from './test-utils';
import { describe, expect, it } from 'vitest';
import workerSource from '../src/worker.ts?raw';
import { LicensingRoutes, resolveLicensingRoute } from '../../../shared/licensing-routes';

/** Dispatch paths handled by the worker switch (`case '<path>':` literals). */
const dispatchedPaths = new Set<string>(
  [...workerSource.matchAll(/case '([^']+)':/g)].flatMap(match =>
    match[1] !== undefined && match[1].startsWith('/') ? [match[1]] : []
  )
);

const registryPaths = new Set<string>(Object.values(LicensingRoutes).map(route => route.path));

describe('licensing route registry ↔ worker dispatch parity', () => {
  it('dispatches every registry path', () => {
    const missing = [...registryPaths].filter(path => !dispatchedPaths.has(path));
    expect(missing).toEqual([]);
  });

  it('has no unreachable dispatch cases behind the registry 404 gate', () => {
    const extra = [...dispatchedPaths].filter(path => !registryPaths.has(path));
    expect(extra).toEqual([]);
  });

  it('resolves every registered method/path pair', () => {
    for (const route of Object.values(LicensingRoutes)) {
      expect(resolveLicensingRoute(route.method, route.path)).toBe(route);
    }
  });
});

describe('request budgets before database access', () => {
  for (const route of Object.values(LicensingRoutes)) {
    const admin = route.authentication === 'admin-session' || route.path.startsWith('/api/admin/');
    if (!admin && route.authentication !== 'session') continue;
    it(`limits ${route.method} ${route.path} before opening D1`, async () => {
      const keys: string[] = [];
      const limiter = {
        limit: async ({ key }: RateLimitOptions) => {
          keys.push(key);
          return { success: false };
        },
      };
      const response = await fetchWorker(
        new Request(`https://example.test${route.path}`, {
          method: route.method,
          headers: { Authorization: 'Bearer test-session-credential' },
        }),
        {
          ...env,
          API_RATE_LIMITER: limiter,
          ADMIN_RATE_LIMITER: limiter,
          get DB() {
            throw new Error('Database opened before budget check');
          },
        }
      );
      expect(response.status).toBe(429);
      expect(keys).toHaveLength(1);
      expect(keys[0]).toMatch(admin ? /^admin_token:sha256:v1:/u : /^session_token:sha256:v1:/u);
      expect(keys[0]).not.toContain('test-session-credential');
    });
  }
});
