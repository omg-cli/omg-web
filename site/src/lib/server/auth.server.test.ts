import { describe, expect, it, vi } from 'vitest';
import {
  authEntryDestination,
  createShadowAuth,
  enforceAuthMutationRateLimit,
  getRequestSession,
  loadAuthEntry,
} from './auth.server';

type AuthEnvironment = Parameters<typeof createShadowAuth>[0];

const AUTH_URL = 'https://shadow.example/api/auth/sign-in/email';
const PAGE_URL = new URL('https://shadow.example/dashboard/');

function unavailable(): never {
  throw new Error('The database stub must not be called');
}

const AUTH_ENVIRONMENT: AuthEnvironment = {
  BETTER_AUTH_SECRET: 'test-auth-secret',
  DB: {
    batch: unavailable,
    dump: unavailable,
    exec: unavailable,
    prepare: unavailable,
    withSession: unavailable,
  },
  GITHUB_CLIENT_ID: 'test-github-client',
  GITHUB_CLIENT_SECRET: 'test-github-secret',
  LICENSING_API: { fetch: async () => Response.json({}) },
  SVELTE_BFF_SECRET: 'test-svelte-bff-secret',
};

function sessionRequest(platform: { readonly env: AuthEnvironment } | undefined) {
  return {
    platform,
    request: new Request(PAGE_URL, { headers: { cookie: 'better-auth.session=test-session' } }),
    url: PAGE_URL,
  };
}

function authRequest(method: string, clientIp?: string): Request {
  const headers = new Headers();
  if (clientIp !== undefined) {
    headers.set('CF-Connecting-IP', clientIp);
  }
  return new Request(AUTH_URL, { headers, method });
}

describe('getRequestSession', () => {
  it('fails closed before lookup when the platform is unavailable', async () => {
    let lookupCalled = false;

    const result = getRequestSession(sessionRequest(undefined), async () => {
      lookupCalled = true;
      return null;
    });

    await expect(result).rejects.toMatchObject({
      body: { message: 'Authentication service unavailable' },
      status: 503,
    });
    expect(lookupCalled).toBe(false);
  });

  it('returns null for an anonymous request', async () => {
    const session = await getRequestSession(
      sessionRequest({ env: AUTH_ENVIRONMENT }),
      async () => null
    );

    expect(session).toBeNull();
  });

  it('forwards request authority and returns only serialized dashboard fields', async () => {
    const request = sessionRequest({ env: AUTH_ENVIRONMENT });
    const providerSession = {
      session: {
        expiresAt: new Date('2027-01-02T03:04:05.000Z'),
        id: 'private-session-id',
        token: 'private-session-token',
      },
      user: {
        email: 'member@example.com',
        emailVerified: true,
        id: 'private-user-id',
        name: 'Member',
      },
    };

    const session = await getRequestSession(request, async input => {
      expect(input.env).toBe(AUTH_ENVIRONMENT);
      expect(input.headers).toBe(request.request.headers);
      expect(input.requestUrl).toBe(PAGE_URL);
      return providerSession;
    });

    expect(session).toEqual({
      session: { expiresAt: '2027-01-02T03:04:05.000Z' },
      user: { email: 'member@example.com', emailVerified: true },
    });
  });
});

describe('auth entry navigation', () => {
  it('keeps return paths same-origin and dashboard- or admin-scoped', () => {
    expect(
      authEntryDestination(
        new URL(
          'https://shadow.example/login/?next=%2Fdashboard%2Forganization%2Finvitations%2Faccept%2F'
        )
      )
    ).toBe('/dashboard/organization/invitations/accept/');
    expect(
      authEntryDestination(
        new URL('https://shadow.example/login/?next=%2Fadmin%2Fcustomers%2F%3Fpage%3D2')
      )
    ).toBe('/admin/customers/?page=2');
    expect(
      authEntryDestination(new URL('https://shadow.example/login/?next=https%3A%2F%2Fevil.example'))
    ).toBe('/dashboard/');
    expect(
      authEntryDestination(new URL('https://shadow.example/login/?next=%2F%2Fevil.example'))
    ).toBe('/dashboard/');
    expect(
      authEntryDestination(new URL('https://shadow.example/login/?next=%2Fadmin%2F%5Cevil'))
    ).toBe('/dashboard/');
  });

  it('returns the validated destination for an anonymous auth entry', async () => {
    await expect(
      loadAuthEntry({
        platform: { env: AUTH_ENVIRONMENT },
        request: new Request(PAGE_URL),
        url: new URL('https://shadow.example/login/?next=%2Fdashboard%2Forganization%2F'),
      })
    ).resolves.toEqual({ next: '/dashboard/organization/' });
  });
});

