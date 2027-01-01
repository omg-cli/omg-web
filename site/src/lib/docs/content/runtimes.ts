/**
 * Curated runtime handbook. Reviewed against the omg-cli/omg implementation and
 * docs/runtimes.md at the commit recorded in the topic registry.
 */
import type { DocsTopic } from '../topic';
import { docsTopicMeta } from '../topics';

export const runtimesTopic: DocsTopic = {
  ...docsTopicMeta('runtimes'),
  tracks: {
    beginner: {
      summary:
        'Install and switch your first language runtime in seconds with omg use, let OMG auto-detect project versions when you cd into a folder, and migrate safely from older managers.',
      focus: [
        'Switching Node.js or Python with omg use node 22 and omg use python 3.12',
        'Automatic per-directory version switching via the shell hook',
        'Non-destructive migration from nvm, pyenv, or rustup and quick troubleshooting',
      ],
    },
    intermediate: {
      summary:
        'Work across all 14 native runtimes, understand version-file priority across .nvmrc, .python-version, .tool-versions, and .omg.toml, and share project environments with teammates.',
      focus: [
        'All 14 supported runtimes including Node, Python, Go, Rust, Ruby, Java, Bun, Deno, Pi, Zig, .NET, Erlang, PHP, and Swift',
        'Per-runtime version file priority and upward directory resolution',
        'Daily Node, Python venv, Rust toolchain, Deno, and omg env capture/check workflows',
      ],
    },
    expert: {
      summary:
        'Understand OMG’s zero-shim PATH architecture, install-time advisory screening and checksum verification for runtime archives, CI/container pinning, and offline cache management.',
      focus: [
        'Zero-shim direct PATH prepending versus shim-based version managers',
        'Install-time /v2/packages/assess/local admission, OSV fallback, and SHA-256 verification',
        'Reproducible CI/container pinning, OMG_DATA_DIR caching, and explicit version removal',
      ],
    },
  },
  sections: [
    {
      id: 'quick-start',
      heading: 'Switch your first runtime in 30 seconds',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'You do not need separate version managers for Node.js, Python, Go, or Rust. One command, omg use, downloads the version you ask for into your user directory (no sudo required) and puts it at the front of your PATH.',
            'Once your shell hook is active, OMG also switches versions automatically whenever you cd into a project directory that contains a version file such as .node-version, .nvmrc, .python-version, or .tool-versions. Leave the folder and your shell returns to your default PATH.',
          ],
        },
        {
          kind: 'steps',
          steps: [
            {
              text: 'Install and activate Node.js 22 for your current shell.',
              command: 'omg use node 22',
            },
            {
              text: 'Install and activate Python 3.12 the exact same way.',
              command: 'omg use python 3.12',
            },
            {
              text: 'Verify which binary OMG selected and list installed versions.',
              command: 'omg which node && omg list node',
            },
            {
              text: 'Pin a version inside a project so OMG switches automatically whenever you cd into it.',
              command: 'echo "22" > .node-version',
            },
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'Auto-detection runs through the shell hook installed by omg hook. When you enter a folder with a matching version file, OMG activates that installed version automatically without requiring a manual switch command.',
        },
      ],
    },
    {
      id: 'supported',
      heading: 'Supported runtimes',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'OMG manages 14 native runtimes directly without delegating to external version managers. Each runtime installs into its own isolated version directory and exposes its standard binaries on PATH.',
          ],
        },
        {
          kind: 'table',
          title: 'All 14 native runtimes and their binaries',
          columns: ['Runtime', 'Install and inspect'],
          rows: [
            ['Node.js', 'omg use node 22, then omg which node. Provides node, npm, and npx'],
            ['Python', 'omg use python 3.12. Provides python3 and pip'],
            ['Go', 'omg use go 1.21. Provides go and gofmt'],
            ['Rust', 'omg use rust stable or omg use rust nightly. Provides rustc and cargo'],
            ['Ruby', 'omg use ruby 3.2. Provides ruby and gem'],
            ['Java', 'omg use java 21. Provides java and javac'],
            ['Bun', 'omg use bun latest. Provides bun'],
            ['Deno', 'omg use deno latest. Provides deno'],
            ['Pi', 'omg use pi 0.83.0. Installs through npm with lifecycle scripts disabled'],
            ['Zig', 'omg use zig 0.13.0. Provides zig'],
            ['.NET', 'omg use dotnet 8.0. Provides dotnet'],
            ['Erlang', 'omg use erlang 26.2. Provides erl and erlc'],
            ['PHP', 'omg use php 8.3. Provides php'],
            ['Swift', 'omg use swift 5.10. Provides swift and swiftc'],
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'Unknown runtime names fail explicitly. OMG does not invoke or download another version manager. In v0.2.0, runtime downloads and archive extractions enforce bounded overall deadlines, async subprocess waits, and symlink-safe staging across all runtime managers.',
        },
      ],
    },
    {
      id: 'switching',
      heading: 'How version switching works',
      level: 'intermediate',
      blocks: [
        {
          kind: 'diagram',
          diagram: {
            title: 'Which version file wins',
            caption:
              'OMG reads the project directory first and then its parents. Dedicated pins and supported language manifests come before .tool-versions; package.json follows for Node and Bun. Supported mise configuration layers are considered after these files in each directory.',
            nodes: [
              {
                id: 'folder',
                label: 'Project directory',
                detail: 'checked upward',
                tone: 'signal',
              },
              { id: 'dedicated', label: 'Runtime-specific pin', detail: '.node-version, go.mod' },
              { id: 'manifest', label: 'Language manifest', detail: 'go.mod, pyproject.toml' },
              { id: 'tool-versions', label: '.tool-versions', detail: 'multi-runtime pin' },
              { id: 'package-json', label: 'package.json', detail: 'Node.js or Bun' },
              { id: 'active', label: 'Version on PATH' },
            ],
            edges: [
              { from: 'folder', to: 'dedicated' },
              { from: 'dedicated', to: 'manifest', label: 'not set', dashed: true },
              { from: 'manifest', to: 'tool-versions', label: 'not set', dashed: true },
              { from: 'tool-versions', to: 'package-json', label: 'not set', dashed: true },
              { from: 'dedicated', to: 'active' },
              { from: 'manifest', to: 'active' },
              { from: 'tool-versions', to: 'active' },
              { from: 'package-json', to: 'active' },
            ],
          },
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'OMG is designed around native language version files (.node-version, .python-version, go.mod, rust-toolchain.toml) and standard .tool-versions. Portable environment plans use .omg.toml via omg env export and omg env plan. Support for mise.toml is strictly a migration compatibility surface so teams transitioning from mise can run without rewriting repository configurations; it is not OMG’s default or native configuration format.',
        },
        {
          kind: 'steps',
          steps: [
            {
              text: 'The generated shell hook invokes omg hook-env when the prompt or directory changes.',
            },
            {
              text: 'OMG reads version files in the current directory and then walks through its parents. The nearest pin wins.',
            },
            {
              text: 'The hook resets the base PATH and prepends the concrete installed version directory requested by each pin.',
            },
            { text: 'Subshells, tmux, and screen inherit the resulting PATH.' },
          ],
        },
        {
          kind: 'table',
          title: 'Version file priority per runtime',
          columns: ['Runtime', 'Detection order'],
          rows: [
            ['Node.js', '.node-version, .nvmrc, .tool-versions, then package.json'],
            ['Python', '.python-version, pyproject.toml, then .tool-versions'],
            ['Go', '.go-version, go.mod, then .tool-versions'],
            ['Rust', 'rust-toolchain, rust-toolchain.toml, then .tool-versions'],
            ['Ruby', '.ruby-version, then .tool-versions'],
            ['PHP', '.php-version, then .tool-versions'],
            ['Swift', '.swift-version, then .tool-versions'],
            ['Java', '.java-version, then .tool-versions'],
            ['Bun', '.bun-version, .tool-versions, then package.json'],
            ['Deno', '.deno-version, .dvmrc, then .tool-versions'],
            ['Zig', '.zig-version, then .tool-versions'],
            ['.NET', 'global.json, then .tool-versions'],
            ['Erlang and Pi', '.tool-versions'],
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'When no version file matches, the hook restores the base PATH. omg use installs the requested version and updates its current symlink. A matching project pin controls PATH the next time the hook runs. Runtime archives have provider-specific host support; native runtime management runs on supported Unix targets and is not a native Windows installation path.',
          ],
        },
      ],
    },
    {
      id: 'examples',
      heading: 'Common per-project runtime workflows',
      level: 'intermediate',
      blocks: [
        {
          kind: 'commands',
          title: 'Node.js',
          commands: [
            'omg use node lts',
            'omg list node',
            'omg list node --available',
            'omg which node',
          ],
        },
        {
          kind: 'commands',
          title: 'Python with a virtual environment',
          commands: ['omg use python 3.12', 'omg list python', 'omg which python'],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Record the required installed Python version in .python-version before relying on the shell hook. At a new prompt, verify python3 --version and which -a python3. Then create a fresh environment with python3 -m venv .venv. Invoke .venv/bin/python and .venv/bin/python -m pip explicitly: the v0.2.0 Bash and Zsh hooks reset PATH at each prompt and can undo virtual-environment activation.',
          ],
        },
        {
          kind: 'commands',
          title: 'Rust components through rust-toolchain.toml',
          language: 'toml',
          commands: ['[toolchain]', 'channel = "stable"', 'components = ["clippy", "rustfmt"]'],
        },
        {
          kind: 'commands',
          title: 'Deno',
          commands: [
            'omg use deno latest',
            'echo "2.9" > .deno-version',
            'omg list deno --available',
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'On Arch, Debian, and Ubuntu, omg env capture records explicit package names and the versions found by probing supported OMG runtimes and registry tools into omg.lock. Teammates use omg env check to inspect drift, and omg env export / omg env plan work with portable .omg.toml manifests. This capture path is unavailable on Fedora and macOS. The lock does not record system package versions or application dependencies.',
          ],
        },
      ],
    },
    {
      id: 'migration',
      heading: 'Migrating from other version managers',
      level: 'beginner',
      blocks: [
        {
          kind: 'note',
          tone: 'warning',
          text: 'There are no automatic migration subcommands. omg migrate only exports and imports a portable environment manifest. Migration from nvm, pyenv, or rustup is manual and non-destructive.',
        },
        {
          kind: 'steps',
          steps: [
            {
              text: 'Note your versions with the old tool, for example nvm list or pyenv versions.',
            },
            { text: 'Install the same versions with OMG.', command: 'omg use node 22' },
            {
              text: 'Keep both managers installed until you trust the switch, then remove the old entries from your shell profile.',
            },
          ],
        },
      ],
    },
    {
      id: 'problems',
      heading: 'When versions do not switch',
      level: 'beginner',
      blocks: [
        {
          kind: 'steps',
          steps: [
            { text: 'Inspect the version OMG selected.', command: 'omg which node' },
            {
              text: 'Check that the selected directory comes first in PATH.',
              command: 'which -a node',
            },
            {
              text: 'Confirm the project pin requests an installed version.',
              command: 'cat .node-version',
            },
            {
              text: 'Install or reactivate the requested version.',
              command: 'omg use node 22',
            },
            { text: 'Restart the shell so the hook reloads.', command: 'exec zsh' },
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'If the shell hook is missing entirely, PATH never updates on directory change. Confirm that eval of omg hook for your shell is present in the profile, and see the troubleshooting topic for the full checklist. Conflicting global packages from a previous manager can shadow OMG binaries; remove those PATH entries first.',
          ],
        },
      ],
    },
    {
      id: 'zero-shim-and-admission',
      heading: 'Zero-shim PATH architecture and install-time screening',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Traditional shim managers place wrapper scripts on PATH that intercept every invocation of node, python3, or ruby to resolve the active version at runtime. OMG avoids shims entirely: omg hook-env resolves version files once when the directory or prompt changes, resets the base PATH, and prepends the concrete bin directory of each pinned runtime.',
            'Every command invocation executes the native binary directly with zero wrapper indirection, and child processes such as editors, subshells, tmux, and screen inherit the exact resolved PATH.',
          ],
        },
        {
          kind: 'table',
          title: 'Zero-shim PATH versus shim managers',
          columns: ['Property', 'OMG zero-shim behavior'],
          rows: [
            [
              'Binary dispatch',
              'Direct execution of the real binary inside ~/.local/share/omg/versions; no wrapper script on PATH',
            ],
            [
              'Resolution timing',
              'Computed by omg hook-env on directory or prompt change rather than on every binary invocation',
            ],
            [
              'Process inheritance',
              'Subshells, build scripts, tmux, and screen inherit the concrete PATH directly',
            ],
            [
              'Python venv caveat',
              'Bash and Zsh hooks reset PATH per prompt in v0.2.1; invoke .venv/bin/python explicitly',
            ],
          ],
        },
        {
          kind: 'bullets',
          items: [
            'Install-time advisory screening: before installing a managed runtime version, OMG screens the candidate through live advisory and behavioral admission (/v2/packages/assess/local with OSV fallback). Findings or unknown coverage require explicit foreground-terminal confirmation; --yes never bypasses security findings or unknown coverage.',
            'Pre-check candidates in scripts or reviews with omg audit check <ecosystem> <name> <version> before running omg use.',
            'Provider checksum verification: archive-based managers compare downloaded bytes against published SHA-256 checksums when available. Python uses python-build-standalone metadata, Java uses Adoptium checksums, and Bun and Deno use release metadata or checksum sidecars. Pi installs through npm with lifecycle scripts disabled.',
            'Transport and atomic staging: direct runtime downloads use HTTPS with certificate validation. OMG stages each installation in a temporary directory on the same filesystem and publishes the version directory only after installation and validation succeed.',
          ],
        },
      ],
    },
    {
      id: 'storage',
      heading: 'CI pinning, cache layout, and offline runtime management',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Every runtime installs under the OMG data directory, defaulting to ~/.local/share/omg/versions on Linux and ~/Library/Application Support/omg/versions on macOS. You can relocate this store with OMG_DATA_DIR and derived cache state with OMG_CACHE_DIR for CI caches or container layers. Runtime installation and switching never require sudo.',
            'Once a runtime version is installed under OMG_DATA_DIR/versions, switching between installed versions with omg use or the shell hook is completely local and works offline. Removing an unused version requires switching away first and passing an explicit version to omg use <runtime> <version> --uninstall; OMG does not infer the version to delete from a project pin.',
          ],
        },
        {
          kind: 'commands',
          title: 'Pin runtimes in CI and container builds',
          commands: [
            'export OMG_DATA_DIR=/opt/omg-data',
            'export OMG_NO_UPDATE_CHECK=1',
            'omg use node 22',
            'omg use python 3.12',
            'omg which node && omg which python',
            'omg env check',
          ],
        },
        {
          kind: 'commands',
          title: 'Inspect and remove an explicit installed version',
          commands: ['omg list node', 'omg use node 20.10.0 --uninstall'],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'In container images, pin the OMG release (OMG_VERSION=v0.2.1, OMG_SKIP_SHELL=1, OMG_NO_TELEMETRY=1) or scaffold a Dockerfile with omg container init --installer-digest <sha256>, install required runtimes explicitly, and run omg env check as a read-only drift gate.',
        },
      ],
    },
  ],
};
