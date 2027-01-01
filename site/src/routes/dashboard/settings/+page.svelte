<script lang="ts">
  import { SignOutView } from '../../../lib/sign-out.svelte';
  import type { PageProps } from './$types';
  import { formatTimestamp, providerLabel, verificationLabel } from '../dashboard-view';

  let { data, form }: PageProps = $props();
  const signOutView = new SignOutView();

  let currentTelemetryOptOut = $derived(
    form?.kind === 'telemetry-saved' ? form.optOut : (data.telemetryOptOut ?? null)
  );

  function downloadExport(filename: string, payloadJson: string): void {
    const blob = new Blob([payloadJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }
</script>

<svelte:head>
  <title>Account settings - OMG Package Manager</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<section class="settings-page" aria-labelledby="settings-title">
  <header class="page-header">
    <div>
      <p class="page-kicker">Account / Settings</p>
      <h1 id="settings-title" class="page-title">Account settings</h1>
    </div>
  </header>

  <section class="panel-card" aria-labelledby="profile-title">
    <div class="card-header">
      <h2 id="profile-title">Profile</h2>
      <span class={['status-pill', { verified: data.dashboard.user.emailVerified }]}>
        {verificationLabel(data.dashboard.user.emailVerified)}
      </span>
    </div>

    {#if form?.kind === 'profile-saved'}
      <p class="feedback-banner success" role="status">{form.message}</p>
    {:else if form?.kind === 'profile-error'}
      <p class="feedback-banner error" role="alert">{form.message}</p>
    {/if}

    <form method="POST" action="?/updateProfile" class="profile-form">
      <label class="field-label" for="settings-display-name">
        <span>Display name</span>
        <input
          id="settings-display-name"
          name="name"
          type="text"
          value={data.dashboard.user.name}
          minlength="2"
          maxlength="80"
          autocomplete="name"
          required
          class="text-input"
        />
      </label>
      <button type="submit" class="primary-button">Save display name</button>
    </form>

    <dl class="meta-facts">
      <div>
        <dt>Email address</dt>
        <dd class="mono">{data.dashboard.user.email}</dd>
      </div>
      <div>
        <dt>Account created</dt>
        <dd>{formatTimestamp(data.dashboard.user.createdAt)}</dd>
      </div>
    </dl>
  </section>

  <section class="panel-card" aria-labelledby="identities-sessions-title">
    <div class="card-header">
      <h2 id="identities-sessions-title">Connected Identities &amp; Sessions</h2>
    </div>

    <div class="sub-block">
      <h3>Connected identities</h3>
      {#if data.dashboard.accounts.length === 0}
        <p class="muted-copy">No connected identity is available.</p>
      {:else}
        <ul class="provider-list">
          {#each data.dashboard.accounts as account (account.provider)}
            <li class="provider-pill">{providerLabel(account.provider)}</li>
          {/each}
        </ul>
      {/if}
    </div>

    <div class="sub-block">
      <h3>Active browser sessions</h3>
      {#if data.dashboard.sessions.length === 0}
        <p class="muted-copy">No session rows are available.</p>
      {:else}
        <ul class="session-list">
          {#each data.dashboard.sessions as session (`${session.createdAt}-${session.expiresAt}-${session.isCurrent}`)}
            <li class="session-row">
              <header>
                <strong>{session.isCurrent ? 'Current session' : 'Other session'}</strong>
                <span>Expires {formatTimestamp(session.expiresAt)}</span>
              </header>
              <dl>
                <div>
                  <dt>Client</dt>
                  <dd>{session.userAgent ?? 'Unavailable'}</dd>
                </div>
                <div>
                  <dt>IP address</dt>
                  <dd class="mono">{session.ipAddress ?? 'Unavailable'}</dd>
                </div>
                <div>
                  <dt>Started</dt>
                  <dd>{formatTimestamp(session.createdAt)}</dd>
                </div>
              </dl>
            </li>
          {/each}
        </ul>
      {/if}
    </div>

    <div class="sub-block signout-block">
      {#if signOutView.error}
        <p class="feedback-banner error" role="alert">{signOutView.error}</p>
      {/if}
      <button
        type="button"
        class="secondary-button"
        onclick={() => void signOutView.signOut()}
        disabled={signOutView.pending}
      >
        {signOutView.pending ? 'Signing out…' : 'Sign out'}
      </button>
    </div>
  </section>

  <section class="panel-card" aria-labelledby="privacy-title">
    <div class="card-header">
      <h2 id="privacy-title">Privacy &amp; Telemetry</h2>
    </div>

    <div class="sub-block">
      <h3>CLI telemetry preference</h3>
      <p class="muted-copy">
        Control whether linked CLI runs record aggregate usage metrics for your account. Turning
        telemetry off never affects local CLI functionality.
      </p>

      {#if form?.kind === 'telemetry-saved'}
        <p class="feedback-banner success" role="status">{form.message}</p>
      {:else if form?.kind === 'telemetry-error'}
        <p class="feedback-banner error" role="alert">{form.message}</p>
      {/if}

      <form method="POST" action="?/updateTelemetry" class="inline-action-form">
        <input
          type="hidden"
          name="optOut"
          value={currentTelemetryOptOut === true ? 'false' : 'true'}
        />
        <span class="telemetry-state">
          Status:
          <strong>
            {#if currentTelemetryOptOut === true}
              Opted out
            {:else if currentTelemetryOptOut === false}
              Enabled
            {:else}
              Unavailable
            {/if}
          </strong>
        </span>
        <button type="submit" class="secondary-button">
          {currentTelemetryOptOut === true ? 'Enable telemetry' : 'Opt out of telemetry'}
        </button>
      </form>
    </div>

    <div class="sub-block">
      <h3>Export your data</h3>
      <p class="muted-copy">
        Generate a portable JSON copy of your profile, linked machines, and usage records.
      </p>

      {#if form?.kind === 'export-error'}
        <p class="feedback-banner error" role="alert">{form.message}</p>
      {:else if form?.kind === 'export-ready'}
        <div class="export-ready">
          <p class="feedback-banner success" role="status">{form.message}</p>
          <button
            type="button"
            class="primary-button"
            onclick={() => downloadExport(form.filename, form.payloadJson)}
          >
            Download {form.filename}
          </button>
        </div>
      {/if}

      <form method="POST" action="?/exportData" class="inline-action-form">
        <button type="submit" class="secondary-button">Request data export</button>
      </form>
    </div>
  </section>

  <section class="panel-card danger-card" aria-labelledby="danger-title">
    <div class="card-header">
      <h2 id="danger-title">Danger Zone</h2>
    </div>
    <p class="muted-copy">
      Permanently delete your telemetry events, usage history, linked machines, and active sessions.
      This action cannot be undone.
    </p>

    {#if form?.kind === 'delete-error'}
      <p class="feedback-banner error" role="alert">{form.message}</p>
    {/if}

    <form method="POST" action="?/deleteAccount" class="danger-form">
      <label class="field-label" for="delete-confirmation">
        <span>Type <code>DELETE</code> to confirm</span>
        <input
          id="delete-confirmation"
          name="confirmation"
          type="text"
          autocomplete="off"
          placeholder="DELETE"
          required
          class="text-input"
        />
      </label>

      <label class="checkbox-label">
        <input type="checkbox" name="confirm" value="yes" required />
        <span>I understand this permanently deletes my account data and cannot be reversed.</span>
      </label>

      <button type="submit" class="danger-button">Delete account data</button>
    </form>
  </section>
</section>

<style>
  .settings-page {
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
    display: grid;
    gap: 1.1rem;
    padding: 1.4rem 1.5rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-panel, 12px);
    background: var(--panel, var(--paper-raised));
  }

  .danger-card {
    border-color: color-mix(in oklab, var(--danger) 45%, var(--control-border, var(--rule-strong)));
  }

  .card-header {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    align-items: center;
    justify-content: space-between;
  }

  .panel-card h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.2rem;
    font-weight: 650;
    letter-spacing: -0.02em;
  }

  .danger-card h2 {
    color: var(--danger);
  }

  .panel-card h3 {
    margin: 0;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--ink);
  }

  .status-pill {
    padding: 0.15rem 0.55rem;
    border: 1px solid var(--rule-strong);
    border-radius: 999px;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.68rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .status-pill.verified {
    border-color: color-mix(in oklab, var(--ok, #7be0a7) 50%, transparent);
    background: color-mix(in oklab, var(--ok, #7be0a7) 12%, transparent);
    color: var(--ok, #7be0a7);
  }

  .feedback-banner {
    margin: 0;
    padding: 0.75rem 0.9rem;
    border: 1px solid var(--rule-strong);
    border-radius: var(--radius-control, 6px);
    font-size: 0.84rem;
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

  .profile-form,
  .danger-form {
    display: grid;
    gap: 0.85rem;
    max-width: 28rem;
  }

  .field-label {
    display: grid;
    gap: 0.4rem;
    color: var(--ink-muted);
    font-size: 0.8rem;
  }

  .field-label code {
    font-family: var(--font-mono);
    color: var(--danger);
  }

  .text-input {
    width: 100%;
    padding: 0.6rem 0.85rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: var(--paper);
    color: var(--ink);
    font-size: 0.875rem;
  }

  .text-input:focus {
    border-color: var(--signal);
  }

  .checkbox-label {
    display: flex;
    gap: 0.6rem;
    align-items: flex-start;
    color: var(--ink-body);
    font-size: 0.82rem;
    line-height: 1.45;
  }

  .checkbox-label input {
    margin-top: 0.2rem;
  }

  .meta-facts {
    display: grid;
    gap: 0.85rem 1.5rem;
    grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
    margin: 0.25rem 0 0;
    padding-top: 1rem;
    border-top: 1px solid var(--rule);
  }

  dt {
    color: var(--ink-muted);
    font-size: 0.72rem;
  }

  dd {
    margin: 0.2rem 0 0;
    font-size: 0.875rem;
    overflow-wrap: anywhere;
  }

  .mono {
    font-family: var(--font-mono);
  }

  .sub-block {
    display: grid;
    gap: 0.65rem;
    padding-top: 1rem;
    border-top: 1px solid var(--rule);
  }

  .sub-block:first-of-type {
    padding-top: 0;
    border-top: 0;
  }

  .muted-copy {
    margin: 0;
    color: var(--ink-muted);
    font-size: 0.85rem;
    line-height: 1.55;
  }

  .provider-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .provider-pill {
    padding: 0.3rem 0.7rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: var(--paper);
    font-family: var(--font-mono);
    font-size: 0.78rem;
  }

  .session-list {
    display: grid;
    gap: 0.75rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .session-row {
    padding: 0.95rem 1.1rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius-control, 6px);
    background: var(--paper);
  }

  .session-row header {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1rem;
    justify-content: space-between;
  }

  .session-row header span {
    color: var(--ink-muted);
    font-size: 0.75rem;
  }

  .session-row dl {
    display: grid;
    gap: 0.75rem 1.25rem;
    grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
    margin: 0.85rem 0 0;
  }

  .inline-action-form {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1rem;
    align-items: center;
  }

  .telemetry-state {
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.8rem;
  }

  .telemetry-state strong {
    color: var(--ink);
  }

  .export-ready {
    display: grid;
    gap: 0.65rem;
    justify-items: start;
  }

  .primary-button,
  .secondary-button,
  .danger-button {
    width: fit-content;
    min-height: 2.4rem;
    padding: 0.5rem 0.95rem;
    border-radius: var(--radius-control, 6px);
    font-family: var(--font-mono);
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
  }

  .primary-button {
    border: 1px solid var(--signal);
    background: var(--signal);
    color: var(--signal-ink);
  }

  .primary-button:hover:not(:disabled) {
    background: var(--signal-hover);
  }

  .secondary-button {
    border: 1px solid var(--control-border, var(--rule-strong));
    background: var(--paper);
    color: var(--ink);
  }

  .secondary-button:hover:not(:disabled) {
    border-color: var(--signal);
    color: var(--signal);
  }

  .danger-button {
    border: 1px solid var(--danger);
    background: color-mix(in oklab, var(--danger) 14%, transparent);
    color: var(--danger);
  }

  .danger-button:hover:not(:disabled) {
    background: color-mix(in oklab, var(--danger) 24%, transparent);
  }

  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
</style>
