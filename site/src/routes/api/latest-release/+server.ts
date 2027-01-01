import { Effect } from 'effect';
import { readBoundedBody } from '../../../lib/bounded-body';
import type { RequestHandler } from './$types';

const RELEASE_MARKER_URL = 'https://releases.omg.latham.cloud/latest-version';
const RELEASE_MARKER_TIMEOUT_MS = 5000;
const RELEASE_MARKER_MAX_BYTES = 1024;

export const prerender = false;

export const GET: RequestHandler = async ({ fetch }) => {
  return Effect.runPromise(
    Effect.tryPromise({
      try: async () => {
        const response = await fetch(RELEASE_MARKER_URL, {
          cache: 'no-store',
          signal: AbortSignal.timeout(RELEASE_MARKER_TIMEOUT_MS),
        });
        if (!response.ok) {
          void response.body?.cancel().catch(() => undefined);
          throw new Error('Release marker unavailable');
        }
        if (!response.body) return '';
        return new TextDecoder().decode(await readBoundedBody(response, RELEASE_MARKER_MAX_BYTES));
      },
      catch: cause => cause,
    }).pipe(
      Effect.match({
        onFailure: () =>
          new Response('Release marker unavailable', {
            status: 503,
            headers: { 'cache-control': 'no-store' },
          }),
        onSuccess: marker => {
          const version = marker.trim();
          if (!/^\d+\.\d+\.\d+$/u.test(version)) {
            return new Response('Invalid release marker', {
              status: 502,
              headers: { 'cache-control': 'no-store' },
            });
          }
          return new Response(`v${version}`, {
            headers: {
              'content-type': 'text/plain; charset=utf-8',
              'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
            },
          });
        },
      })
    )
  );
};
