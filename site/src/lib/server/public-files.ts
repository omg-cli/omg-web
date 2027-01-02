import { appendVary } from './response-vary';
import { SITE_ORIGIN } from '../../../../shared/public-site';
import { applySecurityHeaders } from '../../../../shared/security-headers';
import { DOCS_TOPICS, docsTopicHref } from '../docs/topics';
import { LEARNING_PAGES, learningHref } from '../learn/catalog';
import { MARKDOWN_DOCUMENTS } from '../docs/markdown-documents.server';
import { buildHreflangs, localizePath, SUPPORTED_LOCALES } from '../i18n/locales';
import { RELEASE_NOTES } from '../release-notes';
import type { WebsiteEnv } from '../../../alchemy.run';

const SHADOW_ROBOTS_POLICY = 'noindex, nofollow';
/**
 * Public HTML keeps a client side revalidation rule while allowing a shared cache
 * to answer crawlers and repeat visitors from the edge: ten minutes of freshness,
 * then a day of stale-while-revalidate. Private and non-HTML surfaces opt out.
 */
const PUBLIC_HTML_CACHE_POLICY =
  'public, max-age=0, must-revalidate, s-maxage=600, stale-while-revalidate=86400';
const NON_CACHEABLE_PATH = /^\/(?:api|admin|dashboard|login|signup|markdown|health)(?:\/|$)/u;

const STATIC_PAGE_PATHS = [
  '/',
  '/docs/',
  '/updates/',
  '/security/',
  '/privacy/',
  '/terms/',
  '/runtimes/',
  '/guides/',
  '/compare/',
  '/tools/migrate/',
] as const;
const DOCS_REVIEWED_AT = DOCS_TOPICS.reduce(
  (latest, topic) => (topic.source.reviewedAt > latest ? topic.source.reviewedAt : latest),
  DOCS_TOPICS[0].source.reviewedAt
);
/** The newest published release date, used as the release index's lastmod. */
const LATEST_RELEASE_AT = RELEASE_NOTES.at(0)?.date;

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function localizedSitemapEntries(basePath: string, modified?: string): readonly string[] {
  const alternates = buildHreflangs(basePath)
    .map(
      alt =>
        `    <xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}" />`
    )
    .join('\n');
  const lastmodLine = modified ? `\n    <lastmod>${escapeXml(modified)}</lastmod>` : '';
  return SUPPORTED_LOCALES.map(meta => {
    const localizedPath = localizePath(basePath, meta.code);
    return `  <url>
    <loc>${escapeXml(`${SITE_ORIGIN}${localizedPath}`)}</loc>${lastmodLine}
${alternates}
  </url>`;
  });
}

export function withSiteHeaders(response: Response, deploymentStage: string | undefined): Response {
  const headers = new Headers(response.headers);
  const renderedContentSecurityPolicy = headers.get('Content-Security-Policy');
  applySecurityHeaders(headers);
  if (renderedContentSecurityPolicy !== null) {
    headers.set('Content-Security-Policy', renderedContentSecurityPolicy);
  }
  appendVary(headers, 'Accept-Encoding');
  const contentType = headers.get('Content-Type') ?? '';
  const isXmlSitemap = contentType.includes('application/xml');
  if (deploymentStage !== 'prod' && !isXmlSitemap) {
    headers.set('X-Robots-Tag', SHADOW_ROBOTS_POLICY);
  }

  return new Response(response.body, {
    headers,
    status: response.status,
    statusText: response.statusText,
  });
}

/**
 * Apply a bounded edge cache policy to successful public HTML responses.
 *
 * Client caches still revalidate (`max-age=0, must-revalidate`), so a visitor
 * always receives a checked copy, while a shared cache may serve the rendered
 * page for up to ten minutes and keep serving stale copies for a day while it
 * revalidates. Private surfaces, mutations, non-HTML responses, and shadow
 * endpoints are never touched, so an authenticated or API response cannot be
 * cached by this rule.
 */
export function withPublicHtmlCache(
  response: Response,
  method: string,
  pathname: string
): Response {
  const isRead = method === 'GET' || method === 'HEAD';
  const isSuccessful = response.status >= 200 && response.status < 300;
  const isHtml = (response.headers.get('content-type') ?? '').includes('text/html');
  const setsCookie = response.headers.has('Set-Cookie');
  const variesByRequest = response.headers.get('Vary') === '*';
  const hasCacheRestriction = /(?:^|,)\s*(?:no-store|private|no-cache)\s*(?:[,=]|$)/iu.test(
    response.headers.get('Cache-Control') ?? ''
  );
  if (
    !isRead ||
    !isSuccessful ||
    !isHtml ||
    (hasCacheRestriction && !setsCookie && !variesByRequest) ||
    NON_CACHEABLE_PATH.test(pathname)
  ) {
    return response;
  }

  const headers = new Headers(response.headers);
  const cachePolicy = setsCookie
    ? 'private, no-store'
    : variesByRequest
      ? 'no-store'
      : PUBLIC_HTML_CACHE_POLICY;
  headers.set('Cache-Control', cachePolicy);
  return new Response(response.body, {
    headers,
    status: response.status,
    statusText: response.statusText,
  });
}

