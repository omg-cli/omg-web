import { Schema } from 'effect';
import { SECURITY_ORIGIN, SITE_HOSTNAME } from '../../../shared/public-site.ts';
import { applySecurityHeaders } from '../../../shared/security-headers.ts';
import {
  advisoryOrigin,
  cursorPattern,
  cveId,
  recentPage,
  recentPath,
  recordDetails,
} from './advisories.ts';
import { advisoryJson, discardResponseBody, UpstreamError } from './sources.ts';
import {
  archiveOrigin,
  dashboardSnapshot,
  isIntakeEvent,
  streamName,
  streamPath,
  type DashboardBinding,
  type EvidenceBinding,
  type TailEvent,
} from './stream.ts';
import { normalizeSearchQuery, packageDetailResponse, searchResponse } from './search.ts';
import {
  archive,
  detail,
  home,
  message,
  packageView,
  renderLive,
  searchResultsPage,
  type DashboardTab,
} from './views.ts';
import { exploitationReport, type ExploitationReport } from './zero-days.ts';

export { AdvisoryStream } from './stream.ts';

interface CacheStorage {
  open(name: string): Promise<Cache>;
}

interface DashboardEnvironment extends EvidenceBinding, DashboardBinding {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

interface DashboardContext {
  waitUntil(promise: Promise<void>): void;
}

declare const caches: CacheStorage;

const fontPaths = new Set(['/archivo.woff2', '/plex-mono.woff2']);
const assetPaths = new Set(['/dashboard.css', '/dashboard.js', '/logo.svg', ...fontPaths]);
const notFound = 404;
const robotsTxt = [
  'User-agent: *',
  'Allow: /',
  'Disallow: /api/',
  'Disallow: /live',
  'Disallow: /lookup',
  `Sitemap: ${SECURITY_ORIGIN}/sitemap.xml`,
  '',
].join('\n');
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
  '/',
  '/packages',
  '/protection',
  '/archive',
  '/sources',
]
  .map(path => `  <url><loc>${SECURITY_ORIGIN}${path}</loc></url>`)
  .join('\n')}\n</urlset>\n`;

const PUBLIC_HTML_CACHE = 'public, max-age=0, s-maxage=15, stale-while-revalidate=60';

function respond(
  body: BodyInit | null,
  status = 200,
  headers = new Headers(),
  cacheControl = 'no-store'
) {
  applySecurityHeaders(headers);
  const policy = headers.get('Content-Security-Policy') ?? '';
  headers.set(
    'Content-Security-Policy',
    policy.replace(
      "connect-src 'self'",
      `connect-src 'self' wss://security.${SITE_HOSTNAME} wss://cve.${SITE_HOSTNAME}`
    )
  );
  headers.set('Cache-Control', cacheControl);
  return new Response(body, { status, headers });
}

function html(body: string, status = 200, cacheable = false) {
  return respond(
    body,
    status,
    new Headers({ 'Content-Type': 'text/html; charset=utf-8' }),
    cacheable && status === 200 ? PUBLIC_HTML_CACHE : 'no-store'
  );
}

async function firstArchivePage(context: DashboardContext) {
  const path = recentPath(null);
  const key = new Request(new URL(path, advisoryOrigin));
  const cache = await caches.open('omg-cve-v1').catch(() => null);
  const cached = await cache?.match(key).catch(() => undefined);
  if (cached) {
    return Schema.decodeUnknownSync(recentPage)(await cached.json());
  }

  const data = await advisoryJson(path, recentPage);
  if (cache) {
    const entry = Response.json(data, { headers: { 'Cache-Control': 'public, max-age=30' } });
    context.waitUntil(cache.put(key, entry).catch(() => undefined));
  }
  return data;
}

function stream(environment: DashboardEnvironment) {
  return environment.ADVISORY_STREAM.getByName(streamName);
}

async function readSnapshot(environment: DashboardEnvironment) {
  try {
    const response = await stream(environment).fetch(new Request(streamPath + '/snapshot'));
    if (!response.ok) {
      discardResponseBody(response);
      return null;
    }
    return Schema.decodeUnknownSync(Schema.NullOr(dashboardSnapshot))(await response.json());
  } catch {
    return null;
  }
}

async function readEvidence(
  id: string,
  environment: DashboardEnvironment
): Promise<ExploitationReport> {
  try {
    const response = await environment.EVIDENCE_ARCHIVE?.fetch(
      new Request(`${archiveOrigin}/records/${id}`)
    );
    if (response?.ok) return Schema.decodeUnknownSync(exploitationReport)(await response.json());
    discardResponseBody(response);
  } catch {
    // The most recent public snapshot can still corroborate a documented case.
  }
  const snapshot = await readSnapshot(environment);
  return { zeroDay: snapshot?.zeroDays.entries.find(item => item.id === id) ?? null, vendor: [] };
}

async function dashboard(
  environment: DashboardEnvironment,
  fragments: boolean,
  tab: DashboardTab = 'threats'
) {
  const state = await readSnapshot(environment);
  const now = Date.now();
  const status = state?.status || state?.recent ? 200 : 503;
  return html(fragments ? renderLive(state, now, tab) : home(state, now, tab), status, !fragments);
}

