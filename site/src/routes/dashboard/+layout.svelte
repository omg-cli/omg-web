<script lang="ts">
  import { page } from '$app/state';
  import type { Snippet } from 'svelte';
  import AccountWorkspaceNav from '../../lib/components/AccountWorkspaceNav.svelte';
  import { SignOutView } from '../../lib/sign-out.svelte';
  import type { LayoutData } from './$types';

  let { data, children }: { data: LayoutData; children: Snippet } = $props();
  const signOutView = new SignOutView();

  type AccountWorkspaceRoute =
    | 'overview'
    | 'analytics'
    | 'achievements'
    | 'machines'
    | 'organization'
    | 'settings';

  let activeRoute = $derived.by((): AccountWorkspaceRoute => {
    const pathname = page.url.pathname;
    if (pathname.startsWith('/dashboard/machines')) return 'machines';
    if (pathname.startsWith('/dashboard/analytics')) return 'analytics';
    if (pathname.startsWith('/dashboard/achievements')) return 'achievements';
    if (pathname.startsWith('/dashboard/organization')) return 'organization';
    if (pathname.startsWith('/dashboard/settings')) return 'settings';
    return 'overview';
  });

  let shellUser = $derived(
    data.shellUser ?? { name: 'OMG Account', email: '', emailVerified: false, createdAt: '' }
  );

  let monogram = $derived.by(() => {
    const source = shellUser.name.trim() || shellUser.email.trim();
    const parts = source.split(/[\s@._-]+/u).filter(part => part.length > 0);
    if (parts.length >= 2) {
      return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase() || 'OM';
  });
</script>

<div class="dashboard-shell">
  <header class="identity-bar" aria-label="Signed-in account">
    <div class="identity-summary">
      <span class="identity-avatar" aria-hidden="true">{monogram}</span>
      <div class="identity-text">
        <div class="identity-name-row">
          <strong class="identity-name">{shellUser.name}</strong>
          <span
            class={['verify-badge', { verified: shellUser.emailVerified }]}
            aria-label={shellUser.emailVerified ? 'Verified email' : 'Unverified email'}
          >
            {shellUser.emailVerified ? 'Verified' : 'Unverified'}
          </span>
        </div>
        <span class="identity-email">{shellUser.email}</span>
      </div>
    </div>

    <div class="identity-actions">
      {#if signOutView.error}
        <p class="signout-error" role="alert">{signOutView.error}</p>
      {/if}
      <button
        type="button"
        class="signout-button"
        onclick={() => void signOutView.signOut()}
        disabled={signOutView.pending}
      >
        {signOutView.pending ? 'Signing out…' : 'Sign out'}
      </button>
    </div>
  </header>

  <div class="shell-body">
    <aside class="shell-sidebar" aria-label="Account sections">
      <AccountWorkspaceNav active={activeRoute} showOrganization={data.showOrganization ?? false} />
    </aside>

    <main id="main-content" class="dashboard-main">
      {@render children()}
    </main>
  </div>
</div>

<style>
  .dashboard-shell {
    width: min(100% - clamp(1.5rem, 5vw, 4rem), 78rem);
    min-height: calc(100dvh - 4rem);
    margin-inline: auto;
    padding-block: clamp(1.25rem, 3vw, 2.25rem) clamp(3rem, 6vw, 5rem);
  }

  .identity-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem 1.5rem;
    align-items: center;
    justify-content: space-between;
    padding: 0.9rem 1.25rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-panel, 12px);
    background: var(--panel, var(--paper-raised));
  }

  .identity-summary {
    display: flex;
    gap: 0.85rem;
    align-items: center;
    min-width: 0;
  }

  .identity-avatar {
    display: grid;
    place-items: center;
    width: 2.35rem;
    height: 2.35rem;
    flex-shrink: 0;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: var(--paper);
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.8125rem;
    font-weight: 600;
    letter-spacing: 0.04em;
  }

  .identity-text {
    display: grid;
    gap: 0.15rem;
    min-width: 0;
  }

  .identity-name-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
  }

  .identity-name {
    font-family: var(--font-display);
    font-size: 0.95rem;
    font-weight: 650;
    letter-spacing: -0.01em;
    color: var(--ink);
  }

  .identity-email {
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    overflow-wrap: anywhere;
  }

  .verify-badge {
    display: inline-flex;
    align-items: center;
    padding: 0.12rem 0.45rem;
    border: 1px solid var(--rule-strong);
    border-radius: 999px;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.65rem;
    font-weight: 500;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .verify-badge.verified {
    border-color: color-mix(in oklab, var(--ok, #7be0a7) 50%, transparent);
    background: color-mix(in oklab, var(--ok, #7be0a7) 12%, transparent);
    color: var(--ok, #7be0a7);
  }

  .identity-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    align-items: center;
  }

  .signout-error {
    margin: 0;
    color: var(--danger);
    font-size: 0.78rem;
  }

  .signout-button {
    min-height: 2.25rem;
    padding: 0.45rem 0.9rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: transparent;
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.78rem;
    font-weight: 500;
    cursor: pointer;
    transition:
      border-color 140ms ease,
      color 140ms ease,
      background-color 140ms ease;
  }

  .signout-button:hover:not(:disabled) {
    border-color: var(--signal);
    color: var(--signal);
    background: var(--paper);
  }

  .signout-button:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .shell-body {
    display: grid;
    gap: 1.75rem 2.25rem;
    align-items: start;
    margin-top: 1.75rem;
  }

  .shell-sidebar {
    min-width: 0;
  }

  .dashboard-main {
    min-width: 0;
  }

  .dashboard-main :global(.account-shell) {
    display: block;
    min-height: auto;
    padding: 0;
  }

  .dashboard-main :global(.account-panel) {
    max-width: none;
  }

  @media (min-width: 56rem) {
    .shell-body {
      grid-template-columns: 14.5rem minmax(0, 1fr);
    }

    .shell-sidebar {
      position: sticky;
      top: 1.5rem;
    }
  }
</style>
