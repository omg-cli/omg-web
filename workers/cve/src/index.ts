import { Schema } from 'effect';
import { SITE_HOSTNAME } from '../../../shared/public-site.ts';
import { applySecurityHeaders } from '../../../shared/security-headers.ts';
import {
  advisoryOrigin,
  cursorPattern,
  cveId,
  recentPage,
  recentPath,
  recordDetails,
  scoredEpss,
} from './advisories.ts';
import { publicIntelligence } from './intelligence.ts';
import { cveSearchResult, normalizeSearchQuery } from './search.ts';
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
import {
  archive,
  detail,
  home,
  matchingZeroDays,
  message,
  renderLive,
  searchPage,
  type LivePage,
} from './views.ts';
import { exploitationReport, type ExploitationReport } from './zero-days.ts';

export { AdvisoryStream } from './stream.ts';

interface CacheStorage {
  open(name: string): Promise<Cache>;
}

interface DashboardEnvironment extends EvidenceBinding, DashboardBinding {
  SEARCH_RATE_LIMIT: { limit(options: { key: string }): Promise<{ success: boolean }> };
  ASSETS: { fetch(request: Request): Promise<Response> };
}

interface DashboardContext {
  waitUntil(promise: Promise<void>): void;
}

declare const caches: CacheStorage;

const assetPaths = new Set([
  '/dashboard.css',
  '/dashboard.js',
  '/logo.svg',
  '/archivo.woff2',
  '/plex-mono.woff2',
]);
const notFound = 404;

function respond(body: BodyInit | null, status = 200, headers = new Headers()) {
  applySecurityHeaders(headers);
  const policy = headers.get('Content-Security-Policy') ?? '';
  headers.set(
    'Content-Security-Policy',
    policy.replace("connect-src 'self'", `connect-src 'self' wss://cve.${SITE_HOSTNAME}`)
  );
  headers.set('Cache-Control', 'no-store');
  return new Response(body, { status, headers });
}

function html(body: string, status = 200) {
  return respond(body, status, new Headers({ 'Content-Type': 'text/html; charset=utf-8' }));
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
  page: LivePage = 'overview'
) {
  const state = await readSnapshot(environment);
  const now = Date.now();
  const status = state?.status || state?.recent ? 200 : 503;
  return html(fragments ? renderLive(state, now, page) : home(state, now, page), status);
}

async function search(request: Request, url: URL, environment: DashboardEnvironment) {
  const values = url.searchParams.getAll('q');
  const raw = values[0];
  if (raw === undefined) return html(searchPage(''));
  const query = normalizeSearchQuery(raw);
  if (values.length !== 1 || query === null) {
    return html(
      searchPage(raw.slice(0, 120), undefined, 'Enter a search between 2 and 120 characters.'),
      400
    );
  }
  const id = query.toUpperCase();
  if (cveId.test(id)) return respond(null, 303, new Headers({ Location: `/cves/${id}` }));

  const target = new URL('/cve-search', archiveOrigin);
  target.searchParams.set('q', query);
  try {
    const { success } = await environment.SEARCH_RATE_LIMIT.limit({
      key: request.headers.get('CF-Connecting-IP') ?? 'unidentified',
    });
    if (!success) {
      const headers = new Headers({
        'Content-Type': 'text/html; charset=utf-8',
        'Retry-After': '60',
      });
      return respond(
        searchPage(query, undefined, 'Too many searches. Try again in a minute.'),
        429,
        headers
      );
    }
    const [response, snapshot] = await Promise.all([
      environment.EVIDENCE_ARCHIVE?.fetch(
        new Request(target, { signal: AbortSignal.timeout(6_000) })
      ),
      readSnapshot(environment),
    ]);
    if (!response?.ok) {
      discardResponseBody(response);
      throw new Error('Search service unavailable');
    }
    const result = Schema.decodeUnknownSync(cveSearchResult)(await response.json());
    if (result.query !== query) throw new Error('Search query mismatch');
    const zeroDays = matchingZeroDays(snapshot?.zeroDays ?? null, query, Date.now());
    return html(searchPage(query, { ...result, zeroDays }));
  } catch {
    return html(
      searchPage(query, undefined, 'Search is temporarily unavailable. Try again shortly.'),
      503
    );
  }
}

