<script lang="ts">
  import SeoHead from '../../lib/components/SeoHead.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import { homeHreflangs } from '../../lib/i18n/locales';
  import { serializeJsonLd, SITE_ORIGIN } from '../../../../shared/public-site';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  const copy = $derived(data.copy);
  const installCommand = `curl -fsSL ${SITE_ORIGIN}/install.sh | sh`;

  const structuredData = $derived(
    serializeJsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          name: copy.title,
          url: `${SITE_ORIGIN}${copy.meta.path}`,
          inLanguage: copy.meta.hreflang,
          description: copy.description,
          isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
          about: { '@id': `${SITE_ORIGIN}/#software` },
        },
        {
          '@type': 'FAQPage',
          inLanguage: copy.meta.hreflang,
          mainEntity: copy.faqs.map(item => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a },
          })),
        },
      ],
    })
  );
</script>

<SeoHead
  title={copy.title}
  description={copy.description}
  path={copy.meta.path}
  ogLocale={copy.meta.ogLocale}
  hreflangs={homeHreflangs()}
  {structuredData}
/>

<main id="main-content" class="i18n-home" lang={copy.meta.hreflang}>
  <section class="i18n-hero">
    <div class="i18n-shell">
      <p class="i18n-kicker">{copy.kicker}</p>
      <h1>{copy.h1}</h1>
      <p class="i18n-lead">{copy.lead}</p>
      <div class="i18n-actions">
        <a class="i18n-primary" href="/docs/getting-started/">
          {copy.primaryCta}
          <Icon name="right" size={15} />
        </a>
        <a class="i18n-secondary" href="/compare/">{copy.secondaryCta}</a>
        <a class="i18n-secondary" href={copy.securityHref} rel="noopener noreferrer">
          {copy.securityCta} <span aria-hidden="true">↗</span>
        </a>
      </div>
    </div>
  </section>

  <section class="i18n-band" aria-labelledby="i18n-install-title">
    <div class="i18n-shell">
      <h2 id="i18n-install-title">{copy.installHeading}</h2>
      <p class="i18n-note">{copy.installNote}</p>
      <pre class="i18n-code"><code>{installCommand}</code></pre>
    </div>
  </section>

  <section class="i18n-band" aria-label="Capabilities">
    <div class="i18n-shell i18n-grid">
      {#each copy.cards as card (card.title)}
        <article class="i18n-card">
          <h3>{card.title}</h3>
          <p>{card.body}</p>
        </article>
      {/each}
    </div>
  </section>

  <section class="i18n-band" aria-labelledby="i18n-faq-title">
    <div class="i18n-shell">
      <h2 id="i18n-faq-title">FAQ</h2>
      <div class="i18n-faq-list">
        {#each copy.faqs as item (item.q)}
          <details class="i18n-faq-item" open>
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        {/each}
      </div>
    </div>
  </section>
</main>

<style>
  .i18n-shell {
    width: min(72rem, calc(100% - 2.5rem));
    margin-inline: auto;
  }
  .i18n-hero {
    padding-block: clamp(3rem, 6vw, 4.75rem);
    border-bottom: 1px solid var(--rule);
  }
  .i18n-kicker {
    margin: 0 0 0.65rem;
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.74rem;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }
  h1 {
    margin: 0;
    max-width: 24ch;
    font-family: var(--font-display);
    font-size: clamp(1.85rem, 3.6vw, 2.85rem);
    font-weight: 660;
    letter-spacing: -0.03em;
    line-height: 1.15;
  }
  .i18n-lead {
    margin: 1rem 0 0;
    max-width: 62ch;
    color: var(--ink-body);
    font-size: 1rem;
    line-height: 1.65;
  }
  .i18n-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-top: 1.6rem;
  }
  .i18n-primary,
  .i18n-secondary {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 2.65rem;
    padding: 0.6rem 1.05rem;
    border-radius: var(--radius-control, 2px);
    font-size: 0.88rem;
    font-weight: 600;
    text-decoration: none;
  }
  .i18n-primary {
    background: var(--signal);
    color: var(--signal-ink, #090909);
  }
  .i18n-secondary {
    border: 1px solid var(--rule);
    background: var(--panel, var(--paper-raised));
    color: var(--ink);
  }
  .i18n-band {
    padding-block: clamp(2.25rem, 4.5vw, 3.25rem);
    border-bottom: 1px solid var(--rule);
  }
  .i18n-band h2 {
    margin: 0 0 0.55rem;
    font-family: var(--font-display);
    font-size: clamp(1.35rem, 2.2vw, 1.75rem);
    font-weight: 640;
  }
  .i18n-note {
    margin: 0 0 1rem;
    color: var(--ink-body);
    font-size: 0.92rem;
  }
  .i18n-code {
    margin: 0;
    padding: 0.95rem 1.15rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius-card, 2px);
    background: var(--panel, var(--paper-raised));
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.86rem;
    overflow-x: auto;
  }
  .i18n-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
    gap: 1rem;
  }
  .i18n-card {
    padding: 1.25rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius-card, 2px);
    background: var(--panel, var(--paper-raised));
  }
  .i18n-card h3 {
    margin: 0 0 0.45rem;
    font-size: 1.02rem;
    font-weight: 620;
  }
  .i18n-card p {
    margin: 0;
    color: var(--ink-body);
    font-size: 0.88rem;
    line-height: 1.6;
  }
  .i18n-faq-list {
    display: grid;
    gap: 0.75rem;
    margin-top: 1rem;
  }
  .i18n-faq-item {
    padding: 1rem 1.15rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius-card, 2px);
    background: var(--panel, var(--paper-raised));
  }
  .i18n-faq-item summary {
    cursor: pointer;
    font-weight: 600;
  }
  .i18n-faq-item p {
    margin: 0.65rem 0 0;
    color: var(--ink-body);
    font-size: 0.9rem;
    line-height: 1.6;
  }
</style>
