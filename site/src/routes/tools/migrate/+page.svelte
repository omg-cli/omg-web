<script lang="ts">
  import { SECURITY_ORIGIN, serializeJsonLd, SITE_ORIGIN } from '../../../../../shared/public-site';
  import SeoHead from '../../../lib/components/SeoHead.svelte';

  type PresetKey = 'tool-versions' | 'brewfile' | 'mise-toml' | 'node-python';

  const PRESETS = {
    'tool-versions': {
      label: '.tool-versions (asdf)',
      sample: 'nodejs 22.14.0\npython 3.13.2\ngo 1.24.0\nrust 1.86.0\nruby 3.4.1',
    },
    brewfile: {
      label: 'Brewfile (Homebrew)',
      sample:
        'brew "ripgrep"\nbrew "fd"\nbrew "bat"\nbrew "jq"\nbrew "node@22"\nbrew "python@3.13"',
    },
    'mise-toml': {
      label: 'mise.toml',
      sample:
        '[tools]\nnode = "22"\npython = "3.13"\nbun = "1.2"\nzig = "0.14"\nripgrep = "latest"',
    },
    'node-python': {
      label: '.nvmrc / .python-version',
      sample: 'v22.14.0\n3.13.2',
    },
  } as const satisfies Record<PresetKey, { readonly label: string; readonly sample: string }>;

  const KNOWN_RUNTIMES = new Map<string, string>([
    ['node', 'node'],
    ['nodejs', 'node'],
    ['python', 'python'],
    ['python3', 'python'],
    ['go', 'go'],
    ['golang', 'go'],
    ['rust', 'rust'],
    ['bun', 'bun'],
    ['deno', 'deno'],
    ['ruby', 'ruby'],
    ['java', 'java'],
    ['zig', 'zig'],
    ['dotnet', 'dotnet'],
    ['erlang', 'erlang'],
    ['php', 'php'],
    ['swift', 'swift'],
  ]);

  interface ParsedConfig {
    readonly runtimes: ReadonlyArray<{ readonly name: string; readonly version: string }>;
    readonly packages: ReadonlyArray<string>;
  }

  function parseConfigText(raw: string): ParsedConfig {
    const runtimes: Array<{ name: string; version: string }> = [];
    const packages: string[] = [];
    const seenRuntimes = new Set<string>();
    const seenPackages = new Set<string>();

    const addRuntime = (name: string, version: string) => {
      const cleanVersion = version.replace(/^v/iu, '').trim();
      if (!cleanVersion || seenRuntimes.has(name)) return;
      seenRuntimes.add(name);
      runtimes.push({ name, version: cleanVersion });
    };

    const addPackage = (pkg: string) => {
      const clean = pkg.trim();
      if (!clean || !/^[a-zA-Z0-9._+-]+$/u.test(clean) || seenPackages.has(clean)) return;
      seenPackages.add(clean);
      packages.push(clean);
    };

    for (const rawLine of raw.split(/\r?\n/u)) {
      const line = rawLine.replace(/#.*$/u, '').trim();
      if (!line || line.startsWith('[')) continue;

      // Brewfile: brew "ripgrep" or brew "node@22"
      const brewMatch = /^brew\s+["']([^"']+)["']/iu.exec(line);
      if (brewMatch?.[1]) {
        const entry = brewMatch[1].split('/').at(-1) ?? brewMatch[1];
        const [base, ver] = entry.split('@');
        const runtime = base ? KNOWN_RUNTIMES.get(base.toLowerCase()) : undefined;
        if (runtime && ver) {
          addRuntime(runtime, ver);
        } else {
          addPackage(entry.replace(/@.*$/u, ''));
        }
        continue;
      }

      // mise.toml / TOML key = "value"
      const tomlMatch = /^([a-zA-Z0-9_-]+)\s*=\s*["']([^"']+)["']/u.exec(line);
      if (tomlMatch?.[1] && tomlMatch[2]) {
        const key = tomlMatch[1].toLowerCase();
        const runtime = KNOWN_RUNTIMES.get(key);
        if (runtime) {
          addRuntime(runtime, tomlMatch[2]);
        } else {
          addPackage(key);
        }
        continue;
      }

      // .tool-versions: nodejs 22.14.0
      const parts = line.split(/\s+/u);
      if (parts.length >= 2 && parts[0] && parts[1]) {
        const runtime = KNOWN_RUNTIMES.get(parts[0].toLowerCase());
        if (runtime) {
          addRuntime(runtime, parts[1]);
        } else {
          addPackage(parts[0]);
        }
        continue;
      }

      // Bare .nvmrc (v22.14.0) or .python-version (3.13.2)
      if (/^v?\d+(?:\.\d+){0,2}$/u.test(line)) {
        const clean = line.replace(/^v/iu, '');
        const major = Number(clean.split('.')[0]);
        if (major >= 14 && major <= 30 && !seenRuntimes.has('node')) {
          addRuntime('node', clean);
        } else if (major === 3 && !seenRuntimes.has('python')) {
          addRuntime('python', clean);
        }
      }
    }

    return { runtimes, packages };
  }

  let activePreset = $state<PresetKey>('tool-versions');
  let inputText = $state<string>(PRESETS['tool-versions'].sample);
  let copied = $state(false);

  const parsed = $derived(parseConfigText(inputText));

  const generatedCommands = $derived.by(() => {
    const lines: string[] = ['# 1. Install OMG (Linux, WSL2, or Apple Silicon macOS)'];
    lines.push(`curl -fsSL ${SITE_ORIGIN}/install.sh | bash`);
    if (parsed.packages.length > 0) {
      lines.push('', '# 2. Install native system packages with security admission');
      lines.push(`omg install ${parsed.packages.join(' ')}`);
    }
    if (parsed.runtimes.length > 0) {
      lines.push('', '# 3. Activate zero-shim language runtimes');
      for (const rt of parsed.runtimes) {
        lines.push(`omg use ${rt.name} ${rt.version}`);
      }
    }
    lines.push('', '# 4. Verify environment, capture omg.lock, and run security audit');
    lines.push('omg doctor && omg env capture && omg audit');
    return lines.join('\n');
  });

  function selectPreset(key: PresetKey): void {
    activePreset = key;
    inputText = PRESETS[key].sample;
    copied = false;
  }

  async function copyCommands(): Promise<void> {
    try {
      await navigator.clipboard.writeText(generatedCommands);
      copied = true;
      setTimeout(() => {
        copied = false;
      }, 2200);
    } catch {
      copied = false;
    }
  }

  const canonical = `${SITE_ORIGIN}/tools/migrate/`;
  const structuredData = serializeJsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Config Converter', item: canonical },
        ],
      },
      {
        '@type': 'WebApplication',
        name: 'OMG Config Migration Converter',
        url: canonical,
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Linux, macOS, WSL2',
        description:
          'Convert .tool-versions, Brewfile, mise.toml, .nvmrc, and .python-version files into OMG commands locally in your browser with zero signup.',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Does the OMG Config Converter send my files to a server?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'No. Parsing runs 100% locally in your browser with zero signup and zero network uploads.',
            },
          },
          {
            '@type': 'Question',
            name: 'Which configuration formats can I convert to OMG commands?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'You can paste .tool-versions (asdf), Brewfile (Homebrew), mise.toml, .nvmrc, and .python-version files to generate ready-to-run omg install and omg use commands.',
            },
          },
        ],
      },
    ],
  });
