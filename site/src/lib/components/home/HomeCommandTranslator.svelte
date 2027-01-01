<script lang="ts">
  import Icon from '../Icon.svelte';

  interface TranslationRow {
    readonly task: string;
    readonly legacy: string;
    readonly omg: string;
  }

  interface ToolProfile {
    readonly id: string;
    readonly label: string;
    readonly ecosystem: string;
    readonly compareHref: string;
    readonly note: string;
    readonly rows: readonly TranslationRow[];
  }

  const DEFAULT_PROFILE: ToolProfile = {
    id: 'pacman',
    label: 'pacman',
    ecosystem: 'Arch Linux native packages',
    compareHref: '/compare/omg-vs-yay/',
    note: 'Delegates to libalpm so your system package database stays clean.',
    rows: [
      { task: 'Install package', legacy: 'sudo pacman -S ripgrep', omg: 'omg install ripgrep' },
      { task: 'Search registry', legacy: 'pacman -Ss ripgrep', omg: 'omg search ripgrep' },
      { task: 'Update system', legacy: 'sudo pacman -Syu', omg: 'omg update' },
      { task: 'Remove package', legacy: 'sudo pacman -Rns ripgrep', omg: 'omg remove ripgrep' },
      { task: 'Audit dependencies', legacy: 'arch-audit', omg: 'omg audit' },
    ],
  };

  const PROFILES: readonly ToolProfile[] = [
    DEFAULT_PROFILE,
    {
      id: 'yay',
      label: 'yay / paru',
      ecosystem: 'Arch Linux + AUR',
      compareHref: '/compare/omg-vs-yay/',
      note: 'Builds AUR packages inside an unprivileged Bubblewrap sandbox by default.',
      rows: [
        {
          task: 'Install AUR package',
          legacy: 'yay -S visual-studio-code-bin',
          omg: 'omg install visual-studio-code-bin',
        },
        { task: 'Search repos + AUR', legacy: 'yay -Ss neovim', omg: 'omg search neovim' },
        { task: 'Full system upgrade', legacy: 'yay -Syu', omg: 'omg update' },
        {
          task: 'Inspect build safety',
          legacy: 'yay -Gp pkg (manual review)',
          omg: 'omg install pkg --dry-run',
        },
        { task: 'Clean orphans', legacy: 'yay -Yc', omg: 'omg doctor' },
      ],
    },
    {
      id: 'apt',
      label: 'apt',
      ecosystem: 'Debian / Ubuntu / WSL2',
      compareHref: '/docs/packages/',
      note: 'Uses native APT repositories with pre-install CVE and malware screening.',
      rows: [
        {
          task: 'Install package',
          legacy: 'sudo apt install -y ripgrep',
          omg: 'omg install ripgrep',
        },
        { task: 'Search packages', legacy: 'apt search ripgrep', omg: 'omg search ripgrep' },
        {
          task: 'Update + upgrade',
          legacy: 'sudo apt update && sudo apt upgrade',
          omg: 'omg update',
        },
        { task: 'Remove package', legacy: 'sudo apt purge ripgrep', omg: 'omg remove ripgrep' },
        {
          task: 'Capture machine lock',
          legacy: 'dpkg --get-selections > pkgs.txt',
          omg: 'omg env snapshot',
        },
      ],
    },
    {
      id: 'dnf',
      label: 'dnf',
      ecosystem: 'Fedora Linux',
      compareHref: '/docs/packages/',
      note: 'Wraps DNF transactions with unified search and runtime management.',
      rows: [
        { task: 'Install package', legacy: 'sudo dnf install ripgrep', omg: 'omg install ripgrep' },
        { task: 'Search packages', legacy: 'dnf search ripgrep', omg: 'omg search ripgrep' },
        { task: 'Upgrade system', legacy: 'sudo dnf upgrade', omg: 'omg update' },
        { task: 'Remove package', legacy: 'sudo dnf remove ripgrep', omg: 'omg remove ripgrep' },
        { task: 'Check health & PATH', legacy: 'dnf check', omg: 'omg doctor' },
      ],
    },
    {
      id: 'brew',
      label: 'Homebrew',
      ecosystem: 'Apple Silicon macOS',
      compareHref: '/compare/omg-vs-homebrew/',
      note: 'Keeps Homebrew formulae intact while adding zero-shim runtimes and CVE gates.',
      rows: [
        { task: 'Install formula', legacy: 'brew install ripgrep', omg: 'omg install ripgrep' },
        { task: 'Search formulae', legacy: 'brew search ripgrep', omg: 'omg search ripgrep' },
        { task: 'Upgrade packages', legacy: 'brew update && brew upgrade', omg: 'omg update' },
        {
          task: 'Pin Node.js version',
          legacy: 'brew install node@22 && brew link',
          omg: 'omg use node@22',
        },
        { task: 'Scan for CVEs', legacy: 'n/a (external scanner)', omg: 'omg audit' },
      ],
    },
    {
      id: 'nvm',
      label: 'nvm / fnm',
      ecosystem: 'Node.js version management',
      compareHref: '/compare/omg-vs-nvm/',
      note: 'Reads existing .nvmrc and .node-version files with zero shell-startup slowdown.',
      rows: [
        { task: 'Install Node LTS', legacy: 'nvm install 22', omg: 'omg use node@22' },
        { task: 'Use project .nvmrc', legacy: 'nvm use', omg: 'cd project/ (auto-switches)' },
        {
          task: 'Set global default',
          legacy: 'nvm alias default 22',
          omg: 'omg use --global node@22',
        },
        { task: 'List installed versions', legacy: 'nvm ls', omg: 'omg runtime list' },
        { task: 'Add Bun or Deno too', legacy: 'Separate installer', omg: 'omg use bun@1.2' },
      ],
    },
    {
      id: 'pyenv',
      label: 'pyenv',
      ecosystem: 'Python version management',
      compareHref: '/compare/omg-vs-pyenv/',
      note: 'Prebuilt Python binaries without slow CPython compilation or PATH shims.',
      rows: [
        { task: 'Install Python 3.13', legacy: 'pyenv install 3.13.2', omg: 'omg use python@3.13' },
        { task: 'Pin project version', legacy: 'pyenv local 3.13.2', omg: 'omg use python@3.13' },
        {
          task: 'Set global version',
          legacy: 'pyenv global 3.13.2',
          omg: 'omg use --global python@3.13',
        },
        { task: 'List versions', legacy: 'pyenv versions', omg: 'omg runtime list' },
        { task: 'Audit dependencies', legacy: 'pip-audit', omg: 'omg audit' },
      ],
    },
    {
      id: 'mise',
      label: 'mise / asdf',
      ecosystem: 'Polyglot runtime managers',
      compareHref: '/compare/omg-vs-mise/',
      note: 'Reads .tool-versions and adds native OS packages plus live CVE admission.',
      rows: [
        {
          task: 'Pin project runtime',
          legacy: 'mise use node@22 python@3.13',
          omg: 'omg use node@22 python@3.13',
        },
        {
          task: 'Install system pkg',
          legacy: 'Separate pacman/apt/brew step',
          omg: 'omg install ripgrep',
        },
        { task: 'Import .tool-versions', legacy: 'mise install', omg: 'omg env sync' },
        { task: 'Check machine drift', legacy: 'mise ls', omg: 'omg env check' },
        { task: 'Generate SBOM + scan', legacy: 'External SCA tool', omg: 'omg audit sbom' },
      ],
    },
  ] as const;

  let selectedId = $state(DEFAULT_PROFILE.id);
  const active: ToolProfile = $derived(
    PROFILES.find(profile => profile.id === selectedId) ?? DEFAULT_PROFILE
  );
