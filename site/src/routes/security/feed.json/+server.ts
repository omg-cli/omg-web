import { json } from '@sveltejs/kit';
import { securityFeed, securityFeedRuntime } from '../../../lib/server/security-updates.server';
import type { RequestHandler } from './$types';

type FeedRequest = Pick<Parameters<RequestHandler>[0], 'fetch' | 'platform' | 'url'>;

export const GET = async ({ fetch, platform, url }: FeedRequest) => {
  const runtime =
    platform?.ctx && platform.caches
      ? securityFeedRuntime(url.origin, platform.caches, platform.ctx)
      : undefined;
  const feed = await securityFeed(runtime ? globalThis.fetch : fetch, runtime);
  return json(feed, {
    headers: {
      'Cache-Control': feed.stale
        ? 'public, max-age=0, must-revalidate'
        : 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
    },
  });
};