describe('enforceAuthMutationRateLimit', () => {
  it('does not count non-mutating auth requests', async () => {
    const limit = vi.fn(async () => ({ success: false }));

    const response = await enforceAuthMutationRateLimit(authRequest('GET'), { limit });

    expect(response).toBeNull();
    expect(limit).not.toHaveBeenCalled();
  });

  it('fails closed when Cloudflare omits the client address', async () => {
    const limit = vi.fn(async () => ({ success: true }));

    const response = await enforceAuthMutationRateLimit(authRequest('POST'), { limit });

    expect(response?.status).toBe(503);
    expect(response?.headers.get('Cache-Control')).toBe('no-store');
    expect(limit).not.toHaveBeenCalled();
  });

  it('uses the Cloudflare client address as the limiter key', async () => {
    const limit = vi.fn(async () => ({ success: true }));

    const response = await enforceAuthMutationRateLimit(authRequest('POST', '192.0.2.1'), {
      limit,
    });

    expect(response).toBeNull();
    expect(limit).toHaveBeenCalledExactlyOnceWith({ key: '192.0.2.1' });
  });

  it('returns a non-cacheable 429 when the binding denies the key', async () => {
    const limit = vi.fn(async () => ({ success: false }));

    const response = await enforceAuthMutationRateLimit(authRequest('POST', '192.0.2.2'), {
      limit,
    });

    expect(response?.status).toBe(429);
    expect(response?.headers.get('Cache-Control')).toBe('no-store');
    expect(response?.headers.get('Retry-After')).toBe('60');
  });

  it('fails closed when the binding throws', async () => {
    const limit = vi.fn(async () => {
      throw new Error('binding unavailable');
    });

    const response = await enforceAuthMutationRateLimit(authRequest('POST', '192.0.2.3'), {
      limit,
    });

    expect(response?.status).toBe(503);
    expect(response?.headers.get('Cache-Control')).toBe('no-store');
  });

  it('throttles GET /api/auth/callback/github', async () => {
    const limit = vi.fn(async () => ({ success: false }));
    const callbackRequest = new Request(
      'https://shadow.example/api/auth/callback/github?code=abc&state=xyz',
      {
        method: 'GET',
        headers: { 'CF-Connecting-IP': '192.0.2.10' },
      }
    );

    const response = await enforceAuthMutationRateLimit(callbackRequest, { limit });

    expect(response?.status).toBe(429);
    expect(limit).toHaveBeenCalledExactlyOnceWith({ key: '192.0.2.10' });
  });

  it('enforces a hashed per-email bucket on POST /api/auth/sign-in/email without consuming the body', async () => {
    const keys: Array<string> = [];
    const limit = vi.fn(async ({ key }: { key: string }) => {
      keys.push(key);
      return { success: !key.startsWith('sign-in:email:') };
    });
    const signInRequest = new Request(AUTH_URL, {
      method: 'POST',
      headers: {
        'CF-Connecting-IP': '192.0.2.11',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: '  Ada@Example.com ', password: 'secret' }),
    });

    const response = await enforceAuthMutationRateLimit(signInRequest, { limit });

    expect(response?.status).toBe(429);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe('192.0.2.11');
    expect(keys[1]).toMatch(/^sign-in:email:[0-9a-f]{64}$/);
    expect(keys[1]).not.toContain('@');
    // Original request body must remain readable for Better Auth.
    expect(await signInRequest.json()).toEqual({
      email: '  Ada@Example.com ',
      password: 'secret',
    });
  });
});