</script>

<section id="translator" class="translator-band" aria-labelledby="translator-title">
  <div class="translator-inner home-shell">
    <div class="translator-head">
      <div>
        <p class="section-kicker">01B / Command translator</p>
        <h2 id="translator-title">Translate your existing commands to OMG</h2>
        <p class="translator-lead">
          Pick the package or version manager you use today to see the exact OMG equivalent.
        </p>
      </div>
      <a class="migrate-link" href="/tools/migrate/">
        Convert .nvmrc / .tool-versions / Brewfile <Icon name="right" size={15} />
      </a>
    </div>

    <div class="tool-tabs" role="tablist" aria-label="Source package or runtime manager">
      {#each PROFILES as profile (profile.id)}
        <button
          type="button"
          role="tab"
          aria-selected={selectedId === profile.id}
          class="tool-tab"
          class:active={selectedId === profile.id}
          onclick={() => {
            selectedId = profile.id;
          }}
        >
          {profile.label}
        </button>
      {/each}
    </div>

    <div class="translator-panel" role="tabpanel" aria-label={`${active.label} to OMG commands`}>
      <div class="panel-meta">
        <div>
          <span class="meta-ecosystem">{active.ecosystem}</span>
          <p class="meta-note">{active.note}</p>
        </div>
        <a class="compare-link" href={active.compareHref}>
          Read full comparison <Icon name="right" size={14} />
        </a>
      </div>

      <div class="table-wrap">
        <table class="cmd-table">
          <thead>
            <tr>
              <th scope="col">Task</th>
              <th scope="col">{active.label}</th>
              <th scope="col">OMG</th>
            </tr>
          </thead>
          <tbody>
            {#each active.rows as row (row.task)}
              <tr>
                <td class="task-cell">{row.task}</td>
                <td><code class="legacy-code">{row.legacy}</code></td>
                <td><code class="omg-code">{row.omg}</code></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </div>
</section>

<style>
  .translator-band {
    border-bottom: 1px solid var(--rule);
  }
  .translator-inner {
    padding-block: clamp(2.5rem, 4.5vw, 3.75rem);
  }
  .translator-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-end;
    gap: 1rem 2rem;
    margin-bottom: 1.35rem;
  }
  .section-kicker {
    margin: 0 0 0.45rem;
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    font-weight: 500;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(1.4rem, 2.2vw, 1.85rem);
    font-weight: 640;
    letter-spacing: -0.03em;
    line-height: 1.2;
  }
  .translator-lead {
    margin: 0.55rem 0 0;
    color: var(--ink-body);
    font-size: 0.92rem;
    line-height: 1.55;
  }
  .migrate-link,
  .compare-link {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.8rem;
    text-decoration: none;
    white-space: nowrap;
  }
  .migrate-link:hover,
  .compare-link:hover {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  .tool-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-bottom: 1rem;
  }
  .tool-tab {
    padding: 0.45rem 0.8rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius-control, 2px);
    background: var(--panel, var(--paper-raised));
    color: var(--ink-body);
    font-family: var(--font-mono);
    font-size: 0.8rem;
    cursor: pointer;
    transition:
      border-color 0.14s ease,
      color 0.14s ease,
      background-color 0.14s ease;
  }
  .tool-tab:hover {
    border-color: color-mix(in oklab, var(--signal) 55%, var(--rule));
    color: var(--ink);
  }
  .tool-tab.active {
    border-color: var(--signal);
    background: color-mix(in oklab, var(--signal) 14%, var(--panel, var(--paper-raised)));
    color: var(--ink);
    font-weight: 600;
  }
  .translator-panel {
    border: 1px solid var(--rule);
    border-radius: var(--radius-card, 2px);
    background: var(--panel, var(--paper-raised));
    overflow: hidden;
  }
  .panel-meta {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem 1.5rem;
    padding: 0.9rem 1.15rem;
    border-bottom: 1px solid var(--rule);
    background: var(--paper-raised);
  }
  .meta-ecosystem {
    display: block;
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  .meta-note {
    margin: 0.2rem 0 0;
    color: var(--ink-body);
    font-size: 0.85rem;
  }
  .table-wrap {
    overflow-x: auto;
  }
  .cmd-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.86rem;
  }
  .cmd-table th,
  .cmd-table td {
    padding: 0.7rem 1.15rem;
    border-bottom: 1px solid var(--rule);
    text-align: left;
    vertical-align: middle;
  }
  .cmd-table tbody tr:last-child td {
    border-bottom: 0;
  }
  .cmd-table th {
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    font-weight: 500;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  .task-cell {
    color: var(--ink);
    font-weight: 500;
    white-space: nowrap;
  }
  .legacy-code {
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.8rem;
  }
  .omg-code {
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.82rem;
    font-weight: 500;
  }
</style>
