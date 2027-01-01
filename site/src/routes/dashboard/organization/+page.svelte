<script lang="ts">
  import { formatProductLabel } from '../dashboard-view';
  import type { PageProps } from './$types';

  let { data, form }: PageProps = $props();
</script>

<svelte:head>
  <title>Organization - OMG Package Manager</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<section class="organization-page" aria-labelledby="organization-title">
  <header class="page-header">
    <div>
      <p class="page-kicker">Team workspace</p>
      <h1 id="organization-title" class="page-title">Organization</h1>
    </div>
  </header>

  {#if data.organization.status === 'verification-required'}
    <div class="panel-card">
      <p class="organization-message">
        Verify your email before opening an organization workspace.
      </p>
    </div>
  {:else if data.organization.status === 'individual'}
    <section class="panel-card organization-state" aria-labelledby="individual-title">
      <p class="state-label">
        {data.organization.tier === null
          ? 'Individual'
          : formatProductLabel(data.organization.tier)} account
      </p>
      <h2 id="individual-title">Built for your own machines.</h2>
      <p>
        Your analytics, achievements, machine fleet, and settings remain available. Employee
        membership starts with Team.
      </p>
      <a class="text-link" href="/#workflow">Explore features →</a>
    </section>
  {:else if data.organization.status === 'eligible'}
    <section class="panel-card organization-state" aria-labelledby="create-title">
      <p class="state-label">
        {formatProductLabel(data.organization.tier)} · {data.organization.maxSeats} seats
      </p>
      <h2 id="create-title">Name your workspace.</h2>
      <p>Create one organization for the employees covered by this subscription.</p>

      {#if form?.kind === 'organization-error'}
        <p class="form-error" role="alert">{form.message}</p>
      {/if}

      <form method="POST" action="?/createOrganization" class="organization-form">
        <label>
          <span>Workspace name</span>
          <input
            name="name"
            type="text"
            minlength="2"
            maxlength="80"
            autocomplete="organization"
            placeholder="Acme Engineering"
            required
          />
        </label>
        <label>
          <span>URL slug</span>
          <input
            name="slug"
            type="text"
            minlength="3"
            maxlength="48"
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            autocomplete="off"
            placeholder="acme-engineering"
            required
          />
        </label>
        <p class="form-hint">Lowercase letters, numbers, and single hyphens only.</p>
        <button type="submit">Create organization</button>
      </form>
    </section>
  {:else if data.organization.status === 'active' || data.organization.status === 'restricted'}
    <section class="panel-card organization-state" aria-labelledby="workspace-title">
      <div class="workspace-heading">
        <div>
          <p class="state-label">
            {data.organization.organization.tier === null
              ? 'Plan unavailable'
              : formatProductLabel(data.organization.organization.tier)}
            · {data.organization.organization.role}
          </p>
          <h2 id="workspace-title">{data.organization.organization.name}</h2>
        </div>
        <span
          class={['status-mark', { restricted: data.organization.status === 'restricted' }]}
        >
          {data.organization.status}
        </span>
      </div>

      {#if data.organization.status === 'restricted'}
        <p class="restriction" role="status">
          Membership growth is paused. Existing organization details remain available while the
          subscription is resolved.
        </p>
      {/if}

      <nav class="workspace-links" aria-label="Organization workspace">
        <a class="action-pill" href="/dashboard/organization/members/">
          Review people and invitations
        </a>
        <a class="action-pill" href="/dashboard/organization/usage/">Review usage and fleet</a>
        <a class="action-pill" href="/dashboard/organization/audit/">Review organization history</a>
      </nav>

      <dl class="organization-facts">
        <div>
          <dt>Seats in use</dt>
          <dd class="tabular">
            {data.organization.organization.maxSeats === null
              ? `${data.organization.organization.usedSeats} / unavailable`
              : `${data.organization.organization.usedSeats} / ${data.organization.organization.maxSeats}`}
          </dd>
        </div>
        <div>
          <dt>Your role</dt>
          <dd>{data.organization.organization.role}</dd>
        </div>
        <div>
          <dt>Workspace</dt>
          <dd class="mono">{data.organization.organization.slug}</dd>
        </div>
        <div>
          <dt>Plan</dt>
          <dd>
            {data.organization.organization.tier === null
              ? 'Unavailable'
              : formatProductLabel(data.organization.organization.tier)}
          </dd>
        </div>
      </dl>
    </section>
  {:else}
    <div class="panel-card">
      <p class="organization-message">
        Organization details are temporarily unavailable. Your individual account tools still work.
      </p>
    </div>
  {/if}
</section>

<style>
  .organization-page {
    display: grid;
    gap: 1.5rem;
  }

  .page-title {
    margin: 0.35rem 0 0;
    font-family: var(--font-display);
    font-size: clamp(1.65rem, 3vw, 2.25rem);
    font-weight: 700;
    letter-spacing: -0.03em;
    line-height: 1.1;
  }

  .panel-card {
    padding: 1.5rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-panel, 12px);
    background: var(--panel, var(--paper-raised));
  }

  .organization-message {
    margin: 0;
    color: var(--ink-muted);
  }

  .organization-state h2 {
    margin: 0.45rem 0 0;
    font-family: var(--font-display);
    font-size: clamp(1.35rem, 2.5vw, 1.85rem);
    font-weight: 650;
    letter-spacing: -0.03em;
    line-height: 1.15;
  }

  .organization-state > p:not(.state-label, .form-error, .form-hint, .restriction) {
    max-width: 38rem;
    margin: 0.85rem 0 1.25rem;
    color: var(--ink-muted);
    line-height: 1.6;
  }

  .state-label {
    margin: 0;
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.7rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .text-link {
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.8rem;
    font-weight: 500;
    text-decoration: none;
  }

  .text-link:hover {
    text-decoration: underline;
  }

  .organization-form {
    display: grid;
    gap: 1rem;
    max-width: 32rem;
    margin-top: 1.5rem;
  }

  .organization-form label {
    display: grid;
    gap: 0.4rem;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.75rem;
  }

  .organization-form input {
    min-width: 0;
    padding: 0.65rem 0.85rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: var(--paper);
    color: var(--ink);
    font: inherit;
    font-size: 0.875rem;
  }

  .organization-form input:focus {
    border-color: var(--signal);
    outline: 2px solid color-mix(in srgb, var(--signal) 24%, transparent);
    outline-offset: 2px;
  }

  .form-hint {
    margin: -0.35rem 0 0;
    color: var(--ink-muted);
    font-size: 0.75rem;
  }

  .form-error,
  .restriction {
    margin: 1rem 0 0;
    padding: 0.8rem 1rem;
    border: 1px solid color-mix(in oklab, var(--signal) 45%, transparent);
    border-radius: var(--radius-control, 6px);
    background: color-mix(in oklab, var(--signal) 8%, transparent);
    font-size: 0.85rem;
  }

  .organization-form button {
    width: fit-content;
    min-height: 2.5rem;
    padding: 0.6rem 1.1rem;
    border: 1px solid var(--signal);
    border-radius: var(--radius-control, 6px);
    background: var(--signal);
    color: var(--signal-ink);
    font-family: var(--font-mono);
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
  }

  .organization-form button:hover {
    background: var(--signal-hover);
  }

  .workspace-heading {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    align-items: flex-start;
    justify-content: space-between;
  }

  .status-mark {
    padding: 0.25rem 0.6rem;
    border: 1px solid color-mix(in oklab, var(--ok, #7be0a7) 50%, transparent);
    border-radius: 999px;
    background: color-mix(in oklab, var(--ok, #7be0a7) 12%, transparent);
    color: var(--ok, #7be0a7);
    font-family: var(--font-mono);
    font-size: 0.68rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .status-mark.restricted {
    border-color: var(--signal);
    background: color-mix(in oklab, var(--signal) 12%, transparent);
    color: var(--signal);
  }

  .workspace-links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.65rem;
    margin-top: 1.5rem;
  }

  .action-pill {
    display: inline-flex;
    align-items: center;
    min-height: 2.25rem;
    padding: 0.4rem 0.85rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: var(--paper);
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.76rem;
    text-decoration: none;
  }

  .action-pill:hover {
    border-color: var(--signal);
    color: var(--signal);
  }

  .organization-facts {
    display: grid;
    gap: 1rem 1.5rem;
    grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
    margin: 1.5rem 0 0;
    padding-top: 1.25rem;
    border-top: 1px solid var(--rule);
  }

  .organization-facts dt {
    color: var(--ink-muted);
    font-size: 0.72rem;
  }

  .organization-facts dd {
    margin: 0.25rem 0 0;
    font-size: 0.95rem;
    text-transform: capitalize;
  }

  .tabular {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .mono {
    font-family: var(--font-mono);
    text-transform: none !important;
  }
</style>