</script>

<SeoHead
  title="Config to OMG Converter (.tool-versions, Brewfile)"
  description="Convert .tool-versions, Brewfile, mise.toml, .nvmrc, and .python-version files into OMG install and runtime commands locally in your browser."
  path="/tools/migrate/"
  {structuredData}
/>

<main id="main-content" class="tool-shell">
  <header class="tool-header">
    <p class="tool-kicker">Free browser tool · 100% client-side · No signup</p>
    <h1>Config to OMG Converter</h1>
    <p class="tool-lead">
      Paste a <code>.tool-versions</code>, <code>Brewfile</code>, <code>mise.toml</code>,
      <code>.nvmrc</code>, or <code>.python-version</code> file to generate verified
      <code>omg install</code> and <code>omg use</code> commands immediately.
    </p>
  </header>

  <div class="preset-bar" role="group" aria-label="Sample configuration presets">
    {#each Object.entries(PRESETS) as [key, preset] (key)}
      <button
        type="button"
        class="preset-btn"
        aria-pressed={activePreset === key}
        onclick={() => selectPreset(key as PresetKey)}
      >
        {preset.label}
      </button>
    {/each}
  </div>

  <div class="converter-grid">
    <section class="pane" aria-labelledby="input-heading">
      <div class="pane-bar">
        <h2 id="input-heading">1. Paste existing config</h2>
        <span class="pane-meta"
          >{parsed.runtimes.length} runtimes · {parsed.packages.length} packages</span
        >
      </div>
      <label class="sr-only" for="config-input">Existing configuration file contents</label>
      <textarea
        id="config-input"
        bind:value={inputText}
        rows={11}
        spellcheck="false"
        placeholder="Paste .tool-versions, Brewfile, mise.toml, .nvmrc, or .python-version…"
      ></textarea>
    </section>

    <section class="pane" aria-labelledby="output-heading">
      <div class="pane-bar">
        <h2 id="output-heading">2. Generated OMG commands</h2>
        <button type="button" class="copy-btn" onclick={() => void copyCommands()}>
          {copied ? 'Copied' : 'Copy commands'}
        </button>
      </div>
      <pre class="output-code"><code>{generatedCommands}</code></pre>
    </section>
  </div>

  <section class="tool-footer-grid" aria-label="Next steps">
    <a class="next-card" href="/compare/">
      <span class="next-kicker">17 comparison guides</span>
      <strong>Compare OMG with mise, asdf, Homebrew, Nix &amp; yay &rarr;</strong>
    </a>
    <a class="next-card" href="/docs/environments/">
      <span class="next-kicker">Drift detection</span>
      <strong>Read the omg.lock environment guide &rarr;</strong>
    </a>
    <a class="next-card" href={`${SECURITY_ORIGIN}/check`} rel="noopener noreferrer">
      <span class="next-kicker">Supply-chain defense</span>
      <strong>Check any package for CVEs &amp; malware on OMG Security &#8599;</strong>
    </a>
  </section>
</main>

<style>
  .tool-shell {
    width: var(--site-width);
    margin-inline: auto;
    padding-block: clamp(2.5rem, 6vw, 4.5rem);
  }
  .tool-kicker {
    margin: 0 0 0.5rem;
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    font-weight: 500;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--page-title);
    font-weight: 700;
    letter-spacing: -0.035em;
    line-height: 1.08;
  }
  .tool-lead {
    max-width: 46rem;
    margin: 0.9rem 0 0;
    color: var(--ink-body);
    font-size: 1rem;
    line-height: 1.65;
  }
  .tool-lead code {
    padding: 0.1em 0.35em;
    border: 1px solid var(--rule);
    border-radius: var(--radius-control, 2px);
    background: var(--panel);
    font-family: var(--font-mono);
    font-size: 0.85em;
  }
  .preset-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-block: 1.75rem 1.25rem;
  }
  .preset-btn {
    min-height: 2.4rem;
    padding: 0.4rem 0.85rem;
    border: 1px solid var(--control-border, var(--rule-strong));
    border-radius: var(--radius-control, 2px);
    background: var(--panel);
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.78rem;
    cursor: pointer;
  }
  .preset-btn[aria-pressed='true'],
  .preset-btn:hover {
    border-color: var(--signal);
    color: var(--signal);
  }
  .converter-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.25rem;
  }
  .pane {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--rule-strong);
    border-radius: var(--radius-panel, 2px);
    background: var(--panel);
    overflow: hidden;
  }
  .pane-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--rule);
    background: var(--paper-raised);
  }
  .pane-bar h2 {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .pane-meta {
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.72rem;
  }
  textarea {
    width: 100%;
    flex: 1;
    min-height: 16rem;
    padding: 1rem;
    border: 0;
    background: transparent;
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.85rem;
    line-height: 1.6;
    resize: vertical;
  }
  textarea:focus {
    outline: 2px solid var(--signal);
    outline-offset: -2px;
  }
  .output-code {
    margin: 0;
    padding: 1rem;
    overflow-x: auto;
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.84rem;
    line-height: 1.65;
  }
  .copy-btn {
    min-height: 2.1rem;
    padding: 0.3rem 0.75rem;
    border: 1px solid var(--signal);
    border-radius: var(--radius-control, 2px);
    background: var(--signal);
    color: var(--signal-ink);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
  }
  .copy-btn:hover {
    border-color: var(--signal-hover);
    background: var(--signal-hover);
  }
  .tool-footer-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem;
    margin-top: 2rem;
  }
  .next-card {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    padding: 1rem 1.15rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius-card, 2px);
    background: var(--panel);
    text-decoration: none;
  }
  .next-card:hover {
    border-color: var(--signal);
  }
  .next-kicker {
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.7rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .next-card strong {
    color: var(--ink);
    font-size: 0.9rem;
    line-height: 1.45;
  }
  @media (max-width: 52rem) {
    .converter-grid,
    .tool-footer-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
