<script lang="ts">
  import Icon from './Icon.svelte';
  let { showLabel = true }: { showLabel?: boolean } = $props();
</script>

<button class="theme-toggle" type="button" data-theme-toggle>
  <span class="dark-choice"
    ><Icon name="sun" size={16} /><span class="sr-only">Switch to light mode</span
    >{#if showLabel}<span class="theme-label" aria-hidden="true">Light</span>{/if}</span
  >
  <span class="light-choice"
    ><Icon name="moon" size={16} /><span class="sr-only">Switch to dark mode</span
    >{#if showLabel}<span class="theme-label" aria-hidden="true">Dark</span>{/if}</span
  >
</button>

<style>
  .theme-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 2.75rem;
    min-height: 2.75rem;
    padding: 0.45rem 0.78rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: transparent;
    color: var(--ink);
    font-size: 0.85rem;
    font-weight: 560;
    white-space: nowrap;
    cursor: pointer;
    transition:
      color 0.14s ease,
      border-color 0.14s ease,
      background-color 0.14s ease;
  }
  @media (scripting: none) {
    .theme-toggle {
      display: none;
    }
  }
  .dark-choice,
  .light-choice {
    align-items: center;
    gap: 0.45rem;
  }
  .dark-choice {
    display: inline-flex;
  }
  .light-choice {
    display: none;
  }
  :global(:root[data-theme='light']) .light-choice {
    display: inline-flex;
  }
  :global(:root[data-theme='light']) .dark-choice {
    display: none;
  }
  .theme-toggle:hover {
    color: var(--ink);
    border-color: var(--signal);
    background: var(--paper-raised);
  }
</style>
