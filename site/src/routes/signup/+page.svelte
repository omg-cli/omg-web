<script lang="ts">
  import GitHubMark from '../../lib/components/GitHubMark.svelte';
  import { SECURITY_ORIGIN } from '../../../../shared/public-site';
  import { SignupView } from '../../lib/signup-view.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  const view = new SignupView(() => data.next);

  let loginHref = $derived(
    data.next && data.next !== '/dashboard/'
      ? `/login/?next=${encodeURIComponent(data.next)}`
      : '/login/'
  );
</script>

<svelte:head>
  <title>Sign up - OMG Package Manager</title>
  <meta
    name="description"
    content="Create an optional OMG CLI account with GitHub to sync linked workstations, track 30-day CLI stats, and manage team seats."
  />
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main id="main-content" class="auth-shell">
  <section class="auth-card" aria-labelledby="signup-title">
    <p class="page-kicker">Optional account</p>
    <h1 id="signup-title" class="auth-title">Create an OMG account</h1>
    <p class="auth-lead">
      Sign up with GitHub in one step to connect your CLI machines and unlock your personal
      dashboard.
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
      {view.pending ? 'Redirecting to GitHub…' : 'Continue with GitHub'}
    </button>

    {#if view.error}
      <p role="alert" class="auth-error">{view.error}</p>
    {/if}

    <p class="auth-switch">
      Already have an account?
      <a href={loginHref}>Sign in</a>
    </p>

    <p class="auth-footnote">
      Signing up with GitHub keeps your account passwordless and ready to link with
      <code>omg login</code>.
    </p>
    <p class="auth-footnote">
      Looking for the free 60 req/min Security API, 14-tool MCP, or GitHub Actions gate?
      <a href={`${SECURITY_ORIGIN}/account?mode=signup`} rel="noopener noreferrer"
        >Create an OMG Security account &#8599;</a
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

  .auth-footnote {
    margin: 1rem 0 0;
    color: var(--ink-muted);
    font-size: 0.78rem;
    line-height: 1.55;
  }

  .auth-footnote code {
    font-family: var(--font-mono);
    font-size: 0.75rem;
    color: var(--ink);
  }
</style>
