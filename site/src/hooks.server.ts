import { building, dev } from '$app/env';
import { Effect } from 'effect';
import type { Handle } from '@sveltejs/kit/hooks';
import { withPublicHtmlCache, withSiteHeaders } from './lib/server/public-files';
import { documentationResponse } from './lib/server/documentation-response';
import { headSafeFetch } from './lib/server/website-response';
import { detectLocaleFromPath } from './lib/i18n/locales';
import { localizeHtmlDocument } from './lib/i18n/localize-html.server';
import { getServerCatalog } from './lib/i18n/server-catalog';

const AUTH_PATH_PREFIX = '/api/auth/';
const ORGANIZATION_PLUGIN_PATH_PREFIX = '/api/auth/organization/';
const AUTH_UNAVAILABLE_HEADERS = { 'Cache-Control': 'no-store' } as const;
const PRIVATE_ORGANIZATION_ROUTE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
} as const;

const handleSite: Handle = async ({ event, resolve }) => {
  const platform = event.platform;
  const isAuthPath = event.url.pathname.startsWith(AUTH_PATH_PREFIX);
  const detectedLocale = detectLocaleFromPath(event.url.pathname);
  const resolveLocalized = () =>
    detectedLocale
      ? resolve(event, {
          transformPageChunk: ({ html }) =>
            localizeHtmlDocument(html, detectedLocale, getServerCatalog(detectedLocale)),
        })
      : resolve(event);
  let response: Response;

  if (building) {
    response = await resolveLocalized();
  } else if (platform === undefined) {
    response = isAuthPath
      ? Response.json(
          { error: 'Authentication service unavailable' },
          { headers: AUTH_UNAVAILABLE_HEADERS, status: 503 }
        )
      : await resolveLocalized();
  } else if (event.url.pathname.startsWith(ORGANIZATION_PLUGIN_PATH_PREFIX)) {
    response = Response.json(
      { error: 'Not found' },
      {
        headers: PRIVATE_ORGANIZATION_ROUTE_HEADERS,
        status: 404,
      }
    );
  } else if (isAuthPath) {
    const [{ svelteKitHandler }, { createShadowAuth, enforceAuthMutationRateLimit }] =
      await Promise.all([import('better-auth/svelte-kit'), import('./lib/server/auth.server')]);
    const rateLimitResponse = await enforceAuthMutationRateLimit(
      event.request,
      platform.env.AUTH_RATE_LIMITER
    );
    if (rateLimitResponse !== null) {
      response = rateLimitResponse;
    } else {
      const auth = createShadowAuth(platform.env, event.url);
      response = await svelteKitHandler({ event, resolve, auth, building });
    }
  } else {
    response = await resolveLocalized();
  }

  const securedResponse = withSiteHeaders(response, platform?.env.DEPLOYMENT_STAGE);
  return withPublicHtmlCache(securedResponse, event.request.method, event.url.pathname);
};

// In production the outer Worker also covers prerendered responses served by the adapter.
export const handle: Handle = dev
  ? input =>
      documentationResponse(
        input.event.request,
        async () => handleSite(input),
        req =>
          headSafeFetch(req, dispatch => {
            const { pathname, search } = new URL(dispatch.url);
            return Effect.runPromise(
              Effect.tryPromise({
                try: () =>
                  input.event.fetch(pathname + search, {
                    method: dispatch.method,
                    headers: dispatch.headers,
                    mode: 'same-origin',
                    redirect: 'error',
                  }),
                catch: cause => cause,
              })
            );
          })
      )
  : handleSite;
