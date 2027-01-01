<script lang="ts">
  let { latestVersion = null }: { latestVersion?: string | null } = $props();
  const displayVersion = $derived(latestVersion || 'v0.2.2');

  const quickRuns = [
    { label: 'Install ripgrep', command: 'omg install ripgrep' },
    { label: 'Node 22', command: 'omg use node 22' },
    { label: 'Audit', command: 'omg audit' },
    { label: 'Check drift', command: 'omg env check' },
    { label: 'Doctor', command: 'omg doctor' },
    { label: 'omg.lock', command: 'cat omg.lock' },
  ] as const;

  const commandGroups = [
    {
      label: 'Packages',
      commands: [
        'omg install ripgrep',
        'omg install fd',
        'omg install ripgrep-git',
        'omg install --dry-run ripgrep',
        'omg remove ripgrep',
        'omg search ripgrep',
        'omg search ripgrep --no-aur',
        'omg info ripgrep',
        'omg why ripgrep',
        'omg size',
        'omg explicit',
        'omg update --dry-run',
        'omg clean --dry-run',
      ],
    },
    {
      label: 'Runtimes (13)',
      commands: [
        'omg use node 22',
        'omg use python 3.13',
        'omg use rust 1.86',
        'omg use go 1.24',
        'omg use deno 2.2',
        'omg use bun 1.2',
        'omg use zig 0.14',
        'omg use ruby 3.4',
        'omg use java 21',
        'omg list',
        'omg list node --available',
        'omg which node',
      ],
    },
    {
      label: 'Security & Audit',
      commands: [
        'omg audit',
        'omg audit scan --fail-on-findings',
        'omg audit sbom',
        'omg audit secrets',
        'omg audit policy',
        'omg audit licenses',
        'omg audit log',
        'omg audit verify',
        'omg audit eol',
      ],
    },
    {
      label: 'Snapshots & Env',
      commands: [
        'omg env check',
        'omg env capture',
        'omg diff',
        'omg snapshot create pre-upgrade',
        'omg snapshot list',
        'omg snapshot restore snap-1',
        'omg history',
        'cat omg.lock',
      ],
    },
    {
      label: 'Tools & Config',
      commands: [
        'omg doctor',
        'omg status',
        'omg daemon-status',
        'omg run test',
        'omg tool list',
        'omg tool install ruff',
        'omg config list',
        'omg hook zsh',
        'omg privacy status',
      ],
    },
    {
      label: 'Shell',
      commands: ['omg --all-commands', 'omg --help', 'ls -la', 'rg --version', 'clear', 'reset'],
    },
  ] as const;
</script>

<svelte:head>
  <script type="module" async src="/terminal/prompt.js"></script>
  <link rel="modulepreload" href="/terminal/session.js" />
</svelte:head>

<section class="command-workbench" aria-labelledby="terminal-title">
  <header>
    <div class="title-group">
      <h2 id="terminal-title">Try OMG</h2>
      <div class="live-status" aria-live="polite">
        <span class="pill" data-status-node>node 20.20.2</span>
        <span class="pill lock-pill" data-status-lock>omg.lock synced</span>
      </div>
    </div>
    <div class="header-meta">
      <button type="button" class="reset-btn" data-reset hidden>Reset</button>
      <span class="env-label"><span>Simulated Arch Linux</span> · {displayVersion}</span>
    </div>
  </header>
  <div class="quick-bar" aria-label="Quick example commands">
    {#each quickRuns as item (item.command)}
      <button type="button" class="quick-btn" data-run={item.command} title={`Run: ${item.command}`}
        >{item.label}</button
      >
    {/each}
  </div>
  <omg-terminal>
    <div class="screen">
      <p class="location">demo@arch <span>~/project</span></p>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard access to scrollback) -->
      <div class="transcript" role="log" aria-label="Terminal output" tabindex="0">
        <div class="entry seed">
          <p class="echo">$ omg install ripgrep</p>
          <pre><span class="ok">  ✓</span> Resolved <b>ripgrep</b> <span class="version"
              >15.2.0-1</span
            > <span class="official">(official · pacman)</span>
<span class="ok">  ✓</span> Security admission · <span class="dim">0 CVEs · 0 behavioral flags</span
            >
