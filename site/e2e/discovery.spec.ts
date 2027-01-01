import { SITE_ORIGIN } from '../../shared/public-site';
import { expect, test, type Request } from '@playwright/test';
import { Schema } from 'effect';

const decodeApiCatalog = Schema.decodeUnknownSync(
  Schema.Struct({
    linkset: Schema.Array(
      Schema.Struct({
        anchor: Schema.String,
        item: Schema.optional(Schema.Array(Schema.Struct({ href: Schema.String }))),
      })
    ),
  })
);
const decodeAgentCard = Schema.decodeUnknownSync(
  Schema.Struct({
    name: Schema.String,
    skills: Schema.Array(Schema.Struct({ id: Schema.String })),
    links: Schema.Record(Schema.String, Schema.String),
  })
);
const decodeSkillsIndex = Schema.decodeUnknownSync(
  Schema.Struct({
    skills: Schema.Array(
      Schema.Struct({
        name: Schema.String,
        path: Schema.String,
        digest: Schema.String,
      })
    ),
  })
);
const decodeSpeculationRules = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      prerender: Schema.Array(Schema.Struct({ eagerness: Schema.String })),
      prefetch: Schema.Array(Schema.Struct({ eagerness: Schema.String })),
    })
  )
);

function shouldPauseForHydration(request: Request): boolean {
  const pathname = new URL(request.url()).pathname;
  // The parser waits for theme.js. Standalone terminal controls also run before hydration.
  return (
    request.resourceType() === 'script' &&
    pathname !== '/theme.js' &&
    !pathname.startsWith('/terminal/')
  );
}

test('the local site reports an unbound healthy runtime', async ({ request }) => {
  test.skip(Boolean(process.env['E2E_BASE_URL']?.trim()), 'Local Vite contract');
  const response = await request.get('/health', { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toMatch(/^application\/json(?:;|$)/iu);
  expect(await response.json()).toMatchObject({
    runtime: 'sveltekit-alchemy',
    status: 'ok',
    version: null,
  });
});

test('one documentation URL serves a browser or a Markdown reader', async ({ request }) => {
  const path = '/docs/environments/';
  const section = 'detect-drift-without-repairing-it';
  for (const accept of ['text/html', 'text/markdown', 'text/html']) {
    const response = await request.get(path, { headers: { Accept: accept }, maxRedirects: 0 });
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain(accept);
    expect(response.headers()['vary']?.toLowerCase()).toContain('accept');
    expect(response.headers()['link']).toContain('rel="describedby"');
    expect(await response.text()).toContain(accept === 'text/html' ? '<h1' : '## Detect drift');
  }
  const alias = `/docs/environments.md?section=${section}`;
  const result = await request.get(alias, { maxRedirects: 0 });
  expect(result.status()).toBe(200);
  expect(result.headers()['content-type']).toContain('text/markdown');
  expect(await result.text()).toContain(`Canonical: https://getomg.dev${path}#${section}`);
  const web = await request.get(path);
  expect(await web.text()).toContain(`id="${section}"`);
  expect(await result.text()).toContain('## Detect drift without repairing it');
  const head = await request.head(alias);
  expect(head.status()).toBe(200);
  expect(await head.text()).toBe('');
  const missing = await request.get(`${path}?section=nonexistent`, {
    headers: { Accept: 'text/markdown' },
  });
  expect(missing.status()).toBe(404);
  expect(missing.headers()['cache-control']).toContain('no-store');
});

test('documentation and legal pages publish complete sharing metadata', async ({ page }) => {
  for (const path of ['/docs/', '/privacy/', '/terms/']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const image = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(image).toMatch(/^https:\/\//u);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      SITE_ORIGIN + path
    );
    for (const field of ['title', 'description', 'image:alt']) {
      const content = await page.locator(`meta[property="og:${field}"]`).getAttribute('content');
      expect(content?.trim()).toBeTruthy();
      await expect(page.locator(`meta[name="twitter:${field}"]`)).toHaveAttribute(
        'content',
        content ?? ''
      );
    }
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
      'content',
      image ?? ''
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image'
    );
    for (const [property, content] of [
      ['width', '1200'],
      ['height', '630'],
      ['type', 'image/png'],
    ] as const) {
      await expect(page.locator(`meta[property="og:image:${property}"]`)).toHaveAttribute(
        'content',
        content
      );
    }
  }
});

test('security headers cover dynamic and prerendered pages for GET and HEAD', async ({
  request,
}) => {
  for (const path of ['/', '/docs/installation/', '/guides/node-npm-pnpm/']) {
    for (const method of ['GET', 'HEAD']) {
      const response = await request.fetch(path, { method });
      expect(response.status(), `${method} ${path}`).toBe(200);
      const headers = response.headers();
      expect(headers['content-security-policy'], path).toContain("frame-ancestors 'none'");
      expect(headers['strict-transport-security'], path).toBe(
        'max-age=31536000; includeSubDomains; preload'
      );
      expect(headers['x-content-type-options'], path).toBe('nosniff');
      expect(headers['x-frame-options'], path).toBe('DENY');
      expect(headers['referrer-policy'], path).toBe('strict-origin-when-cross-origin');
      expect(headers['permissions-policy'], path).toBe('geolocation=(), microphone=(), camera=()');
      expect(headers['cross-origin-opener-policy'], path).toBe('same-origin');
    }
  }
});

test('desktop header links align vertically with the brand and account actions', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1118, height: 960 });
  await page.goto('/');
  const centerY = async (selector: string) => {
    const box = await page.locator(selector).first().boundingBox();
    expect(box, `${selector} should be visible`).not.toBeNull();
    return box!.y + box!.height / 2;
  };
  const brandCenter = await centerY('.brand');
  const accountCenter = await centerY('.account-link');
  for (const link of await page.locator('.primary-links a').all()) {
    const box = await link.boundingBox();
    expect(box).not.toBeNull();
    const linkCenter = box!.y + box!.height / 2;
    expect(Math.abs(linkCenter - brandCenter)).toBeLessThanOrEqual(2);
    expect(Math.abs(linkCenter - accountCenter)).toBeLessThanOrEqual(2);
  }
});

