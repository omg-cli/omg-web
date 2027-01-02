<script lang="ts">
  import { page } from '$app/state';
  import { detectLocaleFromPath, localizePath } from '../../i18n/locales';

  let { query = '' }: { query?: string } = $props();
  const id = $props.id();
  let inputEl: HTMLInputElement | undefined;

  function safeLocale() {
    try {
      return detectLocaleFromPath(page.url.pathname);
    } catch {
      return null;
    }
  }

  const formAction = $derived(localizePath('/docs/search/', safeLocale()));

  function handleKeydown(event: KeyboardEvent): void {
    if (
      event.key !== '/' ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement ||
      (event.target instanceof HTMLElement && event.target.isContentEditable)
    ) {
      return;
    }
    if (inputEl && inputEl.offsetParent !== null) {
      event.preventDefault();
      inputEl.focus();
      inputEl.select();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<form action={formAction} method="get" role="search">
  <label for={id}>Search documentation</label>
  <div class="search-controls">
    <div class="search-input-wrap">
      <input
        bind:this={inputEl}
        {id}
        name="q"
        type="search"
        value={query}
        maxlength="160"
        placeholder="e.g. omg env check"
      />
      <kbd class="search-kbd" aria-hidden="true">/</kbd>
    </div>
    <button type="submit">Search</button>
  </div>
</form>

<style>
  form {
    min-width: 0;
  }
  label {
    display: block;
    margin-bottom: 0.5rem;
    color: var(--ink-muted);
    font-size: 0.75rem;
  }
  .search-controls {
    display: flex;
    gap: 0.4rem;
  }
  .search-input-wrap {
    position: relative;
    flex: 1;
    min-width: 0;
  }
  input {
    min-width: 0;
    width: 100%;
    min-height: 2.75rem;
    padding: 0.65rem 2.25rem 0.65rem 0.75rem;
    border: 1px solid var(--rule-strong);
    border-radius: var(--radius-control, 2px);
    background: var(--paper);
    color: var(--ink);
    font: inherit;
    font-size: 0.8125rem;
    transition: border-color 0.14s ease;
  }
  input:focus {
    border-color: var(--signal);
  }
  input::placeholder {
    color: var(--ink-muted);
  }
  .search-kbd {
    position: absolute;
    top: 50%;
    right: 0.55rem;
    transform: translateY(-50%);
    display: inline-grid;
    place-items: center;
    width: 1.35rem;
    height: 1.35rem;
    border: 1px solid var(--rule);
    border-radius: 4px;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    pointer-events: none;
  }
  .search-input-wrap:focus-within .search-kbd {
    opacity: 0;
  }
  @media (hover: none) {
    .search-kbd {
      display: none;
    }
    input {
      padding-right: 0.75rem;
    }
  }
  button {
    min-height: 2.75rem;
    padding: 0.6rem 0.8rem;
    border: 0;
    border-radius: var(--radius-control, 2px);
    background: var(--ink);
    color: var(--paper);
    font: inherit;
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
    transition:
      background-color 0.14s ease,
      color 0.14s ease;
  }
  button:hover {
    background: var(--signal);
    color: var(--signal-ink);
  }
</style>
