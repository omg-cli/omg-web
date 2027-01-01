import { readFile } from 'node:fs/promises';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import Home from '../routes/+page.svelte';
import Updates from '../routes/updates/+page.svelte';
import { GET as getSpeculationRules } from '../routes/speculation-rules.json/+server';
import DocsTopicPage from './components/docs/DocsTopicPage.svelte';
import { cliTopic } from './docs/content/cli';
import { sitemapResponse, withSiteHeaders } from './server/public-files';

describe('public discovery contracts', () => {
  it('gives release links a complete social preview on the canonical origin', () => {
    const { head } = render(Updates);
    expect(head).toContain(
      'property="og:image" content="https://getomg.dev/og/omg-social-20261118.png"'
    );
    expect(head).toContain('property="og:image:width" content="1200"');
    expect(head).toContain('property="og:image:height" content="630"');
    expect(head).toContain('name="twitter:card" content="summary_large_image"');
    expect(head.match(/rel="canonical"/gu)).toHaveLength(1);
    expect(head).toContain('href="https://getomg.dev/updates/"');
  });

  it('publishes release index markup with one citable anchor per version', () => {
    const { head } = render(Updates);
    expect(head).toContain('"@type":"CollectionPage"');
    expect(head).toContain('"@type":"BreadcrumbList"');
    expect(head).toContain('"@type":"ItemList"');
    expect(head).toContain('https://getomg.dev/updates/#v0.1.223');
    expect(head).toContain('"dateModified"');
  });

  it('advertises the real 1200x630 snapshot as the default social image', async () => {
    const png = await readFile(new URL('../../static/og/omg-social-20261118.png', import.meta.url));
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    const { head } = render(DocsTopicPage, {
      props: { topic: cliTopic },
      context: new Map([
        ['__request__', { page: { data: {}, url: new URL('https://getomg.dev/docs/cli/') } }],
      ]),
    });
    expect(head).toContain(
      'property="og:image" content="https://getomg.dev/og/omg-social-20261118.png"'
    );
    expect(head).toContain(
      'name="twitter:image" content="https://getomg.dev/og/omg-social-20261118.png"'
    );
    expect(head).toContain('property="article:modified_time"');
    expect(head).toContain('"image":"https://getomg.dev/og/omg-social-20261118.png"');
  });

  it('makes authored runtime and workflow pages discoverable with truthful dates', async () => {
    const xml = await sitemapResponse().text();
    expect(xml).toContain('<loc>https://getomg.dev/runtimes/node/</loc>');
    expect(xml).toContain('<loc>https://getomg.dev/runtimes/go/</loc>');
    expect(xml).toContain('<loc>https://getomg.dev/runtimes/rust/</loc>');
    expect(xml).toContain('<loc>https://getomg.dev/guides/node-npm-pnpm/</loc>');
    expect(xml).toContain('<loc>https://getomg.dev/guides/migrate-from-asdf/</loc>');
    expect(xml).toContain('<loc>https://getomg.dev/compare/omg-vs-mise/</loc>');
    expect(xml).toContain('<loc>https://getomg.dev/compare/omg-vs-asdf/</loc>');
    expect(xml).toContain('<loc>https://getomg.dev/compare/omg-vs-nvm/</loc>');
    expect(xml).toContain('<loc>https://getomg.dev/compare/omg-vs-pyenv/</loc>');
    expect(xml).toContain('<loc>https://getomg.dev/compare/omg-vs-volta/</loc>');
    expect(xml).toContain('<lastmod>2026-09-22</lastmod>');
    expect(xml).toContain('<lastmod>2026-09-21</lastmod>');
    expect(xml).not.toContain('/dashboard/');
    expect(xml).not.toContain('/api/');
  });

  it('publishes agent discovery links and a rich interconnected homepage JSON-LD graph', () => {
    const { head } = render(Home);
    expect(head).toContain('rel="api-catalog" href="https://getomg.dev/.well-known/api-catalog"');
    expect(head).toContain(
      'rel="describedby" type="text/markdown" href="https://getomg.dev/llms.txt"'
    );
    expect(head).toContain(
      'rel="alternate" type="application/rss+xml" title="OMG Package Manager Releases &amp; Guides" href="https://getomg.dev/feed.xml"'
    );
    expect(head).toContain('"@id":"https://getomg.dev/#org"');
    expect(head).toContain(
      '"sameAs":["https://github.com/omg-cli/omg","https://github.com/omg-security","https://x.com/omgsecuritydev","https://security.getomg.dev"]'
    );
    expect(head).toContain('"@id":"https://security.getomg.dev/#organization"');
    expect(head).toContain('"@id":"https://security.getomg.dev/#software"');
    expect(head).toContain('"@id":"https://getomg.dev/#website"');
    expect(head).toContain('"@type":"SearchAction"');
    expect(head).toContain('https://getomg.dev/docs/search/?q={search_term_string}');
    expect(head).toContain('"@id":"https://getomg.dev/#software"');
    expect(head).toContain('"softwareVersion":"0.2.1"');
    expect(head).toContain('"operatingSystem":"Linux, macOS, WSL2"');
    expect(head).toContain('"@id":"https://getomg.dev/#faq"');
    expect(head).toContain('"@type":"FAQPage"');
    expect(head.match(/"@type":"Question"/gu)).toHaveLength(7);
  });

  it('serves CSP-safe speculation rules with private paths excluded and advertises them on HTML', async () => {
    const response = getSpeculationRules();
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe(
      'application/speculationrules+json; charset=utf-8'
    );
    expect(response.headers.get('cache-control')).toBe('public, max-age=3600');
    const body = await response.text();
    expect(body).toContain('"eagerness":"conservative"');
    expect(body).toContain('"eagerness":"moderate"');
    for (const excluded of [
      '/admin/*',
      '/dashboard/*',
      '/login/*',
      '/signup/*',
      '/api/*',
      '/mcp',
      '/install.sh',
      '/markdown/*',
      '/health*',
    ]) {
      expect(body).toContain(`"href_matches":"${excluded}"`);
    }

    const html = withSiteHeaders(
      new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      'prod'
    );
    expect(html.headers.get('speculation-rules')).toBe('"/speculation-rules.json"');

    const json = withSiteHeaders(
      new Response('{}', { headers: { 'Content-Type': 'application/json' } }),
      'prod'
    );
    expect(json.headers.has('speculation-rules')).toBe(false);
  });
});
