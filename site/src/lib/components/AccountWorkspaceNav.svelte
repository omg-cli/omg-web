<script lang="ts">
  type AccountWorkspaceRoute =
    | 'overview'
    | 'analytics'
    | 'achievements'
    | 'machines'
    | 'organization'
    | 'settings';

  let {
    active,
    showOrganization = false,
  }: {
    active: AccountWorkspaceRoute;
    showOrganization?: boolean;
  } = $props();

  const links: ReadonlyArray<{
    readonly id: AccountWorkspaceRoute;
    readonly href: string;
    readonly label: string;
  }> = [
    { id: 'overview', href: '/dashboard/', label: 'Overview' },
    { id: 'machines', href: '/dashboard/machines/', label: 'Machines' },
    { id: 'analytics', href: '/dashboard/analytics/', label: 'Analytics' },
    { id: 'achievements', href: '/dashboard/achievements/', label: 'Achievements' },
    { id: 'settings', href: '/dashboard/settings/', label: 'Settings' },
  ];

  const organizationLink = {
    id: 'organization',
    href: '/dashboard/organization/',
    label: 'Organization',
  } satisfies {
    readonly id: AccountWorkspaceRoute;
    readonly href: string;
    readonly label: string;
  };
</script>

<nav class="workspace-nav" aria-label="Account workspace">
  {#each links as link (link.id)}
    <a href={link.href} aria-current={active === link.id ? 'page' : undefined}>{link.label}</a>
  {/each}
  {#if showOrganization}
    <a
      href={organizationLink.href}
      aria-current={active === organizationLink.id ? 'page' : undefined}
    >
      {organizationLink.label}
    </a>
  {/if}
</nav>

<style>
  .workspace-nav {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    font-family: var(--font-mono);
    font-size: 0.8125rem;
  }

  .workspace-nav a {
    display: flex;
    align-items: center;
    min-height: 2.35rem;
    padding: 0.45rem 0.75rem;
    border: 1px solid transparent;
    border-radius: var(--radius-control, 6px);
    color: var(--ink-muted);
    text-decoration: none;
    white-space: nowrap;
    transition:
      background-color 140ms ease,
      border-color 140ms ease,
      color 140ms ease;
  }

  .workspace-nav a:hover {
    background: var(--panel, var(--paper-raised));
    color: var(--ink);
  }

  .workspace-nav a[aria-current='page'] {
    border-color: var(--control-border, var(--rule-strong));
    background: var(--panel, var(--paper-raised));
    color: var(--signal);
    font-weight: 500;
  }

  @media (max-width: 55.99rem) {
    .workspace-nav {
      flex-direction: row;
      flex-wrap: nowrap;
      gap: 0.5rem;
      overflow-x: auto;
      overscroll-behavior-x: contain;
      padding-bottom: 0.25rem;
      scrollbar-width: none;
    }

    .workspace-nav::-webkit-scrollbar {
      display: none;
    }

    .workspace-nav a {
      flex-shrink: 0;
      border-color: var(--rule);
      background: var(--panel, var(--paper-raised));
      padding: 0.4rem 0.85rem;
    }

    .workspace-nav a[aria-current='page'] {
      border-color: var(--signal);
    }
  }
</style>
