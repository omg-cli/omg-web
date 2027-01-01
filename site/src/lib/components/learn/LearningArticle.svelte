<script lang="ts">
  import { serializeJsonLd, SITE_ORIGIN } from '../../../../../shared/public-site';
  import {
    LEARNING_CATEGORIES,
    LEARNING_PAGES,
    learningHref,
    type LearningPageMeta,
  } from '../../learn/catalog';
  import type { LearningContent } from '../../learn/page';
  import { audienceLabel } from '../../docs/audience';
  import {
    countSectionsByLevel,
    createAudienceController,
    filterSectionsByLevel,
  } from '../../docs/audience-controller.svelte';
  import DocsAudienceBar from '../docs/DocsAudienceBar.svelte';
  import DocsBlocks from '../docs/DocsBlocks.svelte';
  import DocsBreadcrumbs from '../docs/DocsBreadcrumbs.svelte';
  import DocsTrackBrief from '../docs/DocsTrackBrief.svelte';
  import SeoHead from '../SeoHead.svelte';
  import DocsReader from '../docs/DocsReader.svelte';
  import DocsOutline from '../docs/DocsOutline.svelte';
  import DocActions from '../docs/DocActions.svelte';

  let { meta, content }: { meta: LearningPageMeta; content: LearningContent } = $props();

  const audience = createAudienceController();
  const counts = $derived(countSectionsByLevel(content.sections));
  const visibleSections = $derived(filterSectionsByLevel(content.sections, audience.activeLevel));
  const isFiltered = $derived(
    audience.activeLevel !== 'all' && visibleSections.length < content.sections.length
  );

  const outlineHeadings = $derived(
    visibleSections.map(entry => ({ id: entry.id, title: entry.heading }))
  );
  const path = $derived(learningHref(meta));
  const section = $derived(LEARNING_CATEGORIES[meta.category]);
  const related = $derived(
    content.related.map(href => ({
      href,
      title:
        LEARNING_PAGES.find(page => learningHref(page) === href)?.title ??
        (href.startsWith('/docs/') ? 'OMG ' + href.split('/')[2] + ' reference' : href),
    }))
  );
  const competitorName = $derived.by(() => {
    if (meta.category !== 'compare') return null;
    const match = /^OMG(?:\s+Security)?\s+vs\s+([^:]+)/iu.exec(meta.title);
    return match?.[1]?.trim() ?? null;
  });

  const shortVerdict = $derived(
    meta.category === 'compare' ? (content.tracks?.beginner?.summary ?? meta.description) : null
  );

  const choosingSummary = $derived.by(() => {
    if (meta.category !== 'compare') return null;
    const choosing = content.sections.find(entry => entry.id === 'choosing');
    if (!choosing) return null;
    const items: string[] = [];
    for (const block of choosing.blocks) {
      if (block.kind === 'bullets') {
        items.push(...block.items);
      }
    }
    return items.length > 0 ? items.join(' ') : null;
  });

  const structuredData = $derived(
    serializeJsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
            {
              '@type': 'ListItem',
              position: 2,
              name: section.title,
              item: `${SITE_ORIGIN}/${meta.category}/`,
            },
            { '@type': 'ListItem', position: 3, name: meta.title, item: `${SITE_ORIGIN}${path}` },
          ],
        },
        {
          '@type': 'TechArticle',
          headline: meta.title,
          description: meta.description,
          url: `${SITE_ORIGIN}${path}`,
          dateModified: meta.modified,
          author: {
            '@type': 'Organization',
            name: 'OMG maintainers',
            url: 'https://github.com/omg-cli/omg',
          },
          mainEntityOfPage: `${SITE_ORIGIN}${path}`,
        },
        ...(meta.category === 'compare' && competitorName && shortVerdict
          ? [
              {
                '@type': 'FAQPage',
                '@id': `${SITE_ORIGIN}${path}#faq`,
                mainEntity: [
                  {
                    '@type': 'Question',
                    name: `How does OMG compare to ${competitorName}?`,
                    acceptedAnswer: {
                      '@type': 'Answer',
                      text: shortVerdict,
                    },
                  },
                  ...(choosingSummary
                    ? [
                        {
                          '@type': 'Question',
                          name: `When should I choose OMG over ${competitorName}?`,
                          acceptedAnswer: {
                            '@type': 'Answer',
                            text: choosingSummary,
                          },
                        },
                      ]
                    : []),
                ],
              },
            ]
          : []),
      ],
    })
  );
