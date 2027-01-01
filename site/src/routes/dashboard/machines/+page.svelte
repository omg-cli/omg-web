<script lang="ts">
  import type { PageProps } from './$types';
  import { formatTimestamp } from '../dashboard-view';

  let { data, form }: PageProps = $props();
</script>

<svelte:head>
  <title>Account machines - OMG Package Manager</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<section class="machines-page" aria-labelledby="machines-title">
  <header class="page-header">
    <div>
      <p class="page-kicker">Account / Machines</p>
      <h1 id="machines-title" class="page-title">Active machines</h1>
    </div>
    {#if data.machines.status === 'available'}
      <span class="allowance-pill">
        {data.machines.machines.active} of {data.machines.machines.allowance} active
      </span>
    {/if}
  </header>

  {#if form?.kind === 'machine-revoked'}
    <p class="feedback-banner success" role="status">{form.message}</p>
  {:else if form?.kind === 'machine-error'}
    <p class="feedback-banner error" role="alert">{form.message}</p>
  {/if}

  {#if data.machines.status === 'verification-required'}
    <div class="panel-card">
      <p class="machine-state">Verify your email to access machine data.</p>
    </div>
  {:else if data.machines.status === 'unavailable'}
    <div class="panel-card">
      <p class="machine-state" role="status">Machine data is temporarily unavailable.</p>
    </div>
  {:else if data.machines.machines.machines.length === 0}
    <div class="panel-card empty-card">
      <p class="machine-state">No active machines are linked to this account.</p>
      <p class="empty-copy">
        Link a workstation from the CLI to view its status, OS, and OMG version here:
      </p>
      <pre class="cli-snippet"><code
          >$ omg login
$ omg status</code
        ></pre>
    </div>
  {:else}
    <ul class="machine-list">
      {#each data.machines.machines.machines as machine (`${machine.hostname ?? 'unnamed'}-${machine.firstSeenAt}`)}
        <li class="panel-card machine-card">
          <header class="machine-header">
            <div>
              <h2>{machine.hostname ?? 'Unnamed machine'}</h2>
              <span class="last-seen">Last seen {formatTimestamp(machine.lastSeenAt)}</span>
            </div>
            <form method="POST" action="?/revokeMachine" class="revoke-form">
              <input type="hidden" name="hostname" value={machine.hostname ?? ''} />
              <input type="hidden" name="firstSeenAt" value={machine.firstSeenAt} />
              <button type="submit" class="revoke-button">Revoke</button>
            </form>
          </header>
          <dl class="machine-facts">
            <div>
              <dt>Operating system</dt>
              <dd>{machine.operatingSystem ?? 'Unavailable'}</dd>
            </div>
            <div>
              <dt>Architecture</dt>
              <dd>{machine.architecture ?? 'Unavailable'}</dd>
            </div>
            <div>
              <dt>OMG version</dt>
              <dd>{machine.version ?? 'Unavailable'}</dd>
            </div>
            <div>
              <dt>First seen</dt>
              <dd>{formatTimestamp(machine.firstSeenAt)}</dd>
            </div>
          </dl>
        </li>
      {/each}
    </ul>
  {/if}

  <p class="page-footnote">
    Need to review browser sessions or privacy controls? Visit
    <a href="/dashboard/settings/">Account settings</a>.
  </p>
</section>

<style>
  .machines-page {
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

  .allowance-pill {
    padding: 0.35rem 0.75rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: 999px;
    background: var(--panel, var(--paper-raised));
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    font-variant-numeric: tabular-nums;
  }

  .feedback-banner {
    margin: 0;
    padding: 0.85rem 1rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    font-size: 0.875rem;
  }

  .feedback-banner.success {
    border-color: color-mix(in oklab, var(--ok, #7be0a7) 50%, transparent);
    background: color-mix(in oklab, var(--ok, #7be0a7) 10%, transparent);
    color: var(--ok, #7be0a7);
  }

  .feedback-banner.error {
    border-color: color-mix(in oklab, var(--danger) 50%, transparent);
    background: color-mix(in oklab, var(--danger) 10%, transparent);
    color: var(--danger);
  }

  .panel-card {
    padding: 1.35rem 1.5rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-panel, 12px);
    background: var(--panel, var(--paper-raised));
  }

  .empty-card {
    display: grid;
    gap: 0.85rem;
  }

  .machine-state {
    margin: 0;
    color: var(--ink);
    font-weight: 500;
  }

  .empty-copy {
    margin: 0;
    color: var(--ink-muted);
    font-size: 0.875rem;
    line-height: 1.55;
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

  .machine-list {
    display: grid;
    gap: 1rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .machine-header {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1.5rem;
    align-items: flex-start;
    justify-content: space-between;
  }

  .machine-header h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.15rem;
    font-weight: 650;
    letter-spacing: -0.02em;
  }

  .last-seen {
    display: block;
    margin-top: 0.25rem;
    color: var(--ink-muted);
    font-size: 0.75rem;
  }

  .revoke-form {
    margin: 0;
  }

  .revoke-button {
    min-height: 2.15rem;
    padding: 0.35rem 0.8rem;
    border: 1px solid color-mix(in oklab, var(--danger) 45%, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: transparent;
    color: var(--danger);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    font-weight: 500;
    cursor: pointer;
    transition:
      background-color 140ms ease,
      border-color 140ms ease;
  }

  .revoke-button:hover {
    border-color: var(--danger);
    background: color-mix(in oklab, var(--danger) 12%, transparent);
  }

  .machine-facts {
    display: grid;
    gap: 1rem 1.5rem;
    grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
    margin: 1.25rem 0 0;
    padding-top: 1.1rem;
    border-top: 1px solid var(--rule);
  }

  .machine-facts dt {
    color: var(--ink-muted);
    font-size: 0.72rem;
  }

  .machine-facts dd {
    margin: 0.25rem 0 0;
    font-family: var(--font-mono);
    font-size: 0.84rem;
    overflow-wrap: anywhere;
  }

  .page-footnote {
    margin: 0;
    color: var(--ink-muted);
    font-size: 0.82rem;
  }

  .page-footnote a {
    color: var(--signal);
  }
</style>
