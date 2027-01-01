<script lang="ts">
  import type { PageProps } from './$types';
  import { formatTimestamp } from '../dashboard-view';

  let { data }: PageProps = $props();
</script>

<svelte:head>
  <title>Account achievements - OMG Package Manager</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<section class="achievements-page" aria-labelledby="achievements-title">
  <header class="page-header">
    <div>
      <p class="page-kicker">Account / Achievements</p>
      <h1 id="achievements-title" class="page-title">Achievements</h1>
    </div>

    {#if data.achievements.status === 'available' && data.achievements.achievements.total > 0}
      <span class="progress-pill">
        {data.achievements.achievements.unlocked} of {data.achievements.achievements.total} unlocked
      </span>
    {/if}
  </header>

  {#if data.achievements.status === 'verification-required'}
    <div class="panel-card">
      <p class="achievement-state">Verify your email to access achievements.</p>
    </div>
  {:else if data.achievements.status === 'unavailable'}
    <div class="panel-card">
      <p class="achievement-state" role="status">Achievements are temporarily unavailable.</p>
    </div>
  {:else if data.achievements.achievements.total === 0}
    <div class="panel-card">
      <p class="achievement-state">No achievements are available yet.</p>
    </div>
  {:else}
    <ul class="achievement-list">
      {#each data.achievements.achievements.achievements as achievement (achievement.name)}
        <li class={['panel-card', 'achievement-card', { unlocked: achievement.unlocked }]}>
          <header>
            <h2>{achievement.name}</h2>
            <span class={['status-badge', { unlocked: achievement.unlocked }]}>
              {achievement.unlocked ? 'Unlocked' : 'Locked'}
            </span>
          </header>
          <p>{achievement.description}</p>
          {#if achievement.unlockedAt !== null}
            <small>Unlocked {formatTimestamp(achievement.unlockedAt)}</small>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .achievements-page {
    display: grid;
    gap: 1.5rem;
  }

  .page-header {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    align-items: flex-end;
    justify-content: space-between;
  }

  .page-title {
    margin: 0.35rem 0 0;
    font-family: var(--font-display);
    font-size: clamp(1.65rem, 3vw, 2.25rem);
    font-weight: 700;
    letter-spacing: -0.03em;
    line-height: 1.1;
  }

  .progress-pill {
    padding: 0.35rem 0.75rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: 999px;
    background: var(--panel, var(--paper-raised));
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    font-variant-numeric: tabular-nums;
  }

  .panel-card {
    padding: 1.25rem 1.4rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-panel, 12px);
    background: var(--panel, var(--paper-raised));
  }

  .achievement-state {
    margin: 0;
    color: var(--ink-muted);
  }

  .achievement-list {
    display: grid;
    gap: 0.85rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .achievement-card.unlocked {
    border-color: color-mix(
      in oklab,
      var(--ok, #7be0a7) 45%,
      var(--control-border, var(--rule-strong))
    );
  }

  .achievement-card header {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 0.75rem;
    align-items: baseline;
    justify-content: space-between;
  }

  .achievement-card h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.1rem;
    font-weight: 650;
    letter-spacing: -0.02em;
  }

  .status-badge {
    padding: 0.14rem 0.5rem;
    border: 1px solid var(--rule-strong);
    border-radius: 999px;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.65rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .status-badge.unlocked {
    border-color: color-mix(in oklab, var(--ok, #7be0a7) 50%, transparent);
    background: color-mix(in oklab, var(--ok, #7be0a7) 12%, transparent);
    color: var(--ok, #7be0a7);
  }

  .achievement-card p {
    margin: 0.65rem 0 0;
    color: var(--ink-muted);
    font-size: 0.875rem;
    line-height: 1.55;
  }

  .achievement-card small {
    display: block;
    margin-top: 0.85rem;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.72rem;
  }

  @media (min-width: 44rem) {
    .achievement-list {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