async function browse(url: URL, context: DashboardContext) {
  const cursor = url.searchParams.get('cursor');
  if (
    [...url.searchParams.keys()].some(key => key !== 'cursor') ||
    url.searchParams.getAll('cursor').length > 1 ||
    (cursor !== null && !cursorPattern.test(cursor))
  ) {
    return html(
      message(
        'Invalid revisions link',
        'Open recent CVE revisions to start a new browsing session.'
      ),
      400
    );
  }
  try {
    const page =
      cursor === null
        ? await firstArchivePage(context)
        : await advisoryJson(recentPath(cursor), recentPage);
    return html(archive(page, cursor === null, Date.now()));
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 400) {
      return html(
        message(
          'Revisions link expired',
          'Open recent CVE revisions to start a new browsing session.'
        ),
        400
      );
    }
    return html(
      message('Recent revisions unavailable', 'The advisory service could not load this page.'),
      503
    );
  }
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
    const epss = await advisoryJson(
      `/v1/epss/${id}`,
      scoredEpss,
      false,
      AbortSignal.timeout(1_500)
    ).catch(() => null);
    return html(detail(data, evidence, Date.now(), epss?.cve === id ? epss.score : null));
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
  if (url.pathname === '/internal/package-refresh') {
    if (request.method !== 'POST') return respond(null, 405, new Headers({ Allow: 'POST' }));
    if (url.search || !environment.EVIDENCE_ARCHIVE) return respond(null, notFound);

    const result = await environment.EVIDENCE_ARCHIVE.fetch(
      new Request(archiveOrigin + '/internal/package-refresh', request)
    );
    discardResponseBody(result);
    return respond(null, result.status);
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return respond(null, 405, new Headers({ Allow: 'GET, HEAD' }));
  }

  if (assetPaths.has(url.pathname)) {
    const response = await environment.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    applySecurityHeaders(headers);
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
    const view = url.searchParams.get('view');
    if (view !== null && view !== 'overview' && view !== 'sources' && view !== 'packages') {
      return respond(null, 400);
    }
    return dashboard(environment, true, view ?? 'overview');
  }
  if (url.pathname === '/api/v1/intelligence') {
    const data = publicIntelligence(await readSnapshot(environment), Date.now());
    const available =
      data.recent_cves ||
      data.cve_inventory ||
      data.documented_zero_days ||
      data.package_advisories;
    return respond(
      JSON.stringify(data),
      available ? 200 : 503,
      new Headers({
        'Content-Type': 'application/json; charset=utf-8',
        Link: '</sources#data-notices>; rel="license"',
      })
    );
  }
  if (url.pathname === '/') return dashboard(environment, false);
  if (url.pathname === '/sources') return dashboard(environment, false, 'sources');
  if (url.pathname === '/packages') return dashboard(environment, false, 'packages');
  if (url.pathname === '/search') return search(request, url, environment);
  if (url.pathname === '/recent' || url.pathname === '/archive') return browse(url, context);
  if (url.pathname === '/lookup') {
    const id = url.searchParams.get('id')?.trim().toUpperCase() ?? '';
    if (!cveId.test(id)) {
      return html(message('Enter a CVE ID', 'Use the format CVE-2026-12345.'), 400);
    }
    return respond(null, 303, new Headers({ Location: `/cves/${id}` }));
  }

  const id = url.pathname.slice('/cves/'.length);
  if (url.pathname.startsWith('/cves/') && cveId.test(id)) return record(id, environment);
  return html(message('Page not found', 'Open the dashboard or browse recent CVEs.'), notFound);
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
    const response = await route(request, environment, context);
    if (request.method !== 'HEAD') return response;
    discardResponseBody(response);
    return new Response(null, response);
  },
};
