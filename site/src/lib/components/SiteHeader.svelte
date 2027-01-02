<script lang="ts">
  import { SECURITY_ORIGIN } from '../../../../shared/public-site';
  import BrandMark from './BrandMark.svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import {
    detectLocaleFromPath,
    localizePath,
    stripLocalePrefix,
    SUPPORTED_LOCALES,
    switchLocalePath,
    type LocaleCode,
  } from '../i18n/locales';
  import Icon from './Icon.svelte';
  import ThemeToggle from './ThemeToggle.svelte';

  const activeLocale = $derived(detectLocaleFromPath(page.url.pathname));
  const activeLocaleCode = $derived<LocaleCode>(activeLocale ?? 'en');
  const basePathname = $derived(stripLocalePrefix(page.url.pathname));

  function handleLocaleChange(event: Event): void {
    const select = event.currentTarget;
    if (!(select instanceof HTMLSelectElement)) return;
    const nextLocale = SUPPORTED_LOCALES.find(item => item.code === select.value)?.code;
    if (!nextLocale) return;
    const target = `${switchLocalePath(page.url.pathname, nextLocale)}${page.url.search}${page.url.hash}`;
    const current = `${page.url.pathname}${page.url.search}${page.url.hash}`;
    closeMenu();
    if (current !== target) {
      void goto(target);
    }
  }

  let mobileMenu: HTMLDetailsElement | undefined;

  function closeMenu(): void {
    mobileMenu?.removeAttribute('open');
  }

  function handleWindowKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && mobileMenu?.open) {
      mobileMenu.open = false;
      mobileMenu.querySelector('summary')?.focus();
    }
  }

  function handleWindowClick(event: MouseEvent): void {
    if (mobileMenu?.open && event.target instanceof Node && !mobileMenu.contains(event.target)) {
      mobileMenu.open = false;
    }
  }

  const links: ReadonlyArray<{ href: string; label: string; external?: boolean }> = [
    { href: '/runtimes/', label: 'Runtimes' },
    { href: '/guides/', label: 'Guides' },
    { href: '/compare/', label: 'Comparisons' },
    { href: '/docs/', label: 'Docs' },
    { href: '/updates/', label: 'Updates' },
    { href: SECURITY_ORIGIN, label: 'Security', external: true },
  ];
</script>

<svelte:window onkeydown={handleWindowKeydown} onclick={handleWindowClick} />

