<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import Icon from '../Icon.svelte';
  import { InstallationView } from '../../installation.svelte';
  import { LatestReleaseView } from '../../latest-release.svelte';
  import { trackInstallCommandCopied } from '../../site-analytics.svelte';
  import HomeTerminal from './HomeTerminal.svelte';

  const quickInstall = new InstallationView(trackInstallCommandCopied);
  const latestRelease = new LatestReleaseView();
  onMount(() => latestRelease.load());
  onDestroy(() => quickInstall.dispose());
</script>

<div class="hero-stage">
  <section class="hero home-shell" aria-labelledby="hero-title">
    <div class="intro">
      <p class="eyebrow">
        {#if latestRelease.version}<span>{latestRelease.version}</span><span
            class="eyebrow-sep"
            aria-hidden="true">·</span
          >{/if}<span>Native package backends</span><span class="eyebrow-sep" aria-hidden="true"
          >·</span
        ><span>13+ runtimes</span><span class="eyebrow-sep" aria-hidden="true">·</span><span
          >Linux &amp; macOS</span
        >
      </p>
      <h1 id="hero-title">
        <span class="tools"
          ><code>pacman</code> · <code>apt</code> · <code>dnf</code> · <code>brew</code> ·
          <code>nvm</code> · <code>pyenv</code></span
        >
        One command.
      </h1>
      <p class="lede">
        OMG wraps your platform’s native package manager and switches language runtimes per project
        from one fast CLI — with built-in CVE and behavioral checks.
      </p>

      <div class="hero-install" aria-label="Quick install command">
        <code class="hero-cmd"
          ><span class="cmd-prompt" aria-hidden="true">$</span> {quickInstall.command}</code
        >
        <button
          type="button"
          class="hero-copy"
          aria-label="Copy quick install command"
          data-copied={quickInstall.copied ? 'true' : undefined}
          disabled={quickInstall.pending}
          onclick={() => quickInstall.copy()}
        >
          <Icon name={quickInstall.copied ? 'check' : 'copy'} size={15} />
          <span>{quickInstall.copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>

      <nav class="hero-actions" aria-label="Homepage introduction">
        <a class="btn-primary" href="#install">Install OMG <Icon name="down" size={16} /></a>
        <a class="btn-secondary" href="/docs/">Read the docs <Icon name="right" size={16} /></a>
      </nav>
    </div>
    <HomeTerminal latestVersion={latestRelease.version} />
  </section>
</div>

<style>
  .hero-stage {
    border-bottom: 1px solid var(--rule);
    background: transparent;
  }
  .hero {
    display: grid;
    gap: clamp(1.5rem, 3vw, 2.5rem);
    padding-block: clamp(1.75rem, 3.5vw, 3rem);
  }
  .intro {
    min-width: 0;
  }
  .eyebrow {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem 0.5rem;
    margin: 0 0 0.85rem;
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    font-weight: 500;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  .eyebrow-sep {
    color: var(--ink-muted);
  }
  h1 {
    max-width: 24ch;
    margin: 0;
    font-size: clamp(2.15rem, 4.2vw, 3.55rem);
    font-weight: 700;
    letter-spacing: -0.04em;
    line-height: 1.06;
    text-wrap: balance;
  }
  .tools {
    display: block;
    margin-bottom: 0.45em;
    color: var(--ink-muted);
    font-size: clamp(0.8125rem, 1.35vw, 0.95rem);
    font-weight: 450;
    letter-spacing: 0;
    line-height: 1.55;
  }
  .tools code {
    color: var(--ink-body);
    font-family: var(--font-mono);
    font-weight: 500;
  }
  .lede {
    max-width: 44ch;
    margin: 1rem 0 0;
    color: var(--ink-body);
    font-size: clamp(0.95rem, 1.25vw, 1.08rem);
    line-height: 1.6;
  }
  .hero-install {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    max-width: 31rem;
    margin-top: 1.35rem;
    padding: 0.4rem 0.4rem 0.4rem 0.95rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: var(--panel, var(--paper-raised));
  }
  .hero-install:focus-within {
    border-color: var(--signal);
    box-shadow: 0 0 0 1px var(--signal);
  }
  .hero-cmd {
    flex: 1;
    min-width: 0;
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.8125rem;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  .cmd-prompt {
    color: var(--signal);
    user-select: none;
  }
  .hero-copy {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.4rem;
    min-height: 2.4rem;
    padding: 0.35rem 0.7rem;
    border: 1px solid var(--rule);
    border-radius: 5px;
    background: var(--paper-raised);
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    font-weight: 500;
    transition:
      border-color 0.14s ease,
      background-color 0.14s ease,
      color 0.14s ease;
  }
  .hero-copy:hover:not(:disabled),
  .hero-copy[data-copied='true'] {
    border-color: var(--signal);
    background: var(--signal);
    color: var(--signal-ink);
  }
  .hero-copy:disabled {
    opacity: 0.6;
    cursor: wait;
  }
  .hero-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    margin-top: 1.15rem;
  }
  .btn-primary,
  .btn-secondary {
    display: inline-flex;
    min-height: 2.75rem;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
    padding: 0.6rem 1.15rem;
    border-radius: var(--radius-control, 6px);
    font-size: 0.9rem;
    font-weight: 620;
    text-decoration: none;
    transition:
      border-color 0.14s ease,
      background-color 0.14s ease,
      color 0.14s ease;
  }
  .btn-primary {
    border: 1px solid var(--signal);
    background: var(--signal);
    color: var(--signal-ink);
  }
  .btn-primary:hover {
    border-color: var(--signal-hover);
    background: var(--signal-hover);
    color: var(--signal-ink);
  }
  .btn-secondary {
    border: 1px solid var(--control-border, var(--rule-strong));
    background: transparent;
    color: var(--ink);
  }
  .btn-secondary:hover {
    border-color: var(--signal);
    background: var(--paper-raised);
    color: var(--signal);
  }
  .hero-actions a :global(svg) {
    transition: transform 0.14s ease;
  }
  .hero-actions a:hover :global(svg) {
    transform: translateX(2px);
  }
  @media (prefers-reduced-motion: reduce) {
    .hero-actions a :global(svg) {
      transition: none;
    }
    .hero-actions a:hover :global(svg) {
      transform: none;
    }
  }
  @media (max-width: 40rem) {
    .hero {
      padding-block: 1.25rem 2rem;
    }
    .hero-install {
      padding-left: 0.75rem;
    }
    .hero-cmd {
      font-size: 0.75rem;
    }
  }
  @media (min-width: 64rem) {
    .hero {
      grid-template-columns: minmax(18rem, 0.86fr) minmax(0, 1.14fr);
      column-gap: clamp(2rem, 4vw, 4rem);
      padding-block: clamp(2.75rem, 5.5vw, 4.75rem);
      align-items: center;
    }
  }
</style>
