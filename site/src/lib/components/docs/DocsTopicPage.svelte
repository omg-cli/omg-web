<script lang="ts">
  import SeoHead from '../SeoHead.svelte';
  import { serializeJsonLd } from '../../../../../shared/public-site';
  import { SITE_ORIGIN, SOCIAL_CARD } from '../../../../../shared/public-site';
  import type { DocsTopic } from '../../docs/topic';
  import { audienceLabel } from '../../docs/audience';
  import {
    countSectionsByLevel,
    createAudienceController,
    filterSectionsByLevel,
  } from '../../docs/audience-controller.svelte';
  import { docsSourceHref } from '../../docs/topics';
  import { release as sourceRelease } from '../../docs/source-review.json';
  import DocsAudienceBar from './DocsAudienceBar.svelte';
  import DocsBlocks from './DocsBlocks.svelte';
  import DocsBreadcrumbs from './DocsBreadcrumbs.svelte';
  import DocsReader from './DocsReader.svelte';
  import DocsOutline from './DocsOutline.svelte';
  import DocsPagination from './DocsPagination.svelte';
  import DocsTrackBrief from './DocsTrackBrief.svelte';
  import DocActions from './DocActions.svelte';

  let { topic }: { topic: DocsTopic } = $props();

  const audience = createAudienceController();
  const audienceCounts = $derived(countSectionsByLevel(topic.sections));
  const visibleSections = $derived(filterSectionsByLevel(topic.sections, audience.activeLevel));
  const isFiltered = $derived(
    audience.activeLevel !== 'all' && visibleSections.length < topic.sections.length
  );

  const outlineHeadings = $derived(
    visibleSections.map(section => ({ id: section.id, title: section.heading }))
  );

  const canonical = $derived(`${SITE_ORIGIN}/docs/${topic.slug}/`);
  const pageTitle = $derived(`${topic.title} - OMG Package Manager`);
  const sourceHref = $derived(docsSourceHref(topic.source));
  const shortCommit = $derived(topic.source.reviewedCommit.slice(0, 7));
  const releaseVersion = sourceRelease.version;

  const structuredData = $derived(
    serializeJsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
            { '@type': 'ListItem', position: 2, name: 'Docs', item: `${SITE_ORIGIN}/docs/` },
            { '@type': 'ListItem', position: 3, name: topic.navLabel, item: canonical },
          ],
        },
        {
          '@type': 'TechArticle',
          headline: topic.title,
          description: topic.summary,
          url: canonical,
          mainEntityOfPage: canonical,
          dateModified: topic.source.reviewedAt,
          image: `${SITE_ORIGIN}${SOCIAL_CARD.path}`,
          author: {
            '@type': 'Organization',
            name: 'OMG maintainers',
            url: 'https://github.com/omg-cli/omg',
          },
          publisher: { '@id': `${SITE_ORIGIN}/#org` },
        },
      ],
    })
  );
</script>

<SeoHead
  title={pageTitle}
  description={topic.summary}
  path={`/docs/${topic.slug}/`}
  type="article"
  modifiedTime={topic.source.reviewedAt}
  {structuredData}
  markdownPath={`/markdown/docs/${topic.slug}/`}
/>

<DocsReader>
  <article class="topic-article" data-doc-content>
    <div class="doc-main">
      <DocsBreadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Docs', href: '/docs/' },
          { label: topic.navLabel },
        ]}
      />
      <header class="topic-header">
        <h1>{topic.title}</h1>
        <p class="topic-summary">{topic.summary}</p>
        <p class="applicability">
          <span>{releaseVersion}</span>
          <span aria-hidden="true">&middot;</span>
          <span
            >reviewed <time datetime={topic.source.reviewedAt}>{topic.source.reviewedAt}</time
            ></span
          >
          <span aria-hidden="true">&middot;</span>
          <a href={sourceHref} target="_blank" rel="noopener noreferrer">{shortCommit} &#8599;</a>
        </p>
        <DocActions markdownHref={`/markdown/docs/${topic.slug}/`} {sourceHref} />
        <DocsAudienceBar
          value={audience.activeLevel}
          onchange={audience.select}
          counts={audienceCounts}
        />
      </header>
      <DocsTrackBrief level={audience.activeLevel} tracks={topic.tracks} />
      {#if isFiltered}
        <div class="filter-status" role="status">
          <span>Showing {visibleSections.length} of {topic.sections.length} sections</span>
          <span aria-hidden="true">&middot;</span>
          <button type="button" class="show-all-btn" onclick={() => audience.select('all')}>
            Show all
          </button>
        </div>
      {/if}
      <div class="inline-outline">
        <DocsOutline variant="inline" headings={outlineHeadings} />
      </div>
      {#each visibleSections as section (section.id)}
        <section id={section.id} class="topic-section">
          <div class="section-heading-row">
            <h2 aria-label={section.heading}>
              {section.heading}<a
                class="heading-link"
                href={`#${section.id}`}
                aria-label={`Link to ${section.heading}`}>#</a
              >
            </h2>
            {#if section.level}
              <span class="level-pill" data-level={section.level}
                >{audienceLabel(section.level)}</span
              >
            {/if}
          </div>
          {#each section.blocks as block (block)}<DocsBlocks {block} />{/each}
        </section>
      {/each}
      <footer class="topic-provenance">
        <p>
          Source-reviewed against <a href={sourceHref} target="_blank" rel="noopener noreferrer"
            >{topic.source.repo}/{topic.source.path}</a
          >
          (<code>{shortCommit}</code>).
        </p>
      </footer>
      <DocsPagination />
    </div>
    <div class="desktop-outline">
      <DocsOutline variant="rail" headings={outlineHeadings} />
    </div>
  </article>
</DocsReader>

<style>
  .topic-article {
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
    .topic-article {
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
  .topic-header {
    padding: 1.5rem 0 1.25rem;
    border-bottom: 1px solid var(--rule);
  }
  h1 {
    margin: 0;
    font-size: var(--page-title);
    font-weight: 700;
    letter-spacing: -0.035em;
    line-height: 1.1;
    text-wrap: balance;
    overflow-wrap: break-word;
  }
  .topic-summary {
    max-width: 62ch;
    margin: 1rem 0 0.85rem;
    color: var(--ink-body);
    font-size: 1.0625rem;
    line-height: 1.65;
    overflow-wrap: break-word;
  }
  .applicability {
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
  .applicability a {
    color: var(--ink-muted);
    text-decoration: none;
  }
  .topic-section {
    margin-top: 2.75rem;
    padding-top: 0.5rem;
    scroll-margin-top: 3.5rem;
  }
  .section-heading-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
  }
  .topic-section h2 {
    margin: 0;
    color: var(--ink);
    font-size: 1.5rem;
    font-weight: 600;
    letter-spacing: -0.015em;
    line-height: 1.25;
    text-wrap: balance;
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
  .topic-provenance {
    margin-top: 3rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--rule);
    color: var(--ink-muted);
    font-size: 0.75rem;
    line-height: 1.7;
    overflow-wrap: break-word;
  }
  a:hover {
    color: var(--signal);
  }
</style>
