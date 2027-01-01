<script lang="ts">
  import { DOCS_AUDIENCES, type DocsAudienceFilter } from '../../docs/audience';

  interface AudienceCounts {
    readonly all: number;
    readonly beginner: number;
    readonly intermediate: number;
    readonly expert: number;
  }

  let {
    value,
    onchange,
    counts,
  }: {
    value: DocsAudienceFilter;
    onchange: (level: DocsAudienceFilter) => void;
    counts?: AudienceCounts;
  } = $props();

  const options: readonly { readonly id: DocsAudienceFilter; readonly label: string }[] = [
    { id: 'all', label: 'All levels' },
    ...DOCS_AUDIENCES.map(audience => ({ id: audience.id, label: audience.label })),
  ];
</script>

<div class="audience-bar">
  <span class="audience-label" id="docs-audience-label">Track</span>
  <div class="segmented" role="group" aria-label="Experience level">
    {#each options as option (option.id)}
      <button
        type="button"
        class="segment-btn"
        data-level={option.id}
        aria-pressed={value === option.id}
        onclick={() => onchange(option.id)}
      >
        <span class="segment-label">{option.label}</span>
        {#if counts}
          <span class="segment-count" aria-hidden="true">{counts[option.id]}</span>
        {/if}
      </button>
    {/each}
  </div>
</div>

<style>
  .audience-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem 0.85rem;
    margin-top: 1.15rem;
  }
  .audience-label {
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    font-weight: 500;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }
  .segmented {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 0.25rem;
    padding: 0.22rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: var(--panel, var(--paper-raised));
  }
  .segment-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 2.125rem;
    padding: 0.35rem 0.7rem;
    border: 1px solid transparent;
    border-radius: calc(var(--radius-control, 6px) - 2px);
    background: transparent;
    color: var(--ink-muted);
    font-family: var(--font-body);
    font-size: 0.8125rem;
    font-weight: 600;
    line-height: 1.2;
    cursor: pointer;
    transition:
      background-color 120ms ease,
      color 120ms ease,
      border-color 120ms ease;
  }
  .segment-btn:hover {
    color: var(--ink);
    background: var(--paper-raised);
  }
  .segment-btn[aria-pressed='true'] {
    background: var(--signal);
    border-color: var(--signal);
    color: var(--signal-ink);
  }
  .segment-btn[aria-pressed='true']:hover {
    background: var(--signal-hover, var(--signal));
    color: var(--signal-ink);
  }
  .segment-count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 1.25rem;
    padding: 0.05rem 0.32rem;
    border-radius: 999px;
    background: color-mix(in oklab, var(--ink) 10%, transparent);
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.7rem;
    font-weight: 500;
    line-height: 1.3;
  }
  .segment-btn[aria-pressed='true'] .segment-count {
    background: color-mix(in oklab, var(--signal-ink) 16%, transparent);
    color: var(--signal-ink);
  }
</style>
