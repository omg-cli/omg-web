<script lang="ts">
  import type { PageProps } from './$types';
  import { formatCount, formatDuration, streakLabel } from '../dashboard-view';

  let { data }: PageProps = $props();
</script>

<svelte:head>
  <title>Account analytics - OMG Package Manager</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<section class="analytics-page" aria-labelledby="analytics-title">
  <header class="page-header">
    <div>
      <p class="page-kicker">Account / Analytics</p>
      <h1 id="analytics-title" class="page-title">Account analytics</h1>
    </div>

    {#if data.analytics.status === 'available'}
      <div class="export-links" aria-label="Usage exports">
        <a href="/dashboard/analytics/export/csv">Download CSV</a>
        <a href="/dashboard/analytics/export/json">Download JSON</a>
      </div>
    {/if}
  </header>

  {#if data.analytics.status === 'verification-required'}
    <div class="panel-card">
      <p class="analytics-state">Verify your email to access usage analytics.</p>
    </div>
  {:else if data.analytics.status === 'unavailable'}
    <div class="panel-card">
      <p class="analytics-state" role="status">Analytics are temporarily unavailable.</p>
    </div>
  {:else}
    <dl class="metric-grid">
      <div>
        <dt>Commands</dt>
        <dd>{formatCount(data.analytics.analytics.totals.commands)}</dd>
      </div>
      <div>
        <dt>Packages installed</dt>
        <dd>{formatCount(data.analytics.analytics.totals.packagesInstalled)}</dd>
      </div>
      <div>
        <dt>Packages searched</dt>
        <dd>{formatCount(data.analytics.analytics.totals.packagesSearched)}</dd>
      </div>
      <div>
        <dt>Runtime switches</dt>
        <dd>{formatCount(data.analytics.analytics.totals.runtimeSwitches)}</dd>
      </div>
      <div>
        <dt>SBOMs generated</dt>
        <dd>{formatCount(data.analytics.analytics.totals.sbomsGenerated)}</dd>
      </div>
      <div>
        <dt>Vulnerabilities found</dt>
        <dd>{formatCount(data.analytics.analytics.totals.vulnerabilitiesFound)}</dd>
      </div>
      <div>
        <dt>Time saved</dt>
        <dd>{formatDuration(data.analytics.analytics.totals.timeSavedMs)}</dd>
      </div>
      <div>
        <dt>Current streak</dt>
        <dd>{streakLabel(data.analytics.analytics.streaks.current)}</dd>
      </div>
      <div>
        <dt>Longest streak</dt>
        <dd>{streakLabel(data.analytics.analytics.streaks.longest)}</dd>
      </div>
    </dl>

    <section class="panel-card" aria-labelledby="dimensions-title">
      <h2 id="dimensions-title">Usage dimensions</h2>
      <dl class="sub-grid">
        <div>
          <dt>Top package</dt>
          <dd>{data.analytics.analytics.dimensions.topPackage ?? 'Unavailable'}</dd>
        </div>
        <div>
          <dt>Top runtime</dt>
          <dd>{data.analytics.analytics.dimensions.topRuntime ?? 'Unavailable'}</dd>
        </div>
        <div>
          <dt>Usage percentile</dt>
          <dd>
            {data.analytics.analytics.dimensions.percentile === null
              ? 'Unavailable'
              : `Percentile ${data.analytics.analytics.dimensions.percentile}`}
          </dd>
        </div>
      </dl>
    </section>

    <section class="panel-card" aria-labelledby="breakdown-title">
      <h2 id="breakdown-title">Command breakdown</h2>
      <dl class="sub-grid">
        <div>
          <dt>Installed</dt>
          <dd>{formatCount(data.analytics.analytics.breakdown.installed)}</dd>
        </div>
        <div>
          <dt>Searched</dt>
          <dd>{formatCount(data.analytics.analytics.breakdown.searched)}</dd>
        </div>
        <div>
          <dt>Switched</dt>
          <dd>{formatCount(data.analytics.analytics.breakdown.switched)}</dd>
        </div>
        <div>
          <dt>SBOM</dt>
          <dd>{formatCount(data.analytics.analytics.breakdown.sbom)}</dd>
        </div>
        <div>
          <dt>Vulnerabilities</dt>
          <dd>{formatCount(data.analytics.analytics.breakdown.vulnerabilities)}</dd>
        </div>
      </dl>
    </section>

    <section class="panel-card" aria-labelledby="daily-title">
      <h2 id="daily-title">Daily activity</h2>
      {#if data.analytics.analytics.daily.length === 0}
        <p class="analytics-state">No daily activity has been reported yet.</p>
      {:else}
        <div class="table-scroll" role="region" aria-label="Daily account usage">
          <table>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Commands</th>
                <th scope="col">Time saved</th>
              </tr>
            </thead>
            <tbody>
              {#each data.analytics.analytics.daily as day (day.date)}
                <tr>
                  <th scope="row">{day.date}</th>
                  <td>{formatCount(day.commands)}</td>
                  <td>{formatDuration(day.timeSavedMs)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </section>
  {/if}
</section>

<style>
  .analytics-page {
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

  .export-links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .export-links a {
    display: inline-flex;
    align-items: center;
    min-height: 2.25rem;
    padding: 0.4rem 0.85rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: var(--panel, var(--paper-raised));
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    text-decoration: none;
  }

  .export-links a:hover {
    border-color: var(--signal);
    color: var(--signal);
  }

  .metric-grid {
    display: grid;
    gap: 0.75rem;
    grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
    margin: 0;
  }

  .metric-grid > div {
    min-width: 0;
    padding: 1.1rem 1.25rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-panel, 12px);
    background: var(--panel, var(--paper-raised));
  }

  .metric-grid dt,
  .sub-grid dt {
    color: var(--ink-muted);
    font-size: 0.72rem;
  }

  .metric-grid dd,
  .sub-grid dd {
    margin: 0.35rem 0 0;
    font-family: var(--font-mono);
    font-size: 1.15rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }

  .panel-card {
    padding: 1.35rem 1.5rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-panel, 12px);
    background: var(--panel, var(--paper-raised));
  }

  .panel-card h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.15rem;
    font-weight: 650;
    letter-spacing: -0.02em;
  }

  .sub-grid {
    display: grid;
    gap: 1rem 1.5rem;
    grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
    margin: 1rem 0 0;
    padding-top: 1rem;
    border-top: 1px solid var(--rule);
  }

  .analytics-state {
    margin: 0.75rem 0 0;
    color: var(--ink-muted);
  }

  .table-scroll {
    margin-top: 1rem;
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }

  th,
  td {
    padding: 0.75rem 0.85rem;
    border-bottom: 1px solid var(--rule);
    text-align: left;
  }

  th {
    color: var(--ink-muted);
    font-weight: 500;
  }

  td {
    font-family: var(--font-mono);
  }
</style>
