<script lang="ts">
  import {
    MAX_LOGIN_EMAIL_CHARACTERS,
    MAX_LOGIN_PASSWORD_CHARACTERS,
  } from '../../../../shared/login-credentials';
  import { SECURITY_ORIGIN, SITE_HOSTNAME } from '../../../../shared/public-site';
  import GitHubMark from '../../lib/components/GitHubMark.svelte';
  import { LoginView } from '../../lib/login-view.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  const view = new LoginView(() => data.next);

  let signupHref = $derived(
    data.next && data.next !== '/dashboard/'
      ? `/signup/?next=${encodeURIComponent(data.next)}`
      : '/signup/'
  );
</script>

<svelte:head>
  <title>Sign in - OMG Package Manager</title>
  <meta
    name="description"
    content="Sign in to OMG with GitHub to manage linked CLI workstations, view 30-day usage stats, and access team workspaces."
  />
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main id="main-content" class="auth-shell">
  <section class="auth-card" aria-labelledby="login-title">
    <p class="page-kicker">Optional account</p>
    <h1 id="login-title" class="auth-title">Sign in to OMG</h1>
    <p class="auth-lead">
      Connect your GitHub identity to manage linked machines, view 30-day CLI stats, and access team
      workspaces.
    </p>

    <div class="auth-benefits" aria-label="Why sign in">
      <p class="benefits-heading">Why sign in (optional)</p>
      <ul>
        <li>Sync linked CLI machines across workstations</li>
        <li>Track 30-day usage stats &amp; time saved</li>
        <li>Manage team organizations &amp; member seats</li>
      </ul>
      <p class="cli-reassurance">
        <span class="status-dot" aria-hidden="true"></span>
        OMG CLI works without an account — local installs never require sign-in.
      </p>
    </div>

    <button
      type="button"
      class="github-primary-button"
      onclick={() => void view.github()}
      disabled={view.pending}
    >
      <GitHubMark />
      {view.githubPending ? 'Redirecting to GitHub…' : 'Continue with GitHub'}
    </button>

    {#if view.error}
      <p role="alert" class="auth-error">{view.error}</p>
    {/if}

    <details class="legacy-disclosure">
      <summary>Sign in with email &amp; password</summary>
      <div class="legacy-body">
        <p class="legacy-hint">
          For legacy email accounts only. If you created your account with GitHub, use the button
          above. Need help recovering access? Email
          <a href="mailto:support@latham.cloud">support@latham.cloud</a>.
        </p>

        <form onsubmit={event => void view.submit(event)} class="login-form">
          <label class="login-label" for="login-email">
            <span>Email address</span>
            <input
              id="login-email"
              type="email"
              bind:value={view.email}
              autocomplete="email"
              maxlength={MAX_LOGIN_EMAIL_CHARACTERS}
              required
              class="login-input"
            />
          </label>
          <label class="login-label" for="login-password">
            <span>Password</span>
            <input
              id="login-password"
              type="password"
              bind:value={view.password}
              autocomplete="current-password"
              maxlength={MAX_LOGIN_PASSWORD_CHARACTERS}
              required
              class="login-input"
            />
          </label>
          <button type="submit" class="login-submit" disabled={view.pending}>
            {view.emailPending ? 'Signing in…' : 'Sign in with email'}
          </button>
        </form>
      </div>
    </details>

    <p class="auth-switch">
      New to OMG accounts?
      <a href={signupHref}>Create an account</a>
    </p>
    <p class="auth-switch">
      Looking for the CVE, MCP &amp; CI/CD Security Portal?
      <a href={`${SECURITY_ORIGIN}/account?mode=login`} rel="noopener noreferrer"
        >Sign in on security.{SITE_HOSTNAME}</a
      >
    </p>
  </section>
</main>

<style>
  .auth-shell {
    display: grid;
    min-height: calc(100dvh - 4rem);
    place-items: center;
    padding: clamp(1.5rem, 6vw, 4rem) clamp(1rem, 4vw, 2rem);
  }

  .auth-card {
    width: 100%;
    max-width: 28rem;
    padding: clamp(1.5rem, 4vw, 2.25rem);
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-panel, 12px);
    background: var(--panel, var(--paper-raised));
  }

  .auth-title {
    margin: 0.5rem 0 0;
    font-family: var(--font-display);
    font-size: clamp(1.75rem, 3.5vw, 2.25rem);
    font-weight: 700;
    letter-spacing: -0.03em;
    line-height: 1.1;
  }

  .auth-lead {
    margin: 0.75rem 0 0;
    color: var(--ink-body);
    font-size: 0.9375rem;
    line-height: 1.6;
  }

  .auth-benefits {
    margin: 1.5rem 0;
    padding: 1rem 1.125rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius-control, 6px);
    background: var(--paper);
  }

  .benefits-heading {
    margin: 0 0 0.6rem;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.7rem;
    font-weight: 500;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .auth-benefits ul {
    display: grid;
    gap: 0.35rem;
    margin: 0;
    padding-left: 1.1rem;
    color: var(--ink-body);
    font-size: 0.84rem;
    line-height: 1.5;
  }

  .cli-reassurance {
    display: flex;
    gap: 0.5rem;
    align-items: baseline;
    margin: 0.85rem 0 0;
    padding-top: 0.75rem;
    border-top: 1px solid var(--rule);
    color: var(--ink-muted);
    font-size: 0.78rem;
    line-height: 1.5;
  }

  .status-dot {
    display: inline-block;
    width: 0.45rem;
    height: 0.45rem;
    flex-shrink: 0;
    border-radius: 50%;
    background: var(--ok, #7be0a7);
  }

  .github-primary-button {
    display: flex;
    gap: 0.65rem;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 2.85rem;
    padding: 0.75rem 1.25rem;
    border: 1px solid var(--signal);
    border-radius: var(--radius-control, 6px);
    background: var(--signal);
    color: var(--signal-ink);
    font-family: var(--font-mono);
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    transition:
      background-color 140ms ease,
      border-color 140ms ease;
  }

  .github-primary-button:hover:not(:disabled) {
    border-color: var(--signal-hover);
    background: var(--signal-hover);
  }

  .github-primary-button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .auth-error {
    margin: 1rem 0 0;
    padding: 0.75rem 0.9rem;
    border: 1px solid color-mix(in oklab, var(--danger) 45%, transparent);
    border-radius: var(--radius-control, 6px);
    background: color-mix(in oklab, var(--danger) 10%, transparent);
    color: var(--danger);
    font-size: 0.84rem;
  }

  .legacy-disclosure {
    margin-top: 1.5rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--rule);
  }

  .legacy-disclosure summary {
    display: inline-flex;
    gap: 0.45rem;
    align-items: center;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.78rem;
    cursor: pointer;
    list-style: none;
  }

  .legacy-disclosure summary::-webkit-details-marker {
    display: none;
  }

  .legacy-disclosure summary::before {
    content: '';
    display: inline-block;
    width: 0.4rem;
    height: 0.4rem;
    border-right: 1.5px solid currentColor;
    border-bottom: 1.5px solid currentColor;
    transform: rotate(-45deg);
    transition: transform 140ms ease;
  }

  .legacy-disclosure[open] summary::before {
    transform: rotate(45deg);
  }

  .legacy-disclosure summary:hover {
    color: var(--ink);
  }

  .legacy-body {
    margin-top: 1rem;
  }

  .legacy-hint {
    margin: 0 0 1rem;
    color: var(--ink-muted);
    font-size: 0.8rem;
    line-height: 1.55;
  }

  .legacy-hint a {
    color: var(--ink);
  }

  .login-form {
    display: grid;
    gap: 1rem;
  }

  .login-label {
    display: block;
    color: var(--ink-muted);
    font-size: 0.8rem;
  }

  .login-label span {
    display: block;
    margin-bottom: 0.4rem;
  }

  .login-input {
    width: 100%;
    padding: 0.65rem 0.85rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: var(--paper);
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.85rem;
  }

  .login-input:focus {
    border-color: var(--signal);
  }

  .login-input:focus-visible {
    outline: 2px solid var(--signal);
    outline-offset: 2px;
  }

  .login-submit {
    min-height: 2.65rem;
    padding: 0.65rem 1rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: var(--paper);
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.84rem;
    font-weight: 500;
    cursor: pointer;
  }

  .login-submit:hover:not(:disabled) {
    border-color: var(--signal);
    color: var(--signal);
  }

  .login-submit:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .auth-switch {
    margin: 1.5rem 0 0;
    padding-top: 1.25rem;
    border-top: 1px solid var(--rule);
    color: var(--ink-muted);
    font-size: 0.84rem;
  }

  .auth-switch a {
    margin-left: 0.35rem;
    color: var(--signal);
    font-weight: 600;
  }
</style>