test('preserves a mobile menu opened before hydration', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const scripts = Promise.withResolvers<void>();
  await page.route('**/*', async route => {
    if (shouldPauseForHydration(route.request())) await scripts.promise;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  const menu = page.locator('.mobile-menu');
  try {
    await menu.locator('summary').click();
    await expect(menu).toHaveAttribute('open', '');
  } finally {
    scripts.resolve();
  }
  await page.waitForLoadState('networkidle');
  await expect(menu).toHaveAttribute('open', '');
  await menu.getByRole('link', { name: 'Runtimes', exact: true }).click();
  await expect(page).toHaveURL(/\/runtimes\/$/);
});

test('mobile navigation reaches a runtime guide and updates canonical metadata', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.getByText('Menu', { exact: true }).click();
  const menu = page.locator('.mobile-menu');
  await expect(menu.getByRole('link', { name: 'Docs', exact: true })).toBeVisible();
  await menu.getByRole('link', { name: 'Runtimes', exact: true }).click();
  await expect(page).toHaveURL(/\/runtimes\/$/);
  await page.getByRole('link', { name: /Manage Node.js versions with OMG/ }).click();
  await expect(page).toHaveURL(/\/runtimes\/node\/$/);
  await expect(page.locator('h1')).toHaveText('Manage Node.js versions with OMG');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://getomg.dev/runtimes/node/'
  );
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    'content',
    'https://getomg.dev/runtimes/node/'
  );
  await expect(
    page.getByRole('heading', { name: 'Manage Node.js versions with OMG', exact: true })
  ).toBeInViewport();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
  await page.screenshot({ path: testInfo.outputPath('node-mobile.png') });
  await page
    .getByRole('link', { name: 'Use Node.js, npm, and pnpm with OMG', exact: true })
    .click();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://getomg.dev/guides/node-npm-pnpm/'
  );
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    'Use Node.js, npm, and pnpm with OMG - OMG'
  );
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 568 } });
  test('keeps the menu keyboard-operable and the guide readable', async ({ page }) => {
    await page.goto('/');
    const menu = page.locator('.mobile-menu');
    await menu.locator('summary').focus();
    await menu.locator('summary').press('Enter');
    await expect(menu.getByRole('link', { name: 'Runtimes', exact: true })).toBeVisible();
    await menu.getByRole('link', { name: 'Runtimes', exact: true }).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('link', { name: /Manage Node.js versions with OMG/ }).click();
    await expect(page.locator('h1')).toHaveText('Manage Node.js versions with OMG');
    await expect(page.getByText('omg use node lts', { exact: false }).first()).toBeVisible();
  });
});

