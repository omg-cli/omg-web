<script lang="ts">
  import type { PageProps } from './$types';
  import { formatCount, formatProductLabel, formatTimestamp } from '../../dashboard/dashboard-view';
  import { adminAuditNavigation } from './admin-audit-view';

  let { data }: PageProps = $props();
  const navigation = $derived(
    adminAuditNavigation(data.audit.pagination.page, data.audit.pagination.pages, data.action)
  );
</script>

<svelte:head
  ><title>Audit history - OMG Admin</title><meta
    name="robots"
    content="noindex, nofollow"
  /></svelte:head
>

<main id="main-content" class="workspace">
  <header class="page-header">
    <div>
      <p>Audit / security history</p>
      <h1>Operator audit log</h1>
      <span
        >Newest first. Private database identifiers and metadata payloads are removed server-side.</span
      >
    </div>
    <div class="exports">
      <a
        href={data.action !== ''
          ? `/admin/exports/audit/?action=${encodeURIComponent(data.action)}`
          : '/admin/exports/audit/'}>Audit CSV</a
      ><a href="/admin/exports/users/">Users CSV</a><a href="/admin/exports/usage/">Usage CSV</a>
    </div>
  </header>

  <form method="GET" class="filters" aria-label="Audit filters">
    <label for="action">Exact action</label><input
      id="action"
      name="action"
      value={data.action}
      placeholder="auth.login"
      maxlength="128"
      pattern={'[a-z][a-z0-9_]*(\\.[a-z][a-z0-9_]*){1,4}'}
    />
    <button type="submit">Apply filter</button>{#if data.action !== ''}<a href="/admin/audit/"
        >Clear</a
      >{/if}
  </form>

  <section class="panel" aria-labelledby="history-title">
    <header>
      <h2 id="history-title">Recorded actions</h2>
      <span>{formatCount(data.audit.pagination.total)} matching events</span>
    </header>
    {#if data.audit.logs.length === 0}<p class="empty">
        No audit events match this filter.
      </p>{:else}<div class="table-scroll">
        <table>
          <thead><tr><th>Recorded</th><th>Action</th><th>Actor</th><th>Network</th></tr></thead
          ><tbody
            >{#each data.audit.logs as event, index (`${event.createdAt}:${event.action}:${index}`)}<tr
                ><td><time datetime={event.createdAt}>{formatTimestamp(event.createdAt)}</time></td
                ><td>{formatProductLabel(event.action)}</td><td>{event.email ?? 'System'}</td><td
                  >{event.ipAddress ?? 'Unavailable'}</td
                ></tr
              >{/each}</tbody
          >
        </table>
      </div>{/if}
  </section>

  <nav class="pagination" aria-label="Audit pages">
    <a
      class={navigation.hasPrevious ? undefined : 'disabled'}
      aria-disabled={!navigation.hasPrevious}
      href={navigation.previousHref}>Previous</a
    ><span>Page {formatCount(navigation.currentPage)} of {formatCount(navigation.totalPages)}</span
    ><a
      class={navigation.hasNext ? undefined : 'disabled'}
      aria-disabled={!navigation.hasNext}
      href={navigation.nextHref}>Next</a
    >
  </nav>
</main>

<style>
  label {
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.68rem;
    text-transform: uppercase;
  }
  .exports {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .exports a,
  .pagination a,
  .filters a,
  .filters button {
    padding: 0.6rem 0.75rem;
    border: 1px solid var(--rule-strong);
    color: var(--ink);
    background: transparent;
    font-family: var(--font-mono);
    font-size: 0.68rem;
    text-decoration: none;
    text-transform: uppercase;
  }
  .filters {
    display: grid;
    grid-template-columns: auto minmax(12rem, 24rem) auto auto;
    gap: 0.6rem;
    align-items: center;
    margin-top: 2rem;
    padding: 1rem;
    border: 1px solid var(--rule-strong);
    background: var(--paper-raised);
  }
  input {
    min-width: 0;
    padding: 0.65rem 0.75rem;
    border: 1px solid var(--rule-strong);
    border-radius: 0;
    background: var(--paper);
    color: var(--ink);
    font: inherit;
  }
  .filters button {
    cursor: pointer;
  }
  th,
  td {
    padding: 0.8rem 1rem;
    white-space: nowrap;
  }
  td {
    font-size: 0.75rem;
  }
  .pagination {
    display: flex;
    gap: 0.75rem;
    align-items: center;
    justify-content: flex-end;
    margin-top: 1rem;
    font-family: var(--font-mono);
    font-size: 0.7rem;
  }
  .disabled {
    pointer-events: none;
    opacity: 0.35;
  }
  @media (max-width: 44rem) {
    .filters {
      grid-template-columns: 1fr;
    }
    .pagination {
      justify-content: space-between;
    }
    .pagination span {
      font-size: 0.62rem;
    }
  }
</style>
