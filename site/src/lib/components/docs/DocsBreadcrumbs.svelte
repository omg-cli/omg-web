<script lang="ts">
  import { page } from '$app/state';
  import { detectLocaleFromPath, localizePath } from '../../i18n/locales';

  interface BreadcrumbItem {
    readonly label: string;
    readonly href?: string;
  }

  let { items }: { items: readonly BreadcrumbItem[] } = $props();

  function safeLocale() {
    try {
      return detectLocaleFromPath(page.url.pathname);
    } catch {
      return null;
    }
  }

  const activeLocale = $derived(safeLocale());
</script>

<nav class="breadcrumbs" aria-label="Breadcrumb">
  <ol>
    {#each items as item, index (item.href ?? item.label)}
      <li>
        {#if item.href && index < items.length - 1}
          <a href={localizePath(item.href, activeLocale)}>{item.label}</a>
        {:else}
          <span aria-current="page">{item.label}</span>
        {/if}
      </li>
    {/each}
  </ol>
</nav>

<style>
  .breadcrumbs ol {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
    margin: 0;
    padding: 0;
    list-style: none;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.75rem;
  }
  .breadcrumbs li {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
  }
  .breadcrumbs li + li::before {
    content: '/';
    color: var(--rule-strong);
  }
  .breadcrumbs a {
    color: var(--ink-muted);
    text-decoration: none;
  }
  .breadcrumbs a:hover {
    color: var(--signal);
  }
  .breadcrumbs [aria-current='page'] {
    color: var(--ink);
  }
</style>
