import { describe, expect, it } from 'vitest';
import {
  buildHreflangs,
  detectLocaleFromPath,
  isLocalizablePath,
  localizePath,
  NON_DEFAULT_LOCALE_CODES,
  stripLocalePrefix,
  switchLocalePath,
} from './locales';
import { localizeHtmlDocument } from './localize-html.server';

describe('full-site 10-language i18n routing and HTML localization', () => {
  it('supports all 9 non-default locales and strips/localizes paths cleanly', () => {
    expect(NON_DEFAULT_LOCALE_CODES).toHaveLength(9);
    expect(detectLocaleFromPath('/ja/docs/cli/')).toBe('ja');
    expect(detectLocaleFromPath('/pt-br/compare/omg-vs-mise/')).toBe('pt-br');
    expect(detectLocaleFromPath('/docs/cli/')).toBeNull();

    expect(stripLocalePrefix('/ja/')).toBe('/');
    expect(stripLocalePrefix('/ja/docs/cli/')).toBe('/docs/cli/');
    expect(stripLocalePrefix('/docs/cli/')).toBe('/docs/cli/');

    expect(isLocalizablePath('/')).toBe(true);
    expect(isLocalizablePath('/docs/cli/')).toBe(true);
    expect(isLocalizablePath('/runtimes/deno/')).toBe(true);
    expect(isLocalizablePath('/admin/')).toBe(false);
    expect(isLocalizablePath('/dashboard/')).toBe(false);
    expect(isLocalizablePath('/api/auth/session')).toBe(false);
    expect(isLocalizablePath('/login/')).toBe(false);
    expect(isLocalizablePath('/signup/')).toBe(false);
    expect(isLocalizablePath('/markdown/docs/cli/')).toBe(false);
    expect(isLocalizablePath('/install.sh')).toBe(false);
    expect(isLocalizablePath('/ja/')).toBe(false);

    expect(localizePath('/docs/cli/#flags', 'de')).toBe('/de/docs/cli/#flags');
    expect(localizePath('/#install', 'ja')).toBe('/ja/#install');
    expect(localizePath('/dashboard/', 'ja')).toBe('/dashboard/');
    expect(localizePath('/markdown/docs/cli/', 'ja')).toBe('/markdown/docs/cli/');
    expect(localizePath('https://github.com/omg-cli/omg', 'ja')).toBe(
      'https://github.com/omg-cli/omg'
    );

    expect(switchLocalePath('/ja/docs/cli/', 'de')).toBe('/de/docs/cli/');
    expect(switchLocalePath('/ja/docs/cli/', 'en')).toBe('/docs/cli/');
    expect(switchLocalePath('/dashboard/', 'fr')).toBe('/fr/');
    expect(buildHreflangs('/docs/cli/')).toHaveLength(11);
  });

  it('localizes SSR HTML while preserving Svelte comments, scripts, terminal commands, and translate=no', () => {
    const html = `<!doctype html>
<html lang="en">
<head>
  <title>OMG — Package &amp; Runtime Manager for Linux and macOS</title>
  <meta name="description" content="Manage system packages and language versions with OMG. Supports JavaScript, Python, Go, Rust, Ruby, Java, Zig, Erlang, PHP, and Swift." />
  <meta property="og:title" content="OMG — Package &amp; Runtime Manager for Linux and macOS" />
  <link rel="stylesheet" href="/_app/immutable/app.css" />
  <script>const x = "Read the docs";</script>
</head>
<body>
  <!--[--><nav><a href="/docs/" aria-label="Read the docs">Read the docs</a><a href="/dashboard/">Account</a></nav><!--]-->
  <form action="/docs/search/"><input placeholder="Search documentation" /></form>
  <p>3 &times; faster</p>
  <omg-terminal>
    <p class="echo">$ omg use node 22</p>
    <button data-command="omg doctor">omg doctor</button>
    <input placeholder="omg audit" />
  </omg-terminal>
  <div translate="no">Read the docs</div>
  <div class="command-chip">Read the docs</div>
</body>
</html>`;

    const localized = localizeHtmlDocument(html, 'de', {
      'Read the docs': 'Dokumentation lesen',
      Account: 'Konto',
      'Search documentation': 'Dokumentation durchsuchen',
      '3 × faster': '3 × schneller',
      '$ omg use node 22': '$ omg verwenden Knoten 22',
      'omg doctor': 'omg Arzt',
      'omg audit': 'omg Prüfung',
    });

    expect(localized).toContain('<html lang="de">');
    expect(localized).toContain(
      '<title>OMG — Paket- &amp; Runtime-Manager für Linux, WSL2 und macOS</title>'
    );
    expect(localized).toContain('property="og:title" content="OMG — Paket- &amp; Runtime-Manager');
    expect(localized).toContain('<!--[-->');
    expect(localized).toContain('<!--]-->');
    expect(localized).toContain('<script>const x = "Read the docs";</script>');
    expect(localized).toContain('href="/de/docs/"');
    expect(localized).toContain('aria-label="Dokumentation lesen"');
    expect(localized).toContain('>Dokumentation lesen</a>');
    expect(localized).toContain('href="/dashboard/"');
    expect(localized).toContain('action="/de/docs/search/"');
    expect(localized).toContain('placeholder="Dokumentation durchsuchen"');
    expect(localized).toContain('<p>3 × schneller</p>');
    expect(localized).toContain('<p class="echo">$ omg use node 22</p>');
    expect(localized).toContain('>omg doctor</button>');
    expect(localized).toContain('placeholder="omg audit"');
    expect(localized).toContain('<div translate="no">Read the docs</div>');
    expect(localized).toContain('<div class="command-chip">Read the docs</div>');
  });
});