</script>

<SeoHead
  title={`${meta.title} - OMG`}
  description={meta.description}
  {path}
  type="article"
  modifiedTime={meta.modified}
  {structuredData}
  markdownPath={`/markdown/${meta.category}/${meta.slug}/`}
/>
<DocsReader>
  <div class="learning-article" data-doc-content>
    <div class="doc-main">
      <DocsBreadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: section.title, href: `/${meta.category}/` },
          { label: meta.navLabel ?? meta.title },
        ]}
      />
      <header>
        <h1>{meta.title}</h1>
        <p class="summary">{meta.description}</p>
        <p class="byline">
          <span>OMG maintainers</span>
          <span aria-hidden="true">&middot;</span>
          <span>updated <time datetime={meta.modified}>{meta.modified}</time></span>
        </p>
        <DocActions markdownHref={`/markdown/${meta.category}/${meta.slug}/`} />
        {#if shortVerdict}
          <aside class="geo-verdict" aria-label="Short verdict">
            <span class="geo-verdict-kicker">Short verdict</span>
            <p>{shortVerdict}</p>
          </aside>
        {/if}
        <DocsAudienceBar value={audience.activeLevel} onchange={audience.select} {counts} />
      </header>
      <DocsTrackBrief level={audience.activeLevel} tracks={content.tracks} />
      {#if isFiltered}
        <div class="filter-status" role="status">
          <span>Showing {visibleSections.length} of {content.sections.length} sections</span>
          <span aria-hidden="true">&middot;</span>
          <button type="button" class="show-all-btn" onclick={() => audience.select('all')}>
            Show all
          </button>
        </div>
      {/if}
      <div class="inline-outline">
        <DocsOutline variant="inline" headings={outlineHeadings} />
      </div>
      <article>
        {#each visibleSections as entry (entry.id)}
          <section id={entry.id}>
            <div class="section-heading-row">
              <h2>{entry.heading}</h2>
              {#if entry.level}
                <span class="level-pill" data-level={entry.level}>{audienceLabel(entry.level)}</span
                >
              {/if}
            </div>
            {#each entry.blocks as block (block)}<DocsBlocks {block} />{/each}
          </section>
        {/each}
        <section id="sources">
          <h2>Sources and verification</h2>
          <p>Commands and behavior are based on the references below.</p>
          <ul>
            {#each content.sources as source (source.href)}<li>
                <a href={source.href}>{source.title}</a>
              </li>{/each}
          </ul>
          <a class="install-cta" href="/docs/installation/">Install OMG &rarr;</a>
        </section>
        <nav class="related" aria-label="Related guides">
          <h2>Continue learning</h2>
          <ul>
            {#each related as entry (entry.href)}<li>
                <a href={entry.href}>{entry.title}</a>
              </li>{/each}
          </ul>
        </nav>
      </article>
    </div>
    <div class="desktop-outline">
      <DocsOutline variant="rail" headings={outlineHeadings} />
    </div>
  </div>
</DocsReader>

<style>
  .learning-article {
    min-width: 0;
  }
  .doc-main {
    min-width: 0;
    max-width: 44rem;
  }
  .inline-outline {
    display: contents;
  }
  .desktop-outline {
    display: none;
  }
  @media (min-width: 72rem) {
    .learning-article {
      display: grid;
      grid-template-columns: minmax(0, 44rem) minmax(11rem, 13.5rem);
      column-gap: 3rem;
      align-items: start;
    }
    .inline-outline {
      display: none;
    }
    .desktop-outline {
      display: block;
      position: sticky;
      top: 2rem;
    }
  }
  a:hover {
    color: var(--signal);
  }
  header {
    padding: 1.5rem 0 1.25rem;
    border-bottom: 1px solid var(--rule);
  }
  h1 {
    margin: 0;
    font-size: var(--page-title);
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: -0.035em;
    text-wrap: balance;
    overflow-wrap: break-word;
  }
  .summary {
    max-width: 62ch;
    margin: 1rem 0 0.85rem;
    color: var(--ink-body);
    font-size: 1.0625rem;
    line-height: 1.65;
    overflow-wrap: break-word;
  }
  .byline {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
    margin: 0 0 0.75rem;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    line-height: 1.6;
  }
  .geo-verdict {
    margin: 1.25rem 0 0;
    padding: 0.9rem 1.05rem;
    border: 1px solid color-mix(in oklab, var(--signal) 35%, var(--rule));
    border-left: 3px solid var(--signal);
    border-radius: var(--radius-card, 2px);
    background: var(--panel, var(--paper-raised));
  }
  .geo-verdict-kicker {
    display: block;
    margin-bottom: 0.35rem;
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }
  .geo-verdict p {
    margin: 0;
    color: var(--ink);
    font-size: 0.9rem;
    line-height: 1.6;
  }
  article {
    min-width: 0;
    margin-top: 2rem;
    line-height: 1.75;
  }
  section {
    margin-bottom: 2.75rem;
    scroll-margin-top: 3.5rem;
  }
  .section-heading-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
    margin-bottom: 0.85rem;
  }
  h2 {
    margin: 0 0 0.85rem;
    color: var(--ink);
    font-size: 1.5rem;
    font-weight: 600;
    line-height: 1.25;
    letter-spacing: -0.015em;
  }
  .section-heading-row h2 {
    margin: 0;
  }
  .level-pill {
    display: inline-flex;
    align-items: center;
    padding: 0.16rem 0.5rem;
    border: 1px solid var(--rule-strong);
    border-radius: 999px;
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    font-weight: 500;
    letter-spacing: 0.03em;
    line-height: 1.3;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .level-pill[data-level='beginner'] {
    color: var(--ok);
    border-color: color-mix(in oklab, var(--ok) 45%, var(--rule));
    background: color-mix(in oklab, var(--ok) 10%, transparent);
  }
  .level-pill[data-level='intermediate'] {
    color: var(--signal);
    border-color: color-mix(in oklab, var(--signal) 45%, var(--rule));
    background: color-mix(in oklab, var(--signal) 10%, transparent);
  }
  .level-pill[data-level='expert'] {
    color: var(--warning);
    border-color: color-mix(in oklab, var(--warning) 45%, var(--rule));
    background: color-mix(in oklab, var(--warning) 10%, transparent);
  }
  .filter-status {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
    margin-top: 1rem;
    padding: 0.55rem 0.85rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius-control, 6px);
    background: var(--panel, var(--paper-raised));
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.75rem;
  }
  .show-all-btn {
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--signal);
    font: inherit;
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }
  .show-all-btn:hover {
    color: var(--signal-hover, var(--signal));
  }
  #sources {
    padding-top: 1.5rem;
    border-top: 1px solid var(--rule);
  }
  #sources p {
    color: var(--ink-body);
    font-size: 0.9375rem;
  }
  .install-cta {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    margin-top: 0.5rem;
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
  }
  li {
    margin-block: 0.5rem;
  }
  .related {
    margin-top: 2rem;
    padding-top: 1.5rem;
    border-top: 1px solid var(--rule);
  }
  .related h2 {
    margin-top: 0;
    font-size: 1.125rem;
  }
</style>