async function browse(url: URL, context: DashboardContext) {
  const cursor = url.searchParams.get('cursor');
  if (
    [...url.searchParams.keys()].some(key => key !== 'cursor') ||
    url.searchParams.getAll('cursor').length > 1 ||
    (cursor !== null && !cursorPattern.test(cursor))
  ) {
    return html(
      message('Invalid archive link', 'Open the archive to start a new browsing session.'),
      400
    );
  }
  try {
    const page =
      cursor === null
        ? await firstArchivePage(context)
        : await advisoryJson(recentPath(cursor), recentPage);
    return html(archive(page, cursor === null, Date.now()), 200, true);
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 400) {
      return html(
        message('Archive link expired', 'Open the archive to start a new browsing session.'),
        400
      );
    }
    return html(
      message('Archive unavailable', 'The advisory service could not load this page.'),
      503
    );
  }
}

async function apiSearch(url: URL, environment: DashboardEnvironment, context: DashboardContext) {
  const q = normalizeSearchQuery(url.searchParams.get('q'));
  if (!q) {
    return respond(
      JSON.stringify({ query: '', packages: [], advisories: [] }),
      200,
      new Headers({ 'Content-Type': 'application/json; charset=utf-8' })
    );
  }
  const cacheKey = new Request(
    `https://cve-search-cache.internal/search?q=${encodeURIComponent(q.toLowerCase())}`
  );
  const cache = await caches.open('omg-cve-search-v2').catch(() => null);
  const cached = await cache?.match(cacheKey).catch(() => undefined);
  if (cached) {
    return respond(
      await cached.text(),
      200,
      new Headers({ 'Content-Type': 'application/json; charset=utf-8' })
    );
  }
  try {
    const upstream = await environment.EVIDENCE_ARCHIVE?.fetch(
      new Request(`${archiveOrigin}/search?q=${encodeURIComponent(q)}`)
    );
    if (!upstream?.ok) {
      discardResponseBody(upstream);
      return respond(
        JSON.stringify({
          error: 'Search temporarily unavailable',
          query: q,
          packages: [],
          advisories: [],
        }),
        503,
        new Headers({
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        })
      );
    }
    const decoded = Schema.decodeUnknownSync(searchResponse)(await upstream.json());
    const payload = JSON.stringify(decoded);
    if (cache) {
      context.waitUntil(
        cache
          .put(
            cacheKey,
            new Response(payload, {
              headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'public, max-age=30',
              },
            })
          )
          .catch(() => undefined)
      );
    }
    return respond(
      payload,
      200,
      new Headers({ 'Content-Type': 'application/json; charset=utf-8' })
    );
  } catch {
    return respond(
      JSON.stringify({
        error: 'Search temporarily unavailable',
        query: q,
        packages: [],
        advisories: [],
      }),
      503,
      new Headers({
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      })
    );
  }
}

async function packagePage(url: URL, environment: DashboardEnvironment) {
  const ecosystem = (url.searchParams.get('ecosystem') ?? '').trim();
  const name = (url.searchParams.get('name') ?? '').trim();
  if (!ecosystem || !name || ecosystem.length > 64 || name.length > 214) {
    return html(message('Invalid package', 'Specify both ecosystem and package name.'), 400);
  }
  try {
    const upstream = await environment.EVIDENCE_ARCHIVE?.fetch(
      new Request(
        `${archiveOrigin}/package?ecosystem=${encodeURIComponent(ecosystem)}&name=${encodeURIComponent(name)}`
      )
    );
    if (!upstream?.ok) {
      discardResponseBody(upstream);
      return html(
        message('Package unavailable', 'Could not load advisories for this package.'),
        503
      );
    }
    const data = Schema.decodeUnknownSync(packageDetailResponse)(await upstream.json());
    return html(packageView(data), 200, true);
  } catch {
    return html(message('Package unavailable', 'Could not load advisories for this package.'), 503);
  }
}

async function lookupRoute(url: URL, environment: DashboardEnvironment) {
  const raw = (url.searchParams.get('id') ?? url.searchParams.get('q') ?? '').trim();
  const upper = raw.toUpperCase();
  if (cveId.test(upper)) {
    return respond(null, 303, new Headers({ Location: `/cves/${upper}` }));
  }
  const q = normalizeSearchQuery(raw);
  if (!q) {
    return html(
      message('Enter a CVE or package name', 'Try CVE-2026-12345, lodash, curl, or openssl.'),
      400
    );
  }
  try {
    const upstream = await environment.EVIDENCE_ARCHIVE?.fetch(
      new Request(`${archiveOrigin}/search?q=${encodeURIComponent(q)}`)
    );
    if (upstream?.ok) {
      const results = Schema.decodeUnknownSync(searchResponse)(await upstream.json());
      if (results.packages.length === 1 && results.advisories.length === 0) {
        const only = results.packages[0]!;
        return respond(
          null,
          303,
          new Headers({
            Location: `/package?ecosystem=${encodeURIComponent(only.ecosystem)}&name=${encodeURIComponent(only.name)}`,
          })
        );
      }
      return html(searchResultsPage(results));
    }
    discardResponseBody(upstream);
  } catch {
    // Fall through to empty results view
  }
  return html(searchResultsPage({ query: q, packages: [], advisories: [] }));
}