<span class="ok">  ✓</span> 1 package installed <span class="dim">(0.4s)</span></pre>
        </div>
        <div class="entry seed">
          <p class="echo">$ omg use node 22</p>
          <pre><span class="ok">  ✓</span> Activated <b>Node.js</b> <span class="version"
              >22.23.5</span
            > <span class="dim">(direct PATH · zero shims)</span>
<span
              class="dim">  │ Updated .node-version → 22.23.5 · run `omg audit` to inspect project deps</span
            ></pre>
        </div>
      </div>
      <form method="dialog" autocomplete="off">
        <label for="terminal-command"
          ><span aria-hidden="true">$</span><span class="sr-only">Terminal command</span></label
        >
        <div class="prompt-field">
          <span class="ghost" aria-hidden="true"></span>
          <input
            id="terminal-command"
            spellcheck="false"
            autocapitalize="none"
            enterkeyhint="go"
            maxlength="160"
            placeholder="omg audit"
          />
        </div>
        <span class="confirm-actions" hidden>
          <button type="button" class="confirm-yes" data-confirm="y">Yes (y)</button>
          <button type="button" class="confirm-no" data-confirm="n">No (n)</button>
        </span>
        <button type="submit" aria-label="Run command">Enter ↵</button>
      </form>
      <p class="fallback"><a href="/docs/cli/">Read the command reference</a></p>
    </div>
    <div class="suggestions">
      <span class="hint">Tab complete · ↑↓ history · Ctrl+L clear</span>
      <details>
        <summary>All commands</summary>
        <div class="command-list">
          {#each commandGroups as group (group.label)}
            <div class="command-group">
              <p class="group-title">{group.label}</p>
              <div class="group-items">
                {#each group.commands as command (command)}
                  <button type="button" data-command={command}>{command}</button>
                {/each}
              </div>
            </div>
          {/each}
        </div>
      </details>
    </div>
  </omg-terminal>
</section>

<style>
  .command-workbench {
    --ansi-black: #111;
    --ansi-red: #f05b63;
    --ansi-green: #7be0a7;
    --ansi-brown: #f5b971;
    --ansi-blue: #7aa2f7;
    --ansi-magenta: #bf91e8;
    --ansi-cyan: #68c9cf;
    --ansi-white: #f4f4f4;
    --terminal-bg: #161616;
    --terminal-bar: #1d1c1b;
    --terminal-surface: #222222;
    --terminal-ink: #f0f0f0;
    --terminal-muted: #adadad;
    --terminal-rule: #303030;
    --terminal-accent: #ff936e;
    display: flex;
    flex-direction: column;
    height: min(31rem, calc(100dvh - 5.5rem));
    min-width: 0;
    border: 1px solid color-mix(in oklab, var(--signal) 26%, var(--rule-strong));
    border-radius: var(--radius-panel, 12px);
    overflow: hidden;
    background: var(--terminal-bg);
    color: var(--terminal-ink);
    box-shadow:
      0 14px 42px rgb(0 0 0 / 0.28),
      0 0 0 5px color-mix(in oklab, var(--signal) 8%, transparent);
  }
  header,
  .suggestions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.4rem 0.75rem;
    padding-inline: clamp(0.875rem, 2.2vw, 1.35rem);
  }
  header {
    flex-shrink: 0;
    padding-block: 0.65rem;
    border-bottom: 1px solid var(--terminal-rule);
    background: var(--terminal-bar);
  }
  .title-group,
  .header-meta,
  .live-status {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.45rem 0.65rem;
  }
  h2 {
    scroll-margin-block-start: 5rem;
    margin: 0;
    font-family: var(--font-mono);
    font-size: 0.8125rem;
    font-weight: 500;
    line-height: 1.5;
  }
  h2::before {
    content: '';
    display: inline-block;
    width: 0.5rem;
    height: 0.5rem;
    margin-right: 0.5rem;
    border-radius: 50%;
    background: var(--terminal-accent);
    vertical-align: 0.05em;
  }
  .pill {
    padding: 0.14rem 0.45rem;
    border: 1px solid var(--terminal-rule);
    border-radius: 4px;
    background: var(--terminal-surface);
    color: var(--terminal-muted);
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    line-height: 1.4;
    white-space: nowrap;
  }
  .lock-pill {
    color: var(--ansi-green);
  }
  .lock-pill:global(.is-drift) {
    border-color: var(--terminal-accent);
    color: var(--terminal-accent);
  }
  .reset-btn {
    padding: 0.2rem 0.5rem;
    border: 1px solid var(--terminal-rule);
    border-radius: 4px;
    background: transparent;
    color: var(--terminal-muted);
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    cursor: pointer;
  }
  .reset-btn:hover {
    border-color: var(--terminal-accent);
    color: var(--terminal-ink);
  }
  .reset-btn[hidden] {
    display: none;
  }
  .env-label {
    color: var(--terminal-muted);
    font-family: var(--font-mono);
    font-size: 0.72rem;
  }
  .quick-bar {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.4rem;
    overflow-x: auto;
    scrollbar-width: none;
    padding: 0.45rem clamp(0.875rem, 2.2vw, 1.35rem);
    border-bottom: 1px solid var(--terminal-rule);
    background: #131313;
  }
  .quick-bar::-webkit-scrollbar {
    display: none;
  }
  .quick-btn {
    flex-shrink: 0;
    padding: 0.24rem 0.55rem;
    border: 1px solid var(--terminal-rule);
    border-radius: 5px;
    background: var(--terminal-surface);
    color: var(--terminal-ink);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    line-height: 1.4;
    cursor: pointer;
    white-space: nowrap;
  }
  .quick-btn:hover:not(:disabled) {
    border-color: var(--terminal-accent);
    color: var(--terminal-accent);
  }
  .quick-btn:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .suggestions {
    color: var(--terminal-muted);
    font-size: 0.8125rem;
    background: var(--terminal-bar);
  }
  .hint {
    font-family: var(--font-mono);
    font-size: 0.72rem;
  }
  .transcript :global(.seed b) {
    color: var(--ansi-white);
  }
  .transcript :global(.seed .ok),
  .transcript :global(.seed .version) {
    color: var(--ansi-green);
  }
  .transcript :global(.seed .official) {
    color: var(--ansi-blue);
  }
  .transcript :global(.seed .dim),
  .transcript :global(.reset-note) {
    color: var(--terminal-muted);
  }
  omg-terminal {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
  .screen {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    padding: clamp(0.85rem, 2.2vw, 1.25rem) clamp(0.875rem, 2.2vw, 1.35rem);
  }
  .location,
  .transcript,
  label,
  input,
  .ghost,
  .command-list button {
    font-family: var(--font-mono);
  }
  .location {
    flex-shrink: 0;
    margin: 0 0 0.65rem;
    color: var(--terminal-muted);
    font-size: 0.78rem;
  }
  .location span {
    color: var(--terminal-ink);
  }
  .transcript {
    flex: 1;
    min-height: 0;
    margin-bottom: 0.75rem;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-color: #666 var(--terminal-bg);
    font-size: clamp(0.8rem, 1.1vw, 0.85rem);
    line-height: 1.62;
  }
  .transcript :global(pre),
  .transcript :global(p) {
    margin: 0;
    font: inherit;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .transcript :global(.entry + .entry) {
    margin-top: 0.9rem;
  }
  .transcript :global(.echo),
  label {
    color: var(--terminal-accent);
  }
  .transcript :global([role='listbox']) {
    margin-top: 0.5rem;
    padding: 0.25rem 0;
    border-left: 2px solid var(--terminal-rule);
  }
  .transcript :global([role='option']) {
    display: block;
    width: 100%;
    min-height: 2rem;
    border: 0;
    padding: 0.25rem 0.75rem;
    text-align: left;
    background: transparent;
    color: var(--terminal-muted);
    font: inherit;
    overflow-wrap: anywhere;
    cursor: pointer;
  }
  .transcript :global([role='option']:hover) {
    color: var(--terminal-ink);
  }
  .transcript :global([aria-selected='true']) {
    background: var(--terminal-surface);
    color: var(--ansi-blue);
    font-weight: 700;
  }
  .transcript :global([aria-selected='true']::before) {
    content: '❯ ';
    color: var(--terminal-accent);
  }
  form {
    flex-shrink: 0;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 0.5rem;
    padding: 0 0.25rem 0 0.75rem;
    border: 1px solid #4c4c4c;
    border-radius: var(--radius-control, 6px);
    background: #111111;
  }
  form:global([hidden]) {
    display: none;
  }
  .prompt-field {
    position: relative;
    min-width: 0;
    display: grid;
    align-items: center;
  }
  .ghost {
    grid-area: 1 / 1;
    overflow: hidden;
    white-space: pre;
    font-size: 0.95rem;
    pointer-events: none;
    user-select: none;
  }
  .ghost :global(.ghost-typed) {
    visibility: hidden;
  }
  .ghost :global(.ghost-rest) {
    color: #666;
  }
  .transcript :global([data-cancel]) {
    padding: 0.4rem 0.75rem;
    min-height: 2.75rem;
    background: transparent;
    color: var(--terminal-muted);
    font: inherit;
    border: 0;
    cursor: pointer;
  }
  form:focus-within {
    border-color: var(--terminal-accent);
    box-shadow: 0 0 0 1px var(--terminal-accent);
  }
  input {
    grid-area: 1 / 1;
    min-width: 0;
    width: 100%;
    min-height: 2.65rem;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--terminal-ink);
    caret-color: var(--terminal-accent);
    font-size: 0.95rem;
  }
  input::placeholder {
    color: #777;
  }
  input:focus,
  input:focus-visible {
    outline: none;
  }
  button,
  summary {
    cursor: pointer;
  }
  .confirm-actions {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  .confirm-actions[hidden] {
    display: none;
  }
  .confirm-yes,
  .confirm-no {
    min-height: 2rem;
    padding: 0.2rem 0.55rem;
    border-radius: 4px;
    font-family: var(--font-mono);
    font-size: 0.75rem;
  }
  .confirm-yes {
    border: 1px solid var(--terminal-accent);
    background: var(--terminal-accent);
    color: #171717;
    font-weight: 600;
  }
  .confirm-no {
    border: 1px solid var(--terminal-rule);
    background: transparent;
    color: var(--terminal-muted);
  }
  form button[type='submit'] {
    min-height: 2.65rem;
    padding: 0 0.7rem;
    color: var(--terminal-ink);
    font: inherit;
    font-size: 0.8125rem;
    border: 0;
    background: transparent;
  }
  form button[type='submit']:hover {
    color: var(--terminal-accent);
  }
  .suggestions {
    position: relative;
    flex-shrink: 0;
    border-top: 1px solid var(--terminal-rule);
  }
  summary {
    min-height: 2.6rem;
    padding-block: 0.65rem;
    color: var(--terminal-ink);
    font-size: 0.8rem;
  }
  .command-list {
    position: absolute;
    right: 0;
    bottom: 100%;
    left: 0;
    z-index: 5;
    display: grid;
    gap: 0.85rem;
    max-height: 20rem;
    overflow: auto;
    overscroll-behavior: contain;
    padding: 0.85rem clamp(0.875rem, 2.2vw, 1.35rem);
    border-top: 1px solid var(--terminal-rule);
    background: #141414;
  }
  .group-title {
    margin: 0 0 0.25rem;
    color: var(--terminal-muted);
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .group-items {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1rem;
  }
  .command-list button {
    min-height: 2.25rem;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--terminal-ink);
    font-size: 0.8125rem;
    text-decoration: underline;
    text-decoration-color: var(--terminal-rule);
    text-underline-offset: 0.22em;
  }
  .command-list button:hover:not(:disabled) {
    color: var(--terminal-accent);
    text-decoration-color: currentColor;
  }
  .command-workbench :global(:focus-visible) {
    outline: 2px solid var(--terminal-accent);
    outline-offset: -2px;
  }
  .fallback {
    margin: 0;
    font-size: 0.8125rem;
  }
  .fallback a {
    color: var(--terminal-ink);
  }
  omg-terminal:defined .fallback,
  omg-terminal:not(:defined) form {
    display: none;
  }
  omg-terminal:not(:defined) .suggestions {
    visibility: hidden;
  }
  @media (max-width: 30rem) {
    .confirm-actions {
      display: none;
    }
  }
  @media (max-width: 40rem) {
    .command-workbench {
      height: clamp(20rem, calc(100dvh - 15rem), 30rem);
    }
    .live-status {
      display: none;
    }
    .hint {
      display: none;
    }
  }
</style>
