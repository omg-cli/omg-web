<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount, type Snippet } from 'svelte';
  import archivoLatin from '@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2?url';
  import SiteFooter from '../lib/components/SiteFooter.svelte';
  import SiteHeader from '../lib/components/SiteHeader.svelte';
  import { initAnalytics, trackAnalyticsNavigation } from '../lib/site-analytics.svelte';
  import { applyClientLocale, detectLocaleFromPath, SUPPORTED_LOCALES } from '../lib/i18n/locales';
  import { registerWebMcpTools } from '../lib/webmcp';
  import '../app.css';

  let { children }: { children: Snippet } = $props();
  let isAdminRoute = $derived(page.url.pathname.startsWith('/admin'));
  let isWorkspaceRoute = $derived(isAdminRoute);

  function syncLocale(): void {
    const locale = detectLocaleFromPath(page.url.pathname);
    if (locale) {
      const meta = SUPPORTED_LOCALES.find(item => item.code === locale);
      if (meta) document.documentElement.lang = meta.hreflang;
      void applyClientLocale(document.body, locale);
    } else {
      document.documentElement.lang = 'en';
    }
  }

  afterNavigate(() => {
    trackAnalyticsNavigation();
    syncLocale();
  });
  $effect(() => {
    initAnalytics();
  });
  onMount(() => {
    document.documentElement.setAttribute('data-hydrated', 'true');
    syncLocale();
    return registerWebMcpTools();
  });
</script>

<svelte:head>
  <!--
    The display font paints the hero headline on every public page. Fetching it at
    preload priority means it is already available at first paint, which keeps the
    swap from reflowing text (with the metric-matched fallback as the safety net).
  -->
  <link rel="preload" href={archivoLatin} as="font" type="font/woff2" crossorigin="anonymous" />
</svelte:head>

<div class="site-frame" class:workspace-theme={isWorkspaceRoute}>
  <a class="skip-link" href="#main-content">Skip to content</a>
  {#if !isAdminRoute}
    <SiteHeader />
  {/if}
  {@render children()}
  {#if !isAdminRoute}
    <SiteFooter />
  {/if}
</div>