test('public sitemap, raw HTML and Markdown agree on published guides', async ({ request }) => {
  const sitemap = await request.get('/sitemap.xml');
  const xml = await sitemap.text();
  const urls = [...xml.matchAll(/<loc>https:\/\/getomg\.dev([^<]*)<\/loc>/g)].map(
    match => match[1]!
  );
  expect(urls).toContain('/runtimes/node/');
  expect(urls).toContain('/compare/omg-vs-mise/');
  for (const path of urls.filter(candidate => /^\/(runtimes|guides|compare)\//.test(candidate))) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    expect(html.match(/<h1\b/g), path).toHaveLength(1);
    expect(html.match(/rel="canonical"/g), path).toHaveLength(1);
    expect(html, path).toContain(`href="https://getomg.dev${path}"`);
    expect(html, path).toContain('name="twitter:card"');
    expect(html, path).not.toContain('content="noindex');
  }
  const markdown = await request.get('/markdown/runtimes/node/');
  expect(markdown.status()).toBe(200);
  expect(markdown.headers()['content-type']).toContain('text/markdown');
  expect(await markdown.text()).toContain('omg use node lts');
  expect(markdown.headers()['x-robots-tag']).toContain('noindex');
  expect(markdown.headers()['content-signal']).toContain('ai-train=yes');
  const llms = await request.get('/llms.txt');
  expect(llms.status()).toBe(200);
  expect(llms.headers()['content-type']).toContain('text/plain');
  expect(llms.headers()['x-robots-tag']).toContain('noindex');
  expect(await llms.text()).toContain('/markdown/runtimes/node/');
  const missing = await request.get('/runtimes/not-a-runtime/');
  expect(missing.status()).toBe(404);
  expect((await request.get('/guides/node/')).status()).toBe(404);
});

test('bleeding-edge agent discovery and speculation rules endpoints publish valid contracts', async ({
  request,
}) => {
  const apiCatalog = await request.get('/.well-known/api-catalog');
  expect(apiCatalog.status()).toBe(200);
  const catalogJson = decodeApiCatalog(await apiCatalog.json());
  const rootItems = catalogJson.linkset.find(entry => entry.anchor === `${SITE_ORIGIN}/`)?.item;
  expect(rootItems?.map(item => item.href)).toEqual(
    expect.arrayContaining([
      `${SITE_ORIGIN}/mcp`,
      `${SITE_ORIGIN}/docs/manifest.json`,
      `${SITE_ORIGIN}/llms.txt`,
    ])
  );

  const serverCard = await request.get('/.well-known/mcp/server-card.json');
  expect(serverCard.status()).toBe(200);
  expect(await serverCard.json()).toMatchObject({
    name: 'OMG documentation',
    endpoint: `${SITE_ORIGIN}/mcp`,
    transport: {
      type: 'streamable-http',
      endpoint: `${SITE_ORIGIN}/mcp`,
    },
    authentication: {
      required: false,
    },
  });

  const agentCard = await request.get('/.well-known/agent-card.json');
  expect(agentCard.status()).toBe(200);
  const agentCardJson = decodeAgentCard(await agentCard.json());
  expect(agentCardJson.name).toContain('OMG Package Manager');
  expect(agentCardJson.skills.map(skill => skill.id)).toEqual(
    expect.arrayContaining(['search-docs', 'read-docs-markdown', 'install-omg'])
  );
  expect(agentCardJson.links).toMatchObject({
    mcp: `${SITE_ORIGIN}/mcp`,
    apiCatalog: `${SITE_ORIGIN}/.well-known/api-catalog`,
    mcpServerCard: `${SITE_ORIGIN}/.well-known/mcp/server-card.json`,
    agentSkills: `${SITE_ORIGIN}/.well-known/agent-skills/index.json`,
  });

  const skillsIndex = await request.get('/.well-known/agent-skills/index.json');
  expect(skillsIndex.status()).toBe(200);
  const skillsJson = decodeSkillsIndex(await skillsIndex.json());
  const omgSkill = skillsJson.skills.find(skill => skill.name === 'omg-cli');
  expect(omgSkill).toBeDefined();
  expect(omgSkill?.digest).toMatch(/^sha256:[0-9a-f]{64}$/u);
  const skillMarkdown = await request.get(omgSkill?.path ?? '');
  expect(skillMarkdown.status()).toBe(200);
  expect(await skillMarkdown.text()).toContain('omg');

  const speculation = await request.get('/speculation-rules.json');
  expect(speculation.status()).toBe(200);
  expect(speculation.headers()['content-type']).toContain('application/speculationrules+json');
  const rulesText = await speculation.text();
  const rulesJson = decodeSpeculationRules(rulesText);
  expect(rulesJson.prerender[0]?.eagerness).toBe('conservative');
  expect(rulesJson.prefetch[0]?.eagerness).toBe('moderate');
  for (const excluded of ['/admin/*', '/dashboard/*', '/login/*', '/api/*', '/mcp']) {
    expect(rulesText).toContain(excluded);
  }
});

test('terminal commands change the environment in one visit', async ({ page }) => {
  await page.goto('/');
  const input = page.getByRole('textbox', { name: 'Terminal command' });
  const log = page.getByRole('log', { name: 'Terminal output' });
  const respond = page.getByRole('textbox', { name: 'Installation response' });
  const enter = async (command: string) => {
    await input.fill(command);
    await input.press('Enter');
  };
  await expect(input).toHaveValue('');
  await expect(log).toContainText('omg install ripgrep');
  await expect(log).toContainText('omg use node 22');
  await page.getByText('All commands', { exact: true }).click();
  await page.getByRole('button', { name: 'omg install ripgrep', exact: true }).click();
  await expect(input).toHaveValue('omg install ripgrep');
  await input.press('Enter');
  await expect(respond).toBeFocused();
  await respond.press('Enter');
  await expect(log).toContainText('Installation cancelled');
  await enter('omg install ripgrep');
  await respond.fill('y');
  await respond.press('Enter');
  await expect(log).toContainText('1 package installed');
  await enter('omg info ripgrep');
  await expect(log).toContainText('Installed: yes');
  await enter('omg env check');
  await expect(log).toContainText('Extra Packages (not in lockfile):');
  await enter('omg env capture');
  await enter('omg env check');
  await expect(log).toContainText('Environment is in sync');
  await enter('omg use node 22');
  await expect(log).toContainText('Now using Node.js 22.23.5');
  await expect(page.locator('[data-status-node]')).toHaveText('node 22.23.5');
  await enter('node --version');
  await expect(log).toContainText('v22.23.5');
  await input.press('ArrowUp');
  await expect(input).toHaveValue('node --version');
  await input.press('ArrowDown');
  await expect(input).toHaveValue('');
  await page.locator('.quick-bar').getByRole('button', { name: 'Doctor', exact: true }).click();
  await expect(log).toContainText('$ omg doctor');
  await page.locator('button[data-reset]').click();
  await expect(page.locator('[data-status-node]')).toHaveText('node 20.20.2');
});

test('the terminal accepts commands before the app hydrates and keeps them through hydration', async ({
  page,
}) => {
  const { promise: paused, resolve: resume } = Promise.withResolvers<void>();
  await page.route('**/*', async route => {
    if (shouldPauseForHydration(route.request())) await paused;
    await route.continue();
  });
  try {
    await page.goto('/', { waitUntil: 'commit' });
    const input = page.getByRole('textbox', { name: 'Terminal command' });
    await input.fill('omg use node 22');
    await input.press('Enter');
    await expect(page.getByRole('log')).toContainText('Now using Node.js 22.23.5');
    resume();
    await page.waitForLoadState('networkidle');
    await input.fill('node --version');
    await input.press('Enter');
    await expect(page.getByRole('log')).toContainText('v22.23.5');
    await expect(page.getByRole('log')).toContainText('Now using Node.js 22.23.5');
  } finally {
    resume();
  }
});

test('the Arch search picker opens package details and dismisses with Escape', async ({ page }) => {
  await page.goto('/');
  const input = page.getByRole('textbox', { name: 'Terminal command' });
  const log = page.getByRole('log', { name: 'Terminal output' });
  await input.fill('omg search ripgrep --no-aur');
  await input.press('Enter');
  const picker = page.getByRole('listbox', { name: 'Select a package for details' });
  await expect(picker).toBeFocused();
  await picker.press('ArrowDown');
  await expect(picker.getByRole('option', { selected: true })).toContainText('ripgrep-all');
  await picker.press('Enter');
  await expect(log).toContainText('Name: ripgrep-all');
  await expect(input).toBeFocused();
  await input.fill('omg search ripgrep');
  await input.press('Enter');
  await expect(picker.getByRole('option', { name: /^ripgrep-git / })).toBeVisible();
  await picker.press('Escape');
  await expect(picker).toHaveCount(0);
  await expect(input).toBeFocused();
});

test('defaults to dark mode regardless of system preference and remembers a manual choice across pages', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(16, 16, 16)');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#101010');
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#ffffff');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'Docs', exact: true })
    .click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('theme color starts dark-first and syncs manual choices in a second tab', async ({
  page,
  context,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const color = page.locator('meta[name="theme-color"]');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(color).toHaveAttribute('content', '#101010');
  const other = await context.newPage();
  await other.goto('/');
  await other.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(color).toHaveAttribute('content', '#ffffff');
  expect(await page.evaluate(() => localStorage.getItem('omg-theme'))).toBe('light');
});

test('theme switching works when browser storage is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('the terminal prompt is in the opening mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const input = page.getByRole('textbox', { name: 'Terminal command' });
  await expect(input).toBeVisible();
  await input.fill('omg install ripgrep');
  await page.getByRole('button', { name: 'Run command' }).click();
  await page.getByRole('textbox', { name: 'Installation response' }).fill('y');
  await page.getByRole('button', { name: 'Run command' }).click();
  await expect(page.getByRole('log')).toContainText('1 package installed');
});

test('theme toggle remains reachable from the compact mobile menu', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(16, 16, 16)');
  await page.locator('.mobile-menu summary').click();
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(16, 16, 16)');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test.describe('dark mode without JavaScript', () => {
  test.use({
    javaScriptEnabled: false,
    colorScheme: 'light',
    viewport: { width: 320, height: 700 },
  });
  test('keeps the complete Arch demo readable in the default dark theme', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(16, 16, 16)');
    await expect(page.locator('.transcript')).toContainText('omg install ripgrep');
    await expect(page.getByRole('textbox', { name: 'Terminal command' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Read the command reference' })).toBeVisible();
  });
});

test('theme control works on a directly loaded prerendered documentation page', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/docs/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});
