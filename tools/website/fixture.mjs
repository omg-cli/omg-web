import website from '../../site/worker.js';

export default {
  async fetch(request, env, ctx) {
    const path = '/docs/installation/';
    const url = new URL(request.url);
    if (url.pathname === '/seed') {
      const saved = new Response('cached documentation', {
        headers: {
          'Content-Type': 'text/html',
          'Cache-Control': 'public, max-age=600',
          'Content-Security-Policy': "default-src 'none'",
        },
      });
      await caches.default.put(new Request(new URL(path, url)), saved);
      return new Response(null, { status: 204 });
    }
    return website.fetch(request, env, ctx);
  },
};
