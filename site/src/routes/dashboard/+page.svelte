<script lang="ts">
  import type { PageProps } from './$types';
  import {
    formatCount,
    formatDuration,
    formatProductLabel,
    formatTimestamp,
    machineAllowanceLabel,
    streakLabel,
    verificationLabel,
  } from './dashboard-view';

  let { data }: PageProps = $props();
</script>

<svelte:head>
  <title>Dashboard - OMG Package Manager</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<section class="overview-page" aria-labelledby="dashboard-title">
  <header class="page-header">
    <div>
      <p class="page-kicker">Account</p>
      <h1 id="dashboard-title" class="page-title">Account overview</h1>
    </div>
    {#if data.licensing.status === 'available' && data.licensing.summary.isAdmin}
      <a class="header-pill-link" href="/admin/">Admin console →</a>
    {/if}
  </header>

  {#if data.licensing.status === 'verification-required'}
    <p class="status-banner" role="status">
      Verify your email address to unlock synced machine data and 30-day usage telemetry.
    </p>
  {:else if data.licensing.status === 'unavailable'}
    <p class="status-banner" role="status">
      Account telemetry is temporarily unavailable. Your workspace overview remains accessible.
    </p>
  {/if}

  <div class="kpi-grid" aria-label="30-day usage summary">
    <a class="kpi-card" href="/dashboard/analytics/">
      <span class="kpi-label">Commands (30d)</span>
      <strong class="kpi-value">
        {data.licensing.status === 'available'
          ? formatCount(data.licensing.summary.usage.totalCommands)
          : '—'}
      </strong>
      <span class="kpi-sub">
        {data.licensing.status === 'available'
          ? `Streak: ${streakLabel(data.licensing.summary.usage.currentStreak)}`
          : 'View analytics'}
      </span>
    </a>

    <a class="kpi-card" href="/dashboard/analytics/">
      <span class="kpi-label">Packages</span>
      <strong class="kpi-value">
        {data.licensing.status === 'available'
          ? formatCount(data.licensing.summary.usage.packagesInstalled)
          : '—'}
      </strong>
      <span class="kpi-sub">
        {data.licensing.status === 'available' && data.licensing.summary.usage.topPackage
          ? `Top: ${data.licensing.summary.usage.topPackage}`
          : 'Installed via CLI'}
      </span>
    </a>

    <a class="kpi-card" href="/dashboard/analytics/">
      <span class="kpi-label">Time saved</span>
      <strong class="kpi-value">
        {data.licensing.status === 'available'
          ? formatDuration(data.licensing.summary.usage.timeSavedMs)
          : '—'}
      </strong>
      <span class="kpi-sub">
        {data.licensing.status === 'available'
          ? `${formatCount(data.licensing.summary.usage.runtimeSwitches)} runtime switches`
          : 'Across linked runs'}
      </span>
    </a>

    <a class="kpi-card" href="/dashboard/machines/">
      <span class="kpi-label">Active machines</span>
      <strong class="kpi-value">
        {data.licensing.status === 'available'
          ? machineAllowanceLabel(
              data.licensing.summary.activeMachines,
              data.licensing.summary.maxMachines
            )
          : '—'}
      </strong>
      <span class="kpi-sub">Manage linked devices</span>
    </a>
  </div>

  <div class="overview-cards">
    <section class="panel-card" aria-labelledby="connect-cli-title">
      <div class="card-header">
        <h2 id="connect-cli-title">Connect CLI</h2>
        <span class="card-tag">Optional</span>
      </div>
      <p class="card-copy">
        Link your workstation from the terminal to sync machines and 30-day usage stats. OMG CLI
        continues to work locally without signing in.
      </p>
      <pre class="cli-snippet"><code
          >$ omg login
$ omg status</code
        ></pre>
      <div class="card-actions">
        <a class="card-link" href="/dashboard/machines/">View linked machines →</a>
        <a class="card-link" href="/dashboard/achievements/">View achievements →</a>
      </div>
    </section>

    <section class="panel-card" aria-labelledby="account-plan-title">
      <div class="card-header">
        <h2 id="account-plan-title">Account &amp; Plan</h2>
        {#if data.licensing.status === 'available'}
          <span class="card-tag active">{formatProductLabel(data.licensing.summary.tier)}</span>
        {/if}
      </div>

      <dl class="facts-list">
        <div>
          <dt>Name</dt>
          <dd>{data.user.name}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd class="mono">{data.user.email}</dd>
        </div>
        <div>
          <dt>Email status</dt>
          <dd>{verificationLabel(data.user.emailVerified)}</dd>
        </div>
        <div>
          <dt>Member since</dt>
          <dd>{formatTimestamp(data.user.createdAt)}</dd>
        </div>
        {#if data.licensing.status === 'available'}
          <div>
            <dt>Account status</dt>
            <dd>{formatProductLabel(data.licensing.summary.status)}</dd>
          </div>
          <div>
            <dt>Top runtime</dt>
            <dd class="mono">{data.licensing.summary.usage.topRuntime ?? 'Unavailable'}</dd>
          </div>
        {/if}
      </dl>

      <div class="card-actions">
        <a class="card-link" href="/dashboard/settings/">Account settings →</a>
        {#if data.licensing.status === 'available' && (data.licensing.summary.tier === 'team' || data.licensing.summary.tier === 'enterprise')}
          <a class="card-link" href="/dashboard/organization/">Organization workspace →</a>
        {/if}
      </div>
    </section>
  </div>
</section>

<style>
  .overview-page {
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

  .header-pill-link {
    display: inline-flex;
    align-items: center;
    padding: 0.45rem 0.85rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: var(--panel, var(--paper-raised));
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.78rem;
    text-decoration: none;
  }

  .header-pill-link:hover {
    border-color: var(--signal);
    color: var(--signal);
  }

  .status-banner {
    margin: 0;
    padding: 0.85rem 1rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: var(--panel, var(--paper-raised));
    color: var(--ink-muted);
    font-size: 0.875rem;
  }

  .kpi-grid {
    display: grid;
    gap: 0.85rem;
    grid-template-columns: repeat(auto-fit, minmax(11.5rem, 1fr));
  }

  .kpi-card {
    display: grid;
    gap: 0.35rem;
    padding: 1.15rem 1.25rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-panel, 12px);
    background: var(--panel, var(--paper-raised));
    text-decoration: none;
    transition: border-color 140ms ease;
  }

  .kpi-card:hover {
    border-color: var(--signal);
  }

  .kpi-label {
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .kpi-value {
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 1.6rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
    line-height: 1.15;
  }

  .kpi-sub {
    color: var(--ink-muted);
    font-size: 0.78rem;
    overflow-wrap: anywhere;
  }

  .overview-cards {
    display: grid;
    gap: 1.25rem;
  }

  .panel-card {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1.35rem 1.5rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-panel, 12px);
    background: var(--panel, var(--paper-raised));
  }

  .card-header {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    align-items: center;
    justify-content: space-between;
  }

  .card-header h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.15rem;
    font-weight: 650;
    letter-spacing: -0.02em;
  }

  .card-tag {
    padding: 0.15rem 0.55rem;
    border: 1px solid var(--rule-strong);
    border-radius: 999px;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.68rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .card-tag.active {
    border-color: color-mix(in oklab, var(--ok, #7be0a7) 50%, transparent);
    background: color-mix(in oklab, var(--ok, #7be0a7) 12%, transparent);
    color: var(--ok, #7be0a7);
  }

  .card-copy {
    margin: 0;
    color: var(--ink-body);
    font-size: 0.875rem;
    line-height: 1.6;
  }

  .cli-snippet {
    margin: 0;
    padding: 0.85rem 1rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius-control, 6px);
    background: var(--paper);
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.82rem;
    line-height: 1.6;
    overflow-x: auto;
  }

  .facts-list {
    display: grid;
    gap: 0.85rem 1.5rem;
    grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
    margin: 0;
  }

  .facts-list dt {
    color: var(--ink-muted);
    font-size: 0.72rem;
  }

  .facts-list dd {
    margin: 0.2rem 0 0;
    font-size: 0.875rem;
    overflow-wrap: anywhere;
  }

  .mono {
    font-family: var(--font-mono);
  }

  .card-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1.25rem;
    margin-top: auto;
    padding-top: 0.85rem;
    border-top: 1px solid var(--rule);
  }

  .card-link {
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.78rem;
    font-weight: 500;
    text-decoration: none;
  }

  .card-link:hover {
    text-decoration: underline;
  }

  @media (min-width: 48rem) {
    .overview-cards {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