const AI_SEARCH_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'ClaudeBot',
  'Claude-User',
  'Claude-SearchBot',
  'Google-Extended',
  'Applebot-Extended',
] as const;

const ROBOTS_DISALLOW_LINES = [
  'Disallow: /admin/',
  'Disallow: /dashboard/',
  'Disallow: /api/',
  'Disallow: /login/',
  'Disallow: /signup/',
].join('\n');

export function robotsResponse(): Response {
  const aiCrawlerBlocks = AI_SEARCH_CRAWLERS.map(
    crawler => `User-agent: ${crawler}\nAllow: /\n${ROBOTS_DISALLOW_LINES}`
  ).join('\n\n');

  const body = `# OMG Package Manager - robots.txt
# ${SITE_ORIGIN}
# llms.txt: ${SITE_ORIGIN}/llms.txt
# Content signals follow the Cloudflare robots.txt convention: search, AI input,
# and AI training are allowed on public documentation while private paths remain disallowed.

User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=yes
Allow: /
${ROBOTS_DISALLOW_LINES}

${aiCrawlerBlocks}

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;

  return new Response(body, {
    headers: {
      'Cache-Control': 'public, max-age=86400, s-maxage=604800',
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
}

export function sitemapResponse(): Response {
  const entries = [
    ...STATIC_PAGE_PATHS.flatMap(path =>
      localizedSitemapEntries(
        path,
        path === '/docs/' ? DOCS_REVIEWED_AT : path === '/updates/' ? LATEST_RELEASE_AT : undefined
      )
    ),
    ...DOCS_TOPICS.flatMap(topic =>
      localizedSitemapEntries(docsTopicHref(topic.slug), topic.source.reviewedAt)
    ),
    ...LEARNING_PAGES.flatMap(page => localizedSitemapEntries(learningHref(page), page.modified)),
    ...MARKDOWN_DOCUMENTS.flatMap(page =>
      localizedSitemapEntries(page.href, page.metadata.source.reviewedAt)
    ),
  ].join('\n');
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries}
</urlset>`;

  // No X-Robots-Tag here: the sitemap is a discovery file, and a noindex header
  // on it was an untested variable in the Search Console fetch failure.
  return new Response(body, {
    headers: {
      'Cache-Control': 'public, max-age=0, must-revalidate, s-maxage=300',
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
}

export function feedResponse(): Response {
  const releaseItems = RELEASE_NOTES.map(release => {
    const pubDate = new Date(`${release.date}T12:00:00Z`).toUTCString();
    const link = `${SITE_ORIGIN}/updates/#${release.version}`;
    const summary = release.changes.join(' ');
    return `    <item>
      <title>${escapeXml(`OMG ${release.version}: ${release.title}`)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <category>Release</category>
      <description>${escapeXml(summary)}</description>
    </item>`;
  });

  const guideItems = LEARNING_PAGES.map(page => {
    const pubDate = new Date(`${page.modified}T12:00:00Z`).toUTCString();
    const link = `${SITE_ORIGIN}${learningHref(page)}`;
    return `    <item>
      <title>${escapeXml(page.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <category>${escapeXml(page.category)}</category>
      <description>${escapeXml(page.description)}</description>
    </item>`;
  });

  const latestBuildDate = LATEST_RELEASE_AT
    ? new Date(`${LATEST_RELEASE_AT}T12:00:00Z`).toUTCString()
    : new Date().toUTCString();

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>OMG Package Manager — Releases &amp; Guides</title>
    <link>${escapeXml(`${SITE_ORIGIN}/`)}</link>
    <atom:link href="${escapeXml(`${SITE_ORIGIN}/feed.xml`)}" rel="self" type="application/rss+xml" />
    <description>Release notes, runtime guides, and package manager comparisons for OMG on Linux, WSL2, and macOS.</description>
    <language>en-us</language>
    <lastBuildDate>${escapeXml(latestBuildDate)}</lastBuildDate>
${[...releaseItems, ...guideItems].join('\n')}
  </channel>
</rss>`;

  return new Response(body, {
    headers: {
      'Cache-Control':
        'public, max-age=0, must-revalidate, s-maxage=600, stale-while-revalidate=86400',
      'Content-Type': 'application/rss+xml; charset=utf-8',
    },
  });
}

export function healthResponse(version?: WebsiteEnv['CF_VERSION_METADATA']): Response {
  return Response.json(
    {
      runtime: 'sveltekit-alchemy',
      status: 'ok',
      version: version ?? null,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
        // A JSON health probe has no search value; keep it out of indexes without
        // blocking the crawler that already requested it.
        'X-Robots-Tag': 'noindex',
      },
    }
  );
}
