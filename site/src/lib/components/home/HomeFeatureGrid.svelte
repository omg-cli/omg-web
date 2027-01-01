<script lang="ts">
  import { SECURITY_ORIGIN, SITE_HOSTNAME } from '../../../../../shared/public-site';
  import Icon from '../Icon.svelte';

  const backends = [
    { platform: 'Arch Linux', backend: 'pacman + AUR', legacy: 'pacman -S ripgrep' },
    { platform: 'Debian / Ubuntu', backend: 'APT / DEB', legacy: 'apt install ripgrep' },
    { platform: 'Fedora', backend: 'DNF / RPM', legacy: 'dnf install ripgrep' },
    { platform: 'macOS', backend: 'Homebrew', legacy: 'brew install ripgrep' },
  ] as const;
</script>

<section id="workflow" class="workflow-band" aria-labelledby="workflow-title">
  <div class="workflow home-shell">
    <div class="workflow-left">
      <p class="section-kicker">01 / Unified interface</p>
      <h2 id="workflow-title">Same command, native backend</h2>
      <p class="lead">
        OMG delegates to your system’s native package manager instead of replacing it, so system
        updates and package databases stay clean.
      </p>
      <div class="command-diff" aria-label="Platform package commands compared to OMG">
        <ul class="legacy-list">
          {#each backends as item (item.platform)}
            <li>
              <span class="platform">{item.platform}</span>
              <code class="legacy-cmd">{item.legacy}</code>
              <span class="backend-note">{item.backend}</span>
            </li>
          {/each}
        </ul>
        <div class="unified-cmd">
          <span class="unified-label">With OMG</span>
          <code><span class="prompt" aria-hidden="true">$</span> omg install ripgrep</code>
        </div>
      </div>
      <a class="section-link" href="/docs/packages/"
        >Package installation guide <Icon name="right" size={16} /></a
      >
    </div>

    <div class="feature-cards">
      <article class="feature-card">
        <span class="card-kicker">Language runtimes</span>
        <h3>Use your project’s version files</h3>
        <p>
          OMG reads <code>.nvmrc</code>, <code>.node-version</code>, <code>.python-version</code>,
          and <code>.tool-versions</code> with direct PATH activation and zero shims. Keep using npm or
          pnpm for JavaScript dependencies.
        </p>
        <a href="/runtimes/">Browse runtime guides <Icon name="right" size={15} /></a>
      </article>

      <article class="feature-card">
        <span class="card-kicker">Environment lockfiles</span>
        <h3>Capture and verify machine drift</h3>
        <p>
          On Arch, Debian, and Ubuntu, <code>omg.lock</code> records selected runtimes and
          explicitly installed packages. Run <code>omg env check</code> to verify another machine for
          drift.
        </p>
        <a href="/docs/environments/">Environment guide <Icon name="right" size={15} /></a>
      </article>

      <article class="feature-card feature-card-security">
        <span class="card-kicker">Security &amp; CVE admission</span>
        <h3>Audit packages before they land</h3>
        <p>
          Run <code>omg audit</code> for SBOMs, secret scans, license checks, and live CVE &amp; behavioral
          malware verdicts backed by OMG Security.
        </p>
        <div class="card-links">
          <a href="/docs/security/">CLI security docs <Icon name="right" size={15} /></a>
          <a href={SECURITY_ORIGIN} rel="noopener noreferrer">
            security.{SITE_HOSTNAME} <span aria-hidden="true">↗</span><span class="sr-only">
              (external site)</span
            >
          </a>
        </div>
      </article>
    </div>
  </div>
</section>

<style>
  .workflow-band {
    border-bottom: 1px solid var(--rule);
  }
  .workflow {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);
    gap: 2.25rem clamp(2rem, 5vw, 4rem);
    padding-block: clamp(2.75rem, 5vw, 4.25rem);
    align-items: start;
  }
  .section-kicker,
  .card-kicker {
    display: block;
    margin: 0 0 0.5rem;
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    font-weight: 500;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  h2 {
    max-width: 24ch;
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(1.5rem, 2.4vw, 2rem);
    font-weight: 640;
    letter-spacing: -0.03em;
    line-height: 1.18;
    text-wrap: balance;
  }
  .lead {
    max-width: 48ch;
    margin: 0.85rem 0 0;
    color: var(--ink-body);
    font-size: 0.9375rem;
    line-height: 1.65;
  }
  .feature-cards {
    display: grid;
    gap: 1rem;
  }
  .feature-card {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    padding: 1.25rem 1.35rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius-card, 10px);
    background: var(--panel, var(--paper-raised));
  }
  .feature-card-security {
    border-color: color-mix(in oklab, var(--signal) 35%, var(--rule));
    background: color-mix(in oklab, var(--signal-soft, var(--panel)) 55%, var(--panel));
  }
  .feature-card h3 {
    margin: 0;
    color: var(--ink);
    font-family: var(--font-display);
    font-size: 1.1rem;
    font-weight: 620;
    letter-spacing: -0.02em;
    line-height: 1.25;
  }
  .feature-card p {
    margin: 0;
    color: var(--ink-body);
    font-size: 0.8875rem;
    line-height: 1.6;
  }
  .feature-card p code {
    padding: 0.1em 0.35em;
    border: 1px solid var(--rule);
    border-radius: 4px;
    background: var(--paper-raised);
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.84em;
  }
  .card-links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1.25rem;
  }
  .workflow a {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    min-height: 2.25rem;
    color: var(--signal);
    font-size: 0.83rem;
    font-weight: 600;
    text-decoration: none;
    transition: color 0.14s ease;
  }
  .section-link {
    margin-top: 0.85rem;
  }
  .workflow a :global(svg) {
    transition: transform 0.14s ease;
  }
  .workflow a:hover {
    color: var(--signal-hover);
    text-decoration: underline;
    text-underline-offset: 0.25em;
  }
  .workflow a:hover :global(svg) {
    transform: translateX(2px);
  }
  @media (prefers-reduced-motion: reduce) {
    .workflow a :global(svg) {
      transition: none;
    }
    .workflow a:hover :global(svg) {
      transform: none;
    }
  }
  .command-diff {
    margin-top: 1.25rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius-card, 10px);
    overflow: hidden;
    background: var(--panel, var(--paper-raised));
  }
  .legacy-list {
    margin: 0;
    padding: 0.4rem 0;
    list-style: none;
  }
  .legacy-list li {
    display: grid;
    grid-template-columns: minmax(0, 8.5rem) minmax(0, 1fr) auto;
    align-items: baseline;
    gap: 0.25rem 0.85rem;
    padding: 0.55rem 1rem;
    font-size: 0.8125rem;
  }
  .platform {
    color: var(--ink);
    font-weight: 600;
  }
  .legacy-cmd {
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.8125rem;
  }
  .backend-note {
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    text-align: right;
  }
  .unified-cmd {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem 1rem;
    padding: 0.9rem 1rem;
    border-top: 1px solid var(--rule);
    background: var(--paper-raised);
  }
  .unified-label {
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .unified-cmd code {
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.875rem;
    font-weight: 500;
  }
  .prompt {
    color: var(--signal);
    margin-right: 0.25rem;
  }
  @media (max-width: 52rem) {
    .workflow {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 34rem) {
    .legacy-list li {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .legacy-cmd {
      grid-column: 1 / -1;
    }
  }
</style>
