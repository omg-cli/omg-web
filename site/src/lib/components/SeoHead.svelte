<script lang="ts">
  import { page } from '$app/state';
  import { SITE_ORIGIN, SOCIAL_CARD } from '../../../../shared/public-site';
  import {
    buildHreflangs,
    detectLocaleFromPath,
    getLocaleMeta,
    isLocalizablePath,
    localizePath,
    stripLocalePrefix,
  } from '../i18n/locales';

  let {
    title,
    description,
    path,
    type = 'website',
    structuredData,
    publishedTime,
    modifiedTime,
    robots = 'index, follow, max-image-preview:large',
    markdownPath,
    ogLocale,
    hreflangs,
  }: {
    title: string;
    description: string;
    path: string;
    type?: 'website' | 'article';
    /** Already serialized with serializeJsonLd, never raw user content. */
    structuredData?: string;
    /** ISO 8601 date for `article:published_time`, when the build can prove it. */
    publishedTime?: string | undefined;
    /** ISO 8601 date for `article:modified_time`, when the build can prove it. */
    modifiedTime?: string | undefined;
    robots?: string;
    markdownPath?: string;
    ogLocale?: string;
    hreflangs?: ReadonlyArray<{ readonly hreflang: string; readonly href: string }>;
  } = $props();

  function safeCurrentPathname(): string | null {
    try {
      return page.url.pathname;
    } catch {
      return null;
    }
  }

  const activeLocale = $derived.by(() => {
    const pathname = safeCurrentPathname();
    return pathname !== null ? detectLocaleFromPath(pathname) : detectLocaleFromPath(path);
  });
  const basePath = $derived(stripLocalePrefix(path));
  const localizable = $derived(isLocalizablePath(basePath));
  const localizedPath = $derived(
    activeLocale !== null && localizable ? localizePath(basePath, activeLocale) : path
  );
  const canonical = $derived(`${SITE_ORIGIN}${localizedPath}`);
  const resolvedOgLocale = $derived(ogLocale ?? getLocaleMeta(activeLocale ?? 'en').ogLocale);
  const isIndexable = $derived(!robots.toLowerCase().includes('noindex'));
  const resolvedHreflangs = $derived(
    hreflangs ?? (isIndexable && localizable ? buildHreflangs(basePath) : undefined)
  );
  const imageUrl = `${SITE_ORIGIN}${SOCIAL_CARD.path}`;
  const imageAlt = SOCIAL_CARD.alt;
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <meta name="robots" content={robots} />
  {#if markdownPath}<link
      rel="alternate"
      type="text/markdown"
      href={`${SITE_ORIGIN}${markdownPath}`}
    />{/if}
  <link rel="api-catalog" href={`${SITE_ORIGIN}/.well-known/api-catalog`} />
  <link rel="describedby" type="text/markdown" href={`${SITE_ORIGIN}/llms.txt`} />
  <link
    rel="alternate"
    type="application/rss+xml"
    title="OMG Package Manager Releases & Guides"
    href={`${SITE_ORIGIN}/feed.xml`}
  />
  <link rel="canonical" href={canonical} />
  {#if resolvedHreflangs}
    {#each resolvedHreflangs as alt (alt.hreflang)}
      <link rel="alternate" hreflang={alt.hreflang} href={alt.href} />
    {/each}
  {/if}
  <meta property="og:type" content={type} />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={canonical} />
  <meta property="og:site_name" content="OMG Package Manager" />
  <meta property="og:locale" content={resolvedOgLocale} />
  <meta property="og:image" content={imageUrl} />
  <meta property="og:image:secure_url" content={imageUrl} />
  <meta property="og:image:width" content={String(SOCIAL_CARD.width)} />
  <meta property="og:image:height" content={String(SOCIAL_CARD.height)} />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:alt" content={imageAlt} />
  {#if type === 'article' && publishedTime}
    <meta property="article:published_time" content={publishedTime} />
  {/if}
  {#if type === 'article' && modifiedTime}
    <meta property="article:modified_time" content={modifiedTime} />
  {/if}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={title} />
  <meta name="twitter:description" content={description} />
  <meta name="twitter:image" content={imageUrl} />
  <meta name="twitter:image:alt" content={imageAlt} />
  {#if structuredData}
    <svelte:element this={"script"} type="application/ld+json">{structuredData}</svelte:element>
  {/if}
</svelte:head>
