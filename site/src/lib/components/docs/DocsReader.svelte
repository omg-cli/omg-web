<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import { DOCS_TOPICS, docsTopicHref } from '../../docs/topics';
  import { detectLocaleFromPath, localizePath, stripLocalePrefix } from '../../i18n/locales';
  import DocsSearchForm from './DocsSearchForm.svelte';
  let {
    children,
    query = '',
    searchInContent = false,
  }: {
    children: Snippet;
    query?: string;
    searchInContent?: boolean;
  } = $props();
  const activeLocale = $derived(detectLocaleFromPath(page.url.pathname));
  const basePathname = $derived(stripLocalePrefix(page.url.pathname));
  const navigation = $derived(
    page.data.documentationNavigation ??
      DOCS_TOPICS.map(topic => ({
        href: docsTopicHref(topic.slug),
        label: topic.navLabel,
        title: topic.title,
        section: 'Reference',
      }))
  );
  const groups = $derived([...new Set(navigation.map(entry => entry.section))]);
</script>

<svelte:head><script src="/docs.js" defer></script></svelte:head>

{#snippet topicLinks()}
  <nav aria-label="Documentation topics">
    <a
      class="docs-home"
      href={localizePath('/docs/', activeLocale)}
      aria-current={basePathname === '/docs/' ? 'page' : undefined}>Documentation</a
    >
    {#each groups as group (group)}<div class="nav-group">
        <p>{group}</p>
        <ul>
          {#each navigation.filter(entry => entry.section === group) as entry (entry.href)}<li>
              <a
                href={localizePath(entry.href, activeLocale)}
                aria-current={basePathname === entry.href ? 'page' : undefined}>{entry.label}</a
              >
            </li>{/each}
        </ul>
      </div>{/each}
    <a class="agent-link" href={localizePath('/docs/#agents', activeLocale)}>Docs for agents</a>
  </nav>
{/snippet}

<main id="main-content" class="docs-reader">
  <aside class="docs-sidebar" class:index-sidebar={searchInContent}>
    {#if !searchInContent}<DocsSearchForm {query} />{/if}
    <div class="desktop-topics">{@render topicLinks()}</div>
    <details class="mobile-topics">
      <summary>Browse documentation</summary>{@render topicLinks()}
    </details>
  </aside>
  <div class="reader-content">{@render children()}</div>
</main>

<style>
  .docs-reader {
    display: grid;
    grid-template-columns: 16rem minmax(0, 1fr);
    width: var(--site-width);
    margin-inline: auto;
    gap: 3rem;
  }
  .docs-sidebar {
    position: sticky;
    top: 0;
    align-self: start;
    max-height: 100dvh;
    overflow-y: auto;
    min-width: 0;
    padding: 1.75rem 1.25rem 3.5rem;
    border-right: 1px solid var(--rule);
    background: var(--panel, var(--paper-raised));
    mask-image: linear-gradient(to bottom, #000 0, #000 calc(100% - 2.5rem), transparent 100%);
  }
  nav {
    margin-top: 1.5rem;
  }
  .index-sidebar nav {
    margin-top: 0;
  }
  .docs-home {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    padding-inline: 0.75rem;
    font-size: 0.875rem;
    font-weight: 650;
    text-decoration: none;
  }
  .nav-group {
    margin-top: 1.25rem;
  }
  .nav-group p {
    margin: 0 0 0.35rem;
    padding-inline: 0.75rem;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li a {
    display: flex;
    align-items: center;
    min-height: 2.75rem;
    padding: 0.65rem 0.75rem;
    border-radius: var(--radius-control, 2px);
    color: var(--ink-muted);
    font-size: 0.8125rem;
    text-decoration: none;
    transition:
      background-color 140ms ease,
      color 140ms ease;
  }
  @media (pointer: fine) {
    .docs-home {
      min-height: 2.125rem;
    }
    li a {
      min-height: 2rem;
      padding: 0.35rem 0.75rem;
    }
    .agent-link {
      min-height: 2.125rem;
    }
  }
  li a:hover {
    color: var(--ink);
    background: color-mix(in oklab, var(--ink) 6%, transparent);
  }
  li a[aria-current='page'] {
    background: color-mix(in oklab, var(--signal) 12%, transparent);
    color: var(--signal);
    font-weight: 650;
  }
  .agent-link {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    margin-top: 1.5rem;
    padding-inline: 0.75rem;
    color: var(--ink-muted);
    font-size: 0.75rem;
  }
  .agent-link:hover,
  .docs-home:hover,
  .docs-home[aria-current='page'] {
    color: var(--signal);
  }
  .reader-content {
    min-width: 0;
    padding-block: 2.5rem 4rem;
  }
  .reader-content :global(.heading-link) {
    padding-inline: 0.35rem;
    color: var(--ink-muted);
    font-size: 0.75em;
    font-weight: 400;
    text-decoration: none;
    opacity: 0.45;
  }
  .reader-content :global(.heading-link:hover),
  .reader-content :global(.heading-link:focus-visible) {
    color: var(--signal);
    opacity: 1;
    text-decoration: none;
  }
  @media (min-width: 48rem) {
    .reader-content :global(h2:has(.heading-link)),
    .reader-content :global(h3:has(.heading-link)) {
      position: relative;
    }
    .reader-content :global(h2 .heading-link),
    .reader-content :global(h3 .heading-link) {
      position: absolute;
      left: -1.4rem;
      top: 0.08em;
      padding: 0 0.25rem;
      opacity: 0;
      transition: opacity 120ms ease;
    }
    .reader-content :global(h2:hover .heading-link),
    .reader-content :global(h2:focus-within .heading-link),
    .reader-content :global(h3:hover .heading-link),
    .reader-content :global(h3:focus-within .heading-link) {
      opacity: 1;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    li a,
    .reader-content :global(.heading-link) {
      transition: none;
    }
  }
  .mobile-topics {
    display: none;
  }
  summary {
    min-height: 2.75rem;
    padding-block: 0.75rem;
    cursor: pointer;
    font-size: 0.8125rem;
    font-weight: 600;
  }
  @media (max-width: 63.99rem) {
    .docs-reader {
      grid-template-columns: 13rem minmax(0, 1fr);
      gap: 1.5rem;
    }
    .docs-sidebar {
      padding: 1.5rem 1rem 3rem;
    }
  }
  @media (max-width: 47.99rem) {
    .docs-reader {
      display: block;
    }
    .docs-sidebar {
      position: static;
      max-height: none;
      padding: 1rem 1.25rem;
      border-right: 0;
      border-bottom: 1px solid var(--rule);
      border-radius: var(--radius-control, 2px);
      mask-image: none;
    }
    .desktop-topics {
      display: none;
    }
    .mobile-topics {
      display: block;
      margin-top: 0.5rem;
    }
    .mobile-topics nav {
      margin-top: 0;
    }
    .agent-link {
      margin-top: 0;
    }
    .reader-content {
      padding-top: 2rem;
    }
    .index-sidebar {
      padding-block: 0.25rem;
    }
    .index-sidebar .mobile-topics {
      margin-top: 0;
    }
    .index-sidebar + .reader-content {
      padding-top: 1.25rem;
    }
  }
</style>
