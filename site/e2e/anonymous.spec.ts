import { expect, test } from '@playwright/test';
import { Schema } from 'effect';
import { SITE_ORIGIN } from '../../shared/public-site';
import { docsSourceHref, docsTopicMeta } from '../src/lib/docs/topics';
import { RELEASE_NOTES } from '../src/lib/release-notes';
import { AUTH_FIELDS } from './helpers';

const DocsTopicNodeSchema = Schema.Struct({
  '@type': Schema.String,
  dateModified: Schema.optional(Schema.String),
  headline: Schema.optional(Schema.String),
  itemListElement: Schema.optional(
    Schema.Array(Schema.Struct({ name: Schema.String, position: Schema.Number }))
  ),
});
const DocsTopicStructuredDataSchema = Schema.Struct({
  '@graph': Schema.Array(DocsTopicNodeSchema),
});
const decodeDocsTopicStructuredData = Schema.decodeUnknownSync(
  Schema.fromJsonString(DocsTopicStructuredDataSchema)
);
const TimingBatchSchema = Schema.Struct({
  events: Schema.Array(
    Schema.Struct({
      event_type: Schema.String,
      properties: Schema.Struct({
        ttfb: Schema.optional(Schema.Number),
        path: Schema.String,
        pv_id: Schema.String,
      }),
    })
  ),
});
const decodeTimingBatch = Schema.decodeUnknownSync(Schema.fromJsonString(TimingBatchSchema));
const CtaBatchSchema = Schema.Struct({
  events: Schema.Array(
    Schema.Struct({
      event_type: Schema.optional(Schema.String),
      properties: Schema.optional(Schema.Struct({ cta_type: Schema.optional(Schema.String) })),
    })
  ),
});
const decodeCtaBatch = Schema.decodeUnknownSync(Schema.fromJsonString(CtaBatchSchema));
const HomeStructuredDataSchema = Schema.Struct({
  '@graph': Schema.Array(
    Schema.Struct({
      '@type': Schema.String,
      offers: Schema.optional(
        Schema.Struct({
          '@type': Schema.String,
          price: Schema.String,
          priceCurrency: Schema.String,
        })
      ),
    })
  ),
});
const decodeHomeStructuredData = Schema.decodeUnknownSync(
  Schema.fromJsonString(HomeStructuredDataSchema)
);
const externalBaseUrl = process.env['E2E_BASE_URL']?.trim();

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test.describe('Svelte public surfaces', () => {
  test('exposes an above-the-fold quick install bar that copies without the shell prompt', async ({
    page,
    context,
  }) => {
    const recordedCtas: string[] = [];
    await page.route('**/api/analytics/site/', async route => {
      const batch = decodeCtaBatch(route.request().postData() ?? '{"events":[]}');
      for (const event of batch.events) {
        if (event.event_type === 'cta_click' && event.properties?.cta_type) {
          recordedCtas.push(event.properties.cta_type);
        }
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '{"success":true,"processed":1}',
      });
    });
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });

    const heroInstall = page.locator('.hero-install');
    await expect(heroInstall).toBeInViewport({ ratio: 1 });
    await expect(heroInstall.locator('.hero-cmd')).toContainText(
      `curl -fsSL ${SITE_ORIGIN}/install.sh | bash`
    );

    const quickCopy = page.getByRole('button', { name: 'Copy quick install command', exact: true });
    await quickCopy.click();
    await expect(quickCopy).toHaveAttribute('data-copied', 'true');
    const copiedCommand = await page.evaluate(() => navigator.clipboard.readText());
    expect(copiedCommand.replaceAll('\r\n', '\n')).toBe(
      `curl -fsSL ${SITE_ORIGIN}/install.sh | bash`
    );
    await expect.poll(() => recordedCtas.includes('install_command_copied')).toBe(true);
  });

  test('guides a visitor from install intent to a first command', async ({ page, context }) => {
    const recordedCtas: string[] = [];
    await page.route('**/api/analytics/site/', async route => {
      const batch = decodeCtaBatch(route.request().postData() ?? '{"events":[]}');
      for (const event of batch.events) {
        if (event.event_type === 'cta_click' && event.properties?.cta_type) {
          recordedCtas.push(event.properties.cta_type);
        }
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '{"success":true,"processed":1}',
      });
    });
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/', { waitUntil: 'networkidle' });

    await page
      .getByRole('navigation', { name: 'Homepage introduction' })
      .getByRole('link', { name: 'Install OMG' })
      .click();
    await expect(page.getByRole('button', { name: 'Copy install command' })).toBeInViewport({
      ratio: 0.9,
    });
    await expect(page.locator('#install')).toContainText('WSL2');
    await expect(page.locator('#install')).not.toContainText('omg search ripgrep');
    await page.getByRole('button', { name: 'Copy install command' }).click();
    await expect(page.getByRole('status')).toHaveText('Install command copied.');
    await expect
      .poll(() => ({
        install: recordedCtas.includes('install'),
        copied: recordedCtas.includes('install_command_copied'),
      }))
      .toEqual({ install: true, copied: true });
  });

  test('copies the complete installer command without the shell prompt', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/#install', { waitUntil: 'networkidle' });
    const linuxCopy = page.getByRole('button', { name: 'Copy install command', exact: true });
    await linuxCopy.focus();
    await linuxCopy.press('Enter');
    await expect(page.getByRole('status')).toHaveText('Install command copied.');
    // Windows clipboard APIs normalize line endings to CRLF.
    const copiedCommand = await page.evaluate(() => navigator.clipboard.readText());
    expect(copiedCommand.replaceAll('\r\n', '\n')).toBe(
      `curl -fsSL ${SITE_ORIGIN}/install.sh | bash`
    );
    await expect(
      page.locator('#install').getByRole('link', { name: 'Read install.sh' })
    ).toHaveAttribute('href', '/install.sh');
    await expect(page.getByRole('link', { name: 'GitHub releases' })).toHaveAttribute(
      'href',
      'https://github.com/omg-cli/omg/releases'
    );
    await expect(page.locator('#install')).not.toContainText('yay -S');
    await expect(page.locator('#install')).not.toContainText('cargo install');
  });

  for (const failure of ['unavailable', 'denied'] as const) {
    test(`keeps installation commands available when the clipboard is ${failure}`, async ({
      page,
    }) => {
      await page.addInitScript(mode => {
        Object.defineProperty(navigator, 'clipboard', {
          value:
            mode === 'unavailable'
              ? undefined
              : {
                  writeText: () =>
                    Promise.reject(new DOMException('Clipboard denied', 'NotAllowedError')),
                },
          configurable: true,
        });
      }, failure);
      await page.goto('/#install', { waitUntil: 'networkidle' });
      const copy = page.getByRole('button', { name: 'Copy install command', exact: true });
      await copy.click();
      await expect(page.getByRole('status')).toHaveText(
        'Could not copy. Select and copy the install command above.'
      );
      await expect(page.locator('#install pre code')).toContainText(
        `curl -fsSL ${SITE_ORIGIN}/install.sh | bash`
      );
      await expect(copy).toBeEnabled();
    });
  }

  test('does not expose homepage checkout or promotional offer actions', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    for (const action of ['startCheckout', 'claimOffer']) {
      const response = await page.request.post(`/?/${action}`, {
        headers: { Origin: new URL(page.url()).origin },
        form: { offer: 'pro', email: 'nobody@example.invalid' },
      });
      expect(response.status()).toBe(405);
    }
  });

  test('opens reviewed release notes from the docs without overwhelming the page', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/docs/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('link', { name: 'release v0.2.1' })).toHaveAttribute(
      'href',
      'https://github.com/omg-cli/omg/releases/tag/v0.2.1'
    );
    await page.getByRole('link', { name: 'Browse project updates' }).click();
    await expect(page).toHaveURL(/\/updates\/$/);
    await page.waitForLoadState('load');
    await expect(page.getByRole('heading', { name: 'Release notes', exact: true })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${SITE_ORIGIN}/updates/`
    );
    await expect(page.locator('.updates-shell details').first()).toHaveAttribute('open', '');
    const olderReleaseData = RELEASE_NOTES.at(1);
    if (olderReleaseData === undefined) {
      throw new Error('Release note navigation requires an older release');
    }
    const olderRelease = page.locator('.updates-shell details').nth(1);
    const notesLink = olderRelease.getByRole('link', {
      name: `Full ${olderReleaseData.version} release notes`,
    });
    await expect(notesLink).not.toBeVisible();
    await olderRelease.locator('summary').focus();
    await olderRelease.locator('summary').press('Enter');
    await expect(notesLink).toBeVisible();
    await expect(notesLink).toHaveAttribute(
      'href',
      `https://github.com/omg-cli/omg/releases/tag/${olderReleaseData.version}`
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    const sitemap = await page.request.get('/sitemap.xml');
    expect(await sitemap.text()).toContain(`${SITE_ORIGIN}/updates/`);
  });

  test('publishes canonical crawl and sharing metadata', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await expect(page).toHaveTitle('OMG — Package & Runtime Manager for Linux and macOS');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE_ORIGIN}/`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'index, follow, max-image-preview:large'
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      `${SITE_ORIGIN}/og/omg-social-20261118.png`
    );
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute(
      'content',
      '1200'
    );
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute(
      'content',
      '630'
    );
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'en_US');

    const structuredDataText = await page
      .locator('script[type="application/ld+json"]')
      .evaluate(node => node.textContent ?? '');
    expect(structuredDataText).toContain(`${SITE_ORIGIN}/install.sh`);
    expect(structuredDataText).toContain('"isAccessibleForFree":true');
    const structuredData = decodeHomeStructuredData(structuredDataText);
    expect(
      structuredData['@graph'].find(entry => entry['@type'] === 'SoftwareApplication')?.offers
    ).toEqual({ '@type': 'Offer', price: '0', priceCurrency: 'USD' });
    await expect(page.getByText('Simulated Arch Linux', { exact: true })).toBeVisible();
    expect(() => JSON.parse(structuredDataText)).not.toThrow();

    const socialImage = await page.request.get('/og/omg-social-20261118.png');
    expect(socialImage.ok()).toBe(true);
    expect(socialImage.headers()['content-type']).toBe('image/png');
  });

  test('keeps the complete home surface reachable on a compact viewport', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await expect(
      page.getByRole('heading', {
        name: /One command\./,
        level: 1,
      })
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Same command, native backend' })).toBeVisible();
    await expect(page.getByText('Package search benchmarks', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Install OMG' })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
        )
      )
      .toBe(true);
  });

  test('renders the documentation entry surface and public sitemap', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/docs/', { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { name: 'OMG documentation' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Install OMG' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Switch Node.js versions/ })).toHaveAttribute(
      'href',
      '/docs/getting-started/#select-a-runtime'
    );
    await expect(page.getByRole('link', { name: /Check environment drift/ })).toHaveAttribute(
      'href',
      '/docs/environments/#detect-drift-without-repairing-it'
    );
    await page.getByRole('link', { name: 'Try in the browser' }).click();
    await expect(page.getByRole('heading', { name: 'Try OMG' })).toBeInViewport();
    await expect(page.getByRole('textbox', { name: 'Terminal command' })).toBeInViewport();
    await page.goBack();
    for (const topicSlug of [
      'installation',
      'cli',
      'configuration',
      'runtimes',
      'workflows',
      'security',
      'troubleshooting',
      'architecture',
    ]) {
      await expect(page.locator(`#reference a[href="/docs/${topicSlug}/"]`)).toBeVisible();
    }
    await expect(page.getByRole('link', { name: /CLI reference/ })).toHaveAttribute(
      'href',
      '/docs/cli/'
    );
    await expect(
      page.getByRole('link', { name: 'Download release binaries on GitHub' })
    ).toHaveAttribute('href', 'https://github.com/omg-cli/omg/releases');
    await expect(page.locator('main')).not.toContainText('yay -S');
    await expect(page.locator('main')).not.toContainText('cargo install');

    const sitemap = await page.request.get('/sitemap.xml');
    const sitemapText = await sitemap.text();
    expect(sitemap.ok()).toBe(true);
    expect(sitemapText).toContain(`<loc>${SITE_ORIGIN}/docs/</loc>`);
    for (const topicSlug of ['installation', 'cli', 'architecture']) {
      expect(sitemapText).toContain(`<loc>${SITE_ORIGIN}/docs/${topicSlug}/</loc>`);
    }
    expect(sitemapText).toContain(`<lastmod>${docsTopicMeta('cli').source.reviewedAt}</lastmod>`);
    expect(sitemapText).not.toContain('<changefreq>');
    expect(sitemapText).not.toContain('<priority>');
    expect(sitemapText).not.toContain(`${SITE_ORIGIN}/dashboard`);
    expect(sitemapText).toContain(`<loc>${SITE_ORIGIN}/docs/getting-started/</loc>`);
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
        )
      )
      .toBe(true);
  });

  test('renders the native CLI reference topic with valid provenance metadata', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/docs/cli/', { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { name: 'CLI reference', level: 1 })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${SITE_ORIGIN}/docs/cli/`
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      'CLI reference - OMG Package Manager'
    );
    await page.locator('.mobile-topics summary').click();
    await expect(
      page.getByRole('navigation', { name: 'Documentation topics' }).locator('a[href="/docs/cli/"]')
    ).toHaveAttribute('aria-current', 'page');

    const breadcrumbText = await page
      .locator('script[type="application/ld+json"]')
      .evaluate(node => node.textContent ?? '');
    const structuredData = decodeDocsTopicStructuredData(breadcrumbText);
    const breadcrumb = structuredData['@graph'].find(node => node['@type'] === 'BreadcrumbList');
    const article = structuredData['@graph'].find(node => node['@type'] === 'TechArticle');
    const cliTopic = docsTopicMeta('cli');
    expect(breadcrumb?.itemListElement?.map(item => item.name)).toEqual([
      'Home',
      'Docs',
      'CLI reference',
    ]);
    expect(article?.headline).toBe('CLI reference');
    expect(article?.dateModified).toBe(cliTopic.source.reviewedAt);

    await expect(page.getByRole('link', { name: /omg-cli\/omg\/docs\/cli\.md/ })).toHaveAttribute(
      'href',
      docsSourceHref(cliTopic.source)
    );

    await page
      .getByRole('navigation', { name: 'Documentation topics' })
      .getByRole('link', { name: 'Installation' })
      .click();
    await expect(page).toHaveURL(/\/docs\/installation\/?$/);
    await expect(page.getByRole('heading', { name: 'Installing OMG', level: 1 })).toBeVisible();
    await expect(page.locator('main')).not.toContainText('Rosetta 2');
    await expect(page.getByText('omg completions zsh', { exact: true })).toBeVisible();

    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
        )
      )
      .toBe(true);
  });

  test('emits one anonymous analytics batch without a browser privacy signal', async ({ page }) => {
    let analyticsRequests = 0;
    page.on('request', request => {
      if (new URL(request.url()).pathname === '/api/analytics/site/') {
        analyticsRequests += 1;
      }
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    await page
      .getByRole('navigation', { name: 'Homepage introduction' })
      .getByRole('link', { name: 'Install OMG', exact: true })
      .click();
    await page.waitForTimeout(3_500);

    expect(analyticsRequests).toBeGreaterThan(0);
  });

  for (const preference of ['globalPrivacyControl', 'doNotTrack'] as const) {
    test(`honors ${preference} before analytics begins`, async ({ page }) => {
      let analyticsRequests = 0;
      page.on('request', request => {
        if (new URL(request.url()).pathname === '/api/analytics/site/') {
          analyticsRequests += 1;
        }
      });
      await page.addInitScript(
        ({ key, value }) => {
          Object.defineProperty(globalThis.navigator, key, { configurable: true, value });
        },
        { key: preference, value: preference === 'globalPrivacyControl' ? true : '1' }
      );

      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(500);
      await page
        .getByRole('navigation', { name: 'Homepage introduction' })
        .getByRole('link', { name: 'Install OMG', exact: true })
        .click();
      await page.waitForTimeout(3_500);

      expect(analyticsRequests).toBe(0);
    });
  }

  test('keeps document vitals on the initial page across client navigation', async ({ page }) => {
    const reports: Array<ReturnType<typeof decodeTimingBatch>['events'][number]> = [];
    await page.route('**/api/analytics/site/', async route => {
      reports.push(...decodeTimingBatch(route.request().postData() ?? '').events);
      await route.fulfill({ status: 204 });
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    const originalDocument = await page.evaluate(() => performance.timeOrigin);
    await page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('link', { name: 'Docs', exact: true })
      .click();
    await expect(page).toHaveURL(/\/docs\/$/);
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(originalDocument);
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await expect
      .poll(() => reports.filter(event => event.event_type === 'web_vitals').length)
      .toBe(1);
    const initialView = reports.find(
      event => event.event_type === 'pageview' && event.properties.path === '/'
    );
    const vitals = reports.find(event => event.event_type === 'web_vitals');
    expect(initialView).toBeDefined();
    expect(vitals?.properties.path).toBe('/');
    expect(vitals?.properties.pv_id).toBe(initialView?.properties.pv_id);
    expect(vitals?.properties.ttfb).toBeGreaterThanOrEqual(0);

    await page
      .getByRole('navigation', { name: 'Footer navigation' })
      .getByRole('link', { name: 'Privacy', exact: true })
      .click();
    await expect(page).toHaveURL(/\/privacy\/$/);
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await expect
      .poll(() =>
        reports.some(
          event => event.event_type === 'pageview' && event.properties.path === '/privacy/'
        )
      )
      .toBe(true);
    expect(reports.filter(event => event.event_type === 'web_vitals')).toHaveLength(1);
  });

  test('reports TTFB from the native browser navigation entry', async ({ page }) => {
    const metrics: Array<number | undefined> = [];
    await page.route('**/api/analytics/site/', async route => {
      const batch = decodeTimingBatch(route.request().postData() ?? '');
      for (const event of batch.events) {
        if (event.event_type === 'web_vitals') metrics.push(event.properties.ttfb);
      }
      await route.fulfill({ status: 204 });
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    const expectedTtfb = await page.evaluate(() => {
      const entry = performance.getEntriesByType('navigation')[0];
      if (!(entry instanceof PerformanceNavigationTiming))
        throw new Error('Missing navigation timing');
      return entry.responseStart - entry.startTime;
    });
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await expect.poll(() => metrics.length).toBe(1);
    expect(metrics[0]).toBe(expectedTtfb);
  });

  test('recovers from a missing page through clear same-site links', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist', {
      waitUntil: 'domcontentloaded',
    });
    expect(response?.status()).toBe(404);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    const recovery = page.getByRole('navigation', { name: 'Recovery links' });
    await expect(recovery.getByRole('link', { name: 'Back to home', exact: true })).toHaveAttribute(
      'href',
      '/'
    );
    await recovery.getByRole('link', { name: 'Read the docs', exact: true }).click();
    await expect(page).toHaveURL(/\/docs\/$/);
    await expect(page.getByRole('heading', { name: 'OMG documentation' })).toBeVisible();
  });

  test('renders legal pages and the crawler policy', async ({ page }) => {
    const privacyResponse = await page.goto('/privacy/', { waitUntil: 'domcontentloaded' });
    expect(privacyResponse?.ok()).toBe(true);
    await expect(page.getByRole('heading', { name: 'Privacy policy' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Data retention' })).toBeVisible();
    await expect(page.getByText('Version 2.1 / Last updated September 1, 2026')).toBeVisible();
    await expect(page.getByText('Website analytics:', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Global Privacy Control and browser Do Not Track prevent public analytics')
    ).toBeVisible();
    await expect(page.getByText('request a portable copy from support')).toBeVisible();
    await expect(
      page.getByText('export your data as JSON from the dashboard settings')
    ).toHaveCount(0);
    await expect(page.getByText('POST /api/privacy/')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${SITE_ORIGIN}/privacy/`
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      'Privacy Policy - OMG Package Manager'
    );

    const termsResponse = await page.goto('/terms/', { waitUntil: 'domcontentloaded' });
    expect(termsResponse?.ok()).toBe(true);
    await expect(page.getByRole('heading', { name: 'Terms of service' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '3. Acceptable use' })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${SITE_ORIGIN}/terms/`
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      'Terms of Service - OMG Package Manager'
    );

    const robotsResponse = await page.request.get('/robots.txt');
    expect(robotsResponse.ok()).toBe(true);
    const robots = await robotsResponse.text();
    expect(robots).toContain('Disallow: /dashboard');
    expect(robots).toContain('Disallow: /admin');
    expect(robots).toContain(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`);
  });

  test('renders the optional-first login card with collapsed legacy email sign-in', async ({
    page,
  }) => {
    await page.goto('/login/', { waitUntil: 'networkidle' });

    const card = page.locator('.auth-card');
    await expect(card).toBeVisible();
    await expect(card.getByText('Optional account', { exact: true })).toBeVisible();
    await expect(card.getByRole('heading', { name: 'Sign in to OMG', level: 1 })).toBeVisible();
    await expect(card.locator('.auth-benefits')).toContainText('Why sign in (optional)');
    await expect(card.locator('.cli-reassurance')).toContainText(
      'OMG CLI works without an account'
    );
    await expect(card.getByRole('button', { name: 'Continue with GitHub' })).toBeVisible();
    await expect(card.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/signup/'
    );

    const legacy = card.locator('.legacy-disclosure');
    await expect(legacy).not.toHaveAttribute('open', '');
    await expect(card.getByLabel(AUTH_FIELDS.emailLabel)).toBeHidden();
    await legacy.locator('summary').click();
    await expect(legacy).toHaveAttribute('open', '');
    await expect(card.getByLabel(AUTH_FIELDS.emailLabel)).toBeVisible();
    await expect(card.getByLabel(AUTH_FIELDS.passwordLabel)).toBeVisible();
    await expect(card.getByRole('button', { name: AUTH_FIELDS.signInButton })).toBeVisible();
  });
});

test.describe('deployed Svelte authorization surfaces', () => {
  test.skip(externalBaseUrl === undefined, 'E2E_BASE_URL is required for bound authentication');

  test('redirects protected account and admin pages to login', async ({ page }) => {
    await page.goto('/dashboard/', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/login\/?$/);

    await page.goto('/admin/', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/login\/?$/);
    await expect(page.getByRole('heading', { name: 'Sign in to OMG' })).toBeVisible();
  });

  test('renders the complete login entry surface', async ({ page }) => {
    await page.goto('/login/', { waitUntil: 'networkidle' });

    await expect(page.locator('.auth-card')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue with GitHub' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/signup/'
    );
    await page.locator('.legacy-disclosure summary').click();
    await expect(page.getByLabel(AUTH_FIELDS.emailLabel)).toBeVisible();
    await expect(page.getByLabel(AUTH_FIELDS.passwordLabel)).toBeVisible();
  });

  test('rejects invalid credentials without revealing account existence', async ({ page }) => {
    await page.goto('/login/', { waitUntil: 'networkidle' });
    await page.locator('.legacy-disclosure summary').click();
    await page.getByLabel(AUTH_FIELDS.emailLabel).fill('e2e-invalid@example.com');
    await page.getByLabel(AUTH_FIELDS.passwordLabel).fill('definitely-not-the-password');
    await page.getByRole('button', { name: AUTH_FIELDS.signInButton }).click();

    await expect(page.getByText(/invalid email or password|login failed/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login\/?$/);
  });
});
