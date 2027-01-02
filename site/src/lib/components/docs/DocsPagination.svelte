<script lang="ts">
  import { page } from '$app/state';
  import { detectLocaleFromPath, localizePath, stripLocalePrefix } from '../../i18n/locales';
  const activeLocale = $derived(detectLocaleFromPath(page.url.pathname));
  const basePathname = $derived(stripLocalePrefix(page.url.pathname));
  const navigation = $derived(page.data.documentationNavigation ?? []);
  const index = $derived(navigation.findIndex(entry => entry.href === basePathname));
  const previous = $derived(index > 0 ? navigation[index - 1] : undefined);
  const next = $derived(index >= 0 ? navigation[index + 1] : undefined);

  function slugLabel(href: string): string {
    return href.replace(/^\/|\/$/gu, '').replaceAll('/', ' ');
  }
</script>

{#if previous || next}
  <nav class="pagination-links" aria-label="Next documentation pages">
    {#if previous}
      <a href={localizePath(previous.href, activeLocale)} rel="prev">
        <span class="dir" aria-hidden="true">&larr;</span>
        <span class="label-group">
          <span class="meta">Previous</span>
          <span class="title">{previous.label}</span>
          <span class="cmd">{slugLabel(previous.href)}</span>
        </span>
      </a>
    {/if}
    {#if next}
      <a href={localizePath(next.href, activeLocale)} rel="next">
        <span class="dir" aria-hidden="true">&rarr;</span>
        <span class="label-group">
          <span class="meta">Next</span>
          <span class="title">{next.label}</span>
          <span class="cmd">{slugLabel(next.href)}</span>
        </span>
      </a>
    {/if}
  </nav>
{/if}

<style>
  .pagination-links {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.85rem;
    margin-top: 2.25rem;
    padding-top: 1.5rem;
    border-top: 1px solid var(--rule);
  }
  a {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 0.75rem;
    min-width: 0;
    min-height: 2.75rem;
    padding: 0.85rem 1rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius-card, 2px);
    background: var(--panel, var(--paper-raised));
    color: var(--ink-muted);
    text-decoration: none;
    line-height: 1.3;
    transition:
      border-color 140ms ease,
      background-color 140ms ease,
      color 140ms ease;
  }
  a[rel='prev'] {
    flex-direction: row;
    text-align: left;
  }
  a[rel='next'] {
    flex-direction: row-reverse;
    text-align: right;
  }
  a[rel='next']:only-child {
    grid-column: 2;
  }
  a[rel='prev']:only-child {
    grid-column: 1;
  }
  a:hover,
  a:focus-visible {
    border-color: var(--signal);
    background: color-mix(in oklab, var(--signal) 10%, var(--panel, var(--paper-raised)));
  }
  .dir {
    flex: none;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.9375rem;
    transition: color 140ms ease;
  }
  a:hover .dir,
  a:focus-visible .dir {
    color: var(--signal);
  }
  .label-group {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    min-width: 0;
  }
  .meta {
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    font-weight: 500;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    transition: color 140ms ease;
  }
  .title {
    color: var(--ink);
    font-size: 0.9375rem;
    font-weight: 600;
    letter-spacing: -0.015em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    transition: color 140ms ease;
  }
  .cmd {
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  a:hover .title,
  a:focus-visible .title,
  a:hover .meta,
  a:focus-visible .meta {
    color: var(--signal);
  }
  @media (max-width: 36rem) {
    .pagination-links {
      grid-template-columns: minmax(0, 1fr);
    }
    a[rel='next']:only-child,
    a[rel='prev']:only-child {
      grid-column: auto;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    a,
    .dir,
    .meta,
    .title {
      transition: none;
    }
  }
</style>