async function record(id: string, environment: DashboardEnvironment) {
  try {
    const [data, evidence] = await Promise.all([
      advisoryJson(`/v1/cves/${id}`, recordDetails),
      readEvidence(id, environment),
    ]);
    if (data.provenance.id !== id || (data.kev && data.kev.cveID !== id)) {
      throw new Error('Advisory ID mismatch');
    }
    return html(detail(data, evidence, Date.now()), 200, true);
  } catch (error) {
    if (error instanceof UpstreamError && error.status === notFound) {
      return html(
        message('CVE not found', 'The advisory service returned no stored record for this ID.'),
        notFound
      );
    }
    return html(
      message('CVE unavailable', 'The advisory service could not load this record.'),
      503
    );
  }
}

async function route(
  request: Request,
  environment: DashboardEnvironment,
  context: DashboardContext
) {
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return respond(null, 405, new Headers({ Allow: 'GET, HEAD' }));
  }

  if (url.hostname === `cve.${SITE_HOSTNAME}`) {
    const headers = new Headers({
      Location: `${SECURITY_ORIGIN}${url.pathname}${url.search}`,
      'Cache-Control': 'public, max-age=3600',
    });
    applySecurityHeaders(headers);
    return new Response(null, { status: 301, headers });
  }

  if (url.pathname === '/robots.txt') {
    const headers = new Headers({
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    });
    applySecurityHeaders(headers);
    return new Response(robotsTxt, { status: 200, headers });
  }

  if (url.pathname === '/sitemap.xml') {
    const headers = new Headers({
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    });
    applySecurityHeaders(headers);
    return new Response(sitemapXml, { status: 200, headers });
  }

  if (assetPaths.has(url.pathname)) {
    const response = await environment.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    applySecurityHeaders(headers);
    if (response.ok) {
      headers.set(
        'Cache-Control',
        fontPaths.has(url.pathname)
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=300, stale-while-revalidate=86400'
      );
    }
    return new Response(response.body, { status: response.status, headers });
  }

  if (url.pathname === '/live') {
    if (request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return respond(null, 426);
    }
    if (request.headers.get('Origin') !== url.origin) return respond(null, 403);
    return stream(environment).fetch(new Request(streamPath + '/subscribe', request));
  }
  if (url.pathname === '/live/sections') {
    const rawTab = url.searchParams.get('tab');
    const tab: DashboardTab =
      rawTab === 'packages' || rawTab === 'sources' || rawTab === 'protection' ? rawTab : 'threats';
    return dashboard(environment, true, tab);
  }
  if (url.pathname === '/api/search') return apiSearch(url, environment, context);
  if (url.pathname === '/package') return packagePage(url, environment);
  if (url.pathname === '/') return dashboard(environment, false, 'threats');
  if (url.pathname === '/packages') return dashboard(environment, false, 'packages');
  if (url.pathname === '/protection') return dashboard(environment, false, 'protection');
  if (url.pathname === '/sources') return dashboard(environment, false, 'sources');
  if (url.pathname === '/archive') return browse(url, context);
  if (url.pathname === '/lookup') return lookupRoute(url, environment);

  const id = url.pathname.slice('/cves/'.length);
  if (url.pathname.startsWith('/cves/') && cveId.test(id)) return record(id, environment);
  return html(message('Page not found', 'Open the dashboard or browse recent CVEs.'), notFound);
}

async function openEdgeCache(name: string): Promise<Cache | null> {
  try {
    return await caches.open(name);
  } catch {
    return null;
  }
}

export default {
  async tail(events: readonly TailEvent[], environment: DashboardEnvironment) {
    if (!events.some(isIntakeEvent)) return;
    const response = await stream(environment).fetch(
      new Request(streamPath + '/refresh', { method: 'POST' })
    );
    discardResponseBody(response);
    if (!response.ok) throw new Error('Could not queue advisory dashboard update');
  },
  async fetch(request: Request, environment: DashboardEnvironment, context: DashboardContext) {
    const isRead = request.method === 'GET' || request.method === 'HEAD';
    const cacheKey = isRead ? new Request(request.url, { method: 'GET' }) : null;
    const cache = cacheKey ? await openEdgeCache('omg-cve-html-v1') : null;
    if (cache && cacheKey) {
      const cached = await cache.match(cacheKey).catch(() => undefined);
      if (cached) {
        if (request.method !== 'HEAD') return cached;
        discardResponseBody(cached);
        return new Response(null, cached);
      }
    }

    const response = await route(request, environment, context);
    if (
      cache &&
      cacheKey &&
      response.status === 200 &&
      response.headers.get('Cache-Control') === PUBLIC_HTML_CACHE
    ) {
      context.waitUntil(cache.put(cacheKey, response.clone()).catch(() => undefined));
    }
    if (request.method !== 'HEAD') return response;
    discardResponseBody(response);
    return new Response(null, response);
  },
};
