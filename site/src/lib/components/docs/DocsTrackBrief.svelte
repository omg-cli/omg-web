<script lang="ts">
  import { audienceLabel, type DocsAudienceFilter } from '../../docs/audience';
  import type { DocsAudience } from '../../docs/topic';

  interface TrackBrief {
    readonly summary: string;
    readonly focus: readonly string[];
  }

  let {
    level,
    tracks,
  }: {
    level: DocsAudienceFilter;
    tracks?: Readonly<Record<DocsAudience, TrackBrief>> | undefined;
  } = $props();

  const activeTrack = $derived(level === 'all' ? undefined : tracks?.[level]);
</script>

{#if activeTrack && level !== 'all'}
  <aside
    class="track-brief"
    data-level={level}
    aria-label={`${audienceLabel(level)} track overview`}
  >
    <div class="track-brief-head">
      <span class="level-pill" data-level={level}>{audienceLabel(level)}</span>
      <span class="track-brief-kicker">Track brief</span>
    </div>
    <p class="track-brief-summary">{activeTrack.summary}</p>
    <ul class="track-brief-focus">
      {#each activeTrack.focus as item (item)}
        <li>{item}</li>
      {/each}
    </ul>
  </aside>
{/if}

<style>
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
  .track-brief {
    margin-top: 1.5rem;
    padding: 1.15rem 1.25rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius-card, 10px);
    background: var(--panel, var(--paper-raised));
  }
  .track-brief[data-level='beginner'] {
    border-left: 3px solid var(--ok);
  }
  .track-brief[data-level='intermediate'] {
    border-left: 3px solid var(--signal);
  }
  .track-brief[data-level='expert'] {
    border-left: 3px solid var(--warning);
  }
  .track-brief-head {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }
  .track-brief-kicker {
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  .track-brief-summary {
    margin: 0.7rem 0 0;
    color: var(--ink-body);
    font-size: 0.9375rem;
    line-height: 1.6;
  }
  .track-brief-focus {
    margin: 0.75rem 0 0;
    padding-left: 1.15rem;
    color: var(--ink-body);
    font-size: 0.875rem;
    line-height: 1.6;
  }
  .track-brief-focus li + li {
    margin-top: 0.25rem;
  }
</style>