<header class="site-header">
  <nav class="header-shell" aria-label="Primary navigation">
    <a class="brand" href={localizePath('/', activeLocale)} aria-label="OMG Package Manager home">
      <BrandMark />
    </a>

    <div class="primary-nav">
      <ul class="primary-links">
        {#each links as link (link.href)}
          <li>
            <a
              href={link.external ? link.href : localizePath(link.href, activeLocale)}
              rel={link.external ? 'noopener noreferrer' : undefined}
              aria-current={!link.external && basePathname.startsWith(link.href)
                ? 'page'
                : undefined}
            >
              {link.label}{#if link.external}<span class="ext-mark" aria-hidden="true">↗</span><span
                  class="sr-only"
                >
                  (external site)</span
                >{/if}
            </a>
          </li>
        {/each}
        <li>
          <a href="https://github.com/omg-cli/omg/" target="_blank" rel="noopener noreferrer">
            GitHub<span class="sr-only"> (opens in new tab)</span>
          </a>
        </li>
      </ul>
    </div>

    <details class="mobile-menu" bind:this={mobileMenu}>
      <summary>Menu</summary>
      <ul>
        {#each links as link (link.href)}
          <li>
            <a
              href={link.external ? link.href : localizePath(link.href, activeLocale)}
              rel={link.external ? 'noopener noreferrer' : undefined}
              aria-current={!link.external && basePathname.startsWith(link.href)
                ? 'page'
                : undefined}
              onclick={closeMenu}
            >
              {link.label}{#if link.external}<span class="ext-mark" aria-hidden="true">↗</span><span
                  class="sr-only"
                >
                  (external site)</span
                >{/if}
            </a>
          </li>
        {/each}
        <li><a href="/dashboard/" onclick={closeMenu}>Account</a></li>
        <li>
          <a
            href="https://github.com/omg-cli/omg/"
            target="_blank"
            rel="noopener noreferrer"
            onclick={closeMenu}
          >
            GitHub<span class="sr-only"> (opens in new tab)</span>
          </a>
        </li>
        <li class="mobile-theme"><ThemeToggle showLabel /></li>
        <li class="mobile-lang">
          <label class="sr-only" for="mobile-lang-select">Language</label>
          <select
            id="mobile-lang-select"
            class="lang-select"
            value={activeLocaleCode}
            onchange={handleLocaleChange}
            aria-label="Language"
          >
            {#each SUPPORTED_LOCALES as locale (locale.code)}
              <option value={locale.code}>{locale.shortLabel}</option>
            {/each}
          </select>
        </li>
      </ul>
    </details>

    <div class="account-actions">
      <label class="sr-only" for="desktop-lang-select">Language</label>
      <select
        id="desktop-lang-select"
        class="lang-select desktop-lang"
        value={activeLocaleCode}
        onchange={handleLocaleChange}
        aria-label="Language"
      >
        {#each SUPPORTED_LOCALES as locale (locale.code)}
          <option value={locale.code}>{locale.shortLabel}</option>
        {/each}
      </select>
      <div class="desktop-theme"><ThemeToggle showLabel /></div>
      <a
        class="account-link"
        href="/dashboard/"
        aria-current={basePathname.startsWith('/dashboard') ? 'page' : undefined}>Account</a
      >
      <a class="primary-action" href={localizePath('/#install', activeLocale)}
        >Install OMG <Icon name="down" size={15} /></a
      >
    </div>
  </nav>
</header>

<style>
  .lang-select {
    min-height: 2.25rem;
    padding: 0.35rem 0.55rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius-control, 2px);
    background: var(--panel, var(--paper-raised));
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.76rem;
    cursor: pointer;
  }
  .mobile-lang {
    padding: 0.4rem 0.6rem;
  }
  .site-header {
    position: sticky;
    top: 0;
    z-index: 30;
    border-bottom: 1px solid var(--rule);
    background: color-mix(in oklab, var(--paper) 90%, transparent);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
  }
  .header-shell {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    width: var(--site-width);
    min-height: 4.5rem;
    margin: 0 auto;
    gap: 1.5rem;
  }
  .brand,
  .primary-links a,
  .account-link,
  .primary-action {
    display: flex;
    min-height: 2.75rem;
    align-items: center;
    text-decoration: none;
  }
  .brand {
    align-self: center;
  }
  .primary-nav {
    min-width: 0;
    height: 100%;
  }
  .primary-links {
    display: flex;
    height: 100%;
    align-items: center;
    gap: 1.25rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .primary-links a {
    gap: 0.2rem;
    color: var(--ink);
    font-size: 0.9rem;
    font-weight: 540;
    white-space: nowrap;
    transition: color 0.14s ease;
  }
  .ext-mark {
    color: var(--ink-muted);
    font-size: 0.8em;
    line-height: 1;
  }
  .primary-links a:hover,
  .primary-links a[aria-current='page'] {
    color: var(--signal);
  }
  .primary-links a:hover .ext-mark {
    color: var(--signal);
  }
  .primary-links a[aria-current],
  .mobile-menu a[aria-current] {
    text-decoration: underline;
    text-underline-offset: 0.4em;
  }
  .account-actions {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }
  .account-link {
    justify-content: center;
    padding: 0.45rem 0.95rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    color: var(--ink);
    font-size: 0.875rem;
    font-weight: 580;
    white-space: nowrap;
    transition:
      border-color 0.14s ease,
      background-color 0.14s ease,
      color 0.14s ease;
  }
  .account-link:hover,
  .account-link[aria-current='page'] {
    border-color: var(--signal);
    background: var(--paper-raised);
    color: var(--ink);
  }
  .primary-action {
    gap: 0.5rem;
    justify-content: center;
    padding: 0.5rem 1rem;
    border: 1px solid var(--signal);
    border-radius: var(--radius-control, 6px);
    background: var(--signal);
    color: var(--signal-ink);
    font-size: 0.875rem;
    font-weight: 640;
    white-space: nowrap;
    transition:
      border-color 0.14s ease,
      background-color 0.14s ease,
      color 0.14s ease;
  }
  .primary-action:hover {
    border-color: var(--signal-hover);
    background: var(--signal-hover);
    color: var(--signal-ink);
  }
  .mobile-menu {
    display: none;
    align-self: center;
    font-size: 0.875rem;
  }
  .mobile-menu summary {
    white-space: nowrap;
    min-height: 2.75rem;
    padding: 0.65rem 0.5rem;
    color: var(--ink);
    font-weight: 560;
    cursor: pointer;
  }
  .mobile-menu summary:hover {
    color: var(--signal);
  }
  .mobile-menu ul {
    position: absolute;
    inset: 100% 0 auto;
    margin: 0;
    padding: 0.85rem 1rem 1rem;
    list-style: none;
    border-bottom: 1px solid var(--rule);
    background: var(--panel, var(--paper));
    box-shadow: 0 14px 28px rgb(0 0 0 / 0.22);
  }
  .mobile-menu a {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.75rem 0.875rem;
    color: var(--ink);
    border-radius: var(--radius-control, 6px);
    text-decoration: none;
  }
  .mobile-menu a:hover {
    background: var(--paper-raised);
    color: var(--signal);
  }
  .mobile-theme {
    padding: 0.5rem 0.875rem;
  }
  @media (max-width: 72rem) {
    .header-shell {
      gap: 1rem;
    }
    .primary-links {
      gap: 0.9rem;
    }
    .primary-links a {
      font-size: 0.84rem;
    }
  }
  @media (max-width: 61.99rem) {
    .header-shell {
      grid-template-columns: auto minmax(0, 1fr) auto;
      min-height: 4.25rem;
      gap: 0.75rem;
    }
    .account-link,
    .desktop-lang,
    .desktop-theme,
    .primary-nav {
      display: none;
    }
    .mobile-menu {
      display: block;
      justify-self: end;
    }
    .primary-action {
      padding-inline: 0.8rem;
      font-size: 0.8rem;
      gap: 0.4rem;
    }
  }
  @media (max-width: 24rem) {
    .header-shell {
      gap: 0.5rem;
    }
    .brand :global(.brand-mark) {
      width: 5rem;
    }
    .primary-action {
      padding-inline: 0.65rem;
      font-size: 0.75rem;
    }
  }
</style>
