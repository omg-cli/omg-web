<script lang="ts">
  import { onDestroy } from 'svelte';
  import Icon from '../Icon.svelte';
  import { InstallationView } from '../../installation.svelte';
  import { trackInstallCommandCopied } from '../../site-analytics.svelte';

  const installation = new InstallationView(trackInstallCommandCopied);
  onDestroy(() => installation.dispose());
</script>

<section id="install" class="install-wrap home-shell" aria-labelledby="install-title">
  <div class="cta-band">
    <div class="install-intro">
      <p class="section-kicker">02 / Get started</p>
      <h2 id="install-title">Install OMG</h2>
      <p>
        x86_64 Linux and Apple Silicon macOS. On Windows, use a supported WSL2 distribution. Run
        <code>omg doctor</code> after install to verify your PATH and backend.
      </p>
    </div>
    <div class="install-details">
      <div class="command-row">
        <pre><code>{installation.command}</code></pre>
        <button
          type="button"
          aria-label="Copy install command"
          data-copied={installation.copied ? 'true' : undefined}
          disabled={installation.pending}
          onclick={() => installation.copy()}
          ><Icon name={installation.copied ? 'check' : 'copy'} size={16} />
          {installation.copied ? 'Copied' : 'Copy'}</button
        >
      </div>
      <p class="prerequisite">
        Uses GitHub CLI (<code>gh</code>) for release attestation when available, or download a
        verified release archive directly in the
        <a href="/docs/installation/">installation guide <Icon name="right" size={14} /></a>.
      </p>
      <div class="install-links">
        <a href="/docs/getting-started/">Beginner quickstart <Icon name="right" size={14} /></a>
        <a href="/install.sh">Read install.sh <Icon name="external" size={14} /></a>
        <a href="https://github.com/omg-cli/omg/releases" rel="noopener noreferrer"
          >GitHub releases <Icon name="external" size={14} /></a
        >
      </div>
      <p class="copy-status" role="status">{installation.message}</p>
    </div>
  </div>
</section>

<style>
  .install-wrap {
    padding-block: clamp(2.5rem, 5vw, 4rem);
    scroll-margin-top: 5.5rem;
  }
  .cta-band {
    display: grid;
    grid-template-columns: minmax(0, 0.72fr) minmax(0, 1.28fr);
    gap: 1.5rem 2.75rem;
    align-items: center;
    padding: clamp(1.5rem, 3.5vw, 2.5rem);
    border: 1px solid var(--rule-strong);
    border-radius: var(--radius-panel, 12px);
    background: var(--panel, var(--paper-raised));
  }
  .section-kicker {
    margin: 0 0 0.5rem;
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    font-weight: 500;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  h2 {
    margin: 0;
    font-size: clamp(1.65rem, 2.8vw, 2.3rem);
    font-weight: 660;
    letter-spacing: -0.03em;
    line-height: 1.15;
  }
  .install-intro p:not(.section-kicker) {
    max-width: 36ch;
    margin: 0.75rem 0 0;
    color: var(--ink-muted);
    font-size: 0.9rem;
    line-height: 1.65;
  }
  .install-details {
    min-width: 0;
  }
  .command-row {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    padding: 0.55rem 0.55rem 0.55rem 1.1rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 6px);
    background: var(--paper-raised);
    transition: border-color 0.14s ease;
  }
  .command-row:hover,
  .command-row:focus-within {
    border-color: var(--signal);
  }
  code {
    font-family: var(--font-mono);
    color: var(--ink);
  }
  .command-row > pre {
    flex: 1;
    min-width: 0;
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-family: var(--font-mono);
    font-size: clamp(0.8125rem, 1.15vw, 0.9rem);
    line-height: 1.65;
  }
  button {
    display: inline-flex;
    flex-shrink: 0;
    min-height: 2.75rem;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.95rem;
    border: 1px solid var(--signal);
    border-radius: var(--radius-control, 6px);
    background: var(--signal);
    color: var(--signal-ink);
    font: inherit;
    font-size: 0.85rem;
    font-weight: 620;
    cursor: pointer;
    transition:
      background-color 0.14s ease,
      border-color 0.14s ease,
      color 0.14s ease;
  }
  button[data-copied='true'],
  button:hover:not(:disabled) {
    border-color: var(--signal-hover);
    background: var(--signal-hover);
    color: var(--signal-ink);
  }
  button:disabled {
    opacity: 0.6;
    cursor: wait;
  }
  .prerequisite {
    margin: 0.8rem 0 0;
    color: var(--ink-muted);
    font-size: 0.8125rem;
    line-height: 1.6;
  }
  .prerequisite code {
    font-size: 0.9em;
  }
  .prerequisite a {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    color: var(--ink);
    text-underline-offset: 0.2em;
  }
  .install-links {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1.5rem;
    margin-top: 0.25rem;
  }
  .install-links a {
    display: inline-flex;
    min-height: 2.5rem;
    align-items: center;
    gap: 0.4rem;
    color: var(--ink-muted);
    font-size: 0.8125rem;
    text-underline-offset: 0.2em;
  }
  a:hover {
    color: var(--signal);
  }
  .copy-status {
    min-height: 1.5em;
    margin: 0.15rem 0 0;
    color: var(--ok, var(--ink-muted));
    font-family: var(--font-mono);
    font-size: 0.75rem;
  }
  @media (max-width: 52rem) {
    .cta-band {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 28rem) {
    .command-row {
      flex-direction: column;
      align-items: stretch;
      gap: 0.6rem;
      padding: 0.75rem;
    }
    button {
      justify-content: center;
    }
  }
</style>
