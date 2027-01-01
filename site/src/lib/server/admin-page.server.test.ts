import { describe, expect, it } from 'vitest';
import { requireAccountPageContext } from './admin-page.server';

describe('requireAccountPageContext Cache-Control idempotency', () => {
  it('sets Cache-Control once per request so nested layout + page loads never throw SvelteKit header_already_set', async () => {
    const request = new Request('https://getomg.dev/dashboard/__data.json');
    const appliedHeaders = new Map<string, string>();
    let setHeadersCalls = 0;

    const strictSetHeaders = (headers: Record<string, string>) => {
      setHeadersCalls += 1;
      for (const [key, value] of Object.entries(headers)) {
        const lower = key.toLowerCase();
        if (appliedHeaders.has(lower)) {
          throw new Error(`\`${key}\` header is already set`);
        }
        appliedHeaders.set(lower, value);
      }
    };

    const event = {
      platform: undefined,
      request,
      url: new URL('https://getomg.dev/dashboard/__data.json'),
      setHeaders: strictSetHeaders,
    };

    // Simulate +layout.server.ts calling requireAccountPageContext first, followed by +page.server.ts on the same Request.
    await expect(
      requireAccountPageContext(event, 'Dashboard service unavailable')
    ).rejects.toMatchObject({
      status: 503,
    });
    await expect(
      requireAccountPageContext(event, 'Dashboard service unavailable')
    ).rejects.toMatchObject({
      status: 503,
    });

    expect(appliedHeaders.get('cache-control')).toBe('private, no-store');
    expect(setHeadersCalls).toBe(1);

    // A separate request still receives its own private, no-store Cache-Control header.
    const nextApplied = new Map<string, string>();
    const nextEvent = {
      platform: undefined,
      request: new Request('https://getomg.dev/dashboard/settings/'),
      url: new URL('https://getomg.dev/dashboard/settings/'),
      setHeaders: (headers: Record<string, string>) => {
        for (const [k, v] of Object.entries(headers)) nextApplied.set(k.toLowerCase(), v);
      },
    };
    await expect(
      requireAccountPageContext(nextEvent, 'Dashboard service unavailable')
    ).rejects.toMatchObject({
      status: 503,
    });
    expect(nextApplied.get('cache-control')).toBe('private, no-store');
  });
});
