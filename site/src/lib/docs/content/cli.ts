/**
 * Curated CLI reference. Reviewed against src/cli/args.rs and docs/cli.md in
 * the omg-cli/omg repository at the commit recorded in the topic registry.
 *
 * The site keeps this page typed and intentionally explicit. It is a usable
 * index for people who need to choose a command, while the upstream markdown
 * remains the canonical long-form reference for command behavior and limits.
 */
import { SITE_ORIGIN } from '../../../../../shared/public-site';
import type { DocsTopic } from '../topic';
import { docsTopicMeta } from '../topics';

export const cliTopic: DocsTopic = {
  ...docsTopicMeta('cli'),
  tracks: {
    beginner: {
      summary:
        'Learn the six everyday commands for finding, inspecting, installing, updating, and checking software without memorizing internal flags.',
      focus: [
        'Your first 6 commands: search, install, info, use, update, and doctor',
        'Plain-English mental model of how OMG talks to your OS package manager',
        'Safe read-only exploration with --help and --dry-run before changing anything',
      ],
    },
    intermediate: {
      summary:
        'Use the full package, runtime, environment, developer tool, TUI dashboard, and daily audit command families.',
      focus: [
        'Full package management, all 14 runtimes, and gem:/npm:/cargo:/pip:/go: tools',
        'Environment lockfiles and drift checks with omg env check and omg env sync',
        'Interactive omg dash TUI and daily omg audit check and scan commands',
      ],
    },
    expert: {
      summary:
        'Automate OMG in scripts and CI with exit-code contracts, JSON output, offline Sigstore verification, checksum-pinned containers, and rollback recovery.',
      focus: [
        'Exit codes, --json support, and omg config validate nonzero CI gates',
        'Non-interactive admission rules where --yes never bypasses security findings',
        'omg audit slsa --bundle, omg container init --installer-digest, and snapshots/rollbacks',
      ],
    },
  },
  sections: [
    {
      id: 'first-commands',
      heading: 'Your first 6 commands',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'OMG gives you one consistent command line across Linux and macOS. When you install a system package, OMG talks to your operating system package manager (ALPM and AUR on Arch, APT on Debian or Ubuntu, DNF and RPM on Fedora, Homebrew on Apple Silicon macOS) and runs automatic security checks first. When you switch a language runtime, OMG manages isolated versions in your home directory without touching system defaults.',
          ],
        },
        {
          kind: 'diagram',
          diagram: {
            title: 'A safe first pass',
            caption:
              'Nothing here changes the machine until the fourth step, and that step asks for confirmation first.',
            nodes: [
              { id: 'help', label: 'omg --help', detail: 'the public list' },
              { id: 'search', label: 'omg search <query>', detail: 'find the package' },
              { id: 'preview', label: 'Preview install', detail: 'omg install ripgrep --dry-run' },
              {
                id: 'apply',
                label: 'omg install <package>',
                detail: 'now it changes',
                tone: 'signal',
              },
              { id: 'doctor', label: 'omg doctor', detail: 'reads exit status' },
            ],
            edges: [
              { from: 'help', to: 'search' },
              { from: 'search', to: 'preview' },
              { from: 'preview', to: 'apply' },
              { from: 'apply', to: 'doctor' },
            ],
          },
        },
        {
          kind: 'table',
          title: 'The six everyday commands',
          columns: ['Command', 'What it does'],
          rows: [
            [
              'omg search <query>',
              'Search your OS package repositories without changing anything on the machine',
            ],
            [
              'omg info <package>',
              'Read the package description, version, and source before you install it',
            ],
            [
              'omg install <package>',
              'Run automatic security checks, ask for confirmation, and install the package',
            ],
            [
              'omg use <runtime> [version]',
              'Install or switch a language runtime such as Node, Python, Go, or Rust',
            ],
            ['omg update', 'Check for and apply updates to your installed packages'],
            [
              'omg doctor',
              'Verify that your package backend, PATH, shell hook, and daemon are healthy',
            ],
          ],
        },
        {
          kind: 'commands',
          title: 'Try your first session',
          commands: [
            'omg search ripgrep',
            'omg info ripgrep',
            'omg install ripgrep',
            'omg use node 22',
            'omg update',
            'omg doctor',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'Every command accepts --help for its exact options. Add --dry-run to omg install or omg update when you want to preview changes before confirming.',
        },
      ],
    },
    {
      id: 'orientation',
      heading: 'How to read the command line',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'This reference targets v0.2.1. The CLI has one parser for package operations, runtime managers, project tasks, environment records, and team or enterprise workflows. omg --help shows the public command list. Add --all-commands to include advanced commands, and add --help after any command or subcommand for its exact arguments.',
            'Native Windows has no backend; use OMG inside WSL2 so the Linux guest supplies the package backend. Runtime and audit coverage varies by provider and platform.',
            'omg completions supports Bash, Zsh, Fish, PowerShell (pwsh), and Elvish. The directory-change PATH hook emits Bash, Zsh, and Fish scripts; PowerShell and Elvish are completion-only values and return an unsupported-shell error when passed to omg hook.',
          ],
        },
        {
          kind: 'commands',
          title: 'Start here',
          commands: [
            'omg --help',
            'omg --all-commands --help',
            'omg doctor --network --eol',
            'omg status',
          ],
        },
        {
          kind: 'table',
          title: 'Global options',
          columns: ['Option', 'Effect'],
          rows: [
            [
              '-v, --verbose (repeatable)',
              'Increase detail; package build output is streamed live',
            ],
            [
              '-q, --quiet',
              'Suppress non-essential logs and fast-path banners; command results still print',
            ],
            [
              '--json',
              'Request JSON where the command supports it; output schemas vary by command',
            ],
            ['--all-commands', 'Include advanced commands in top-level help'],
            ['-h, --help / -V, --version', 'Print command help or the installed OMG version'],
          ],
        },
      ],
    },
    {
      id: 'packages',
      heading: 'Package management',
      level: 'intermediate',
      blocks: [
        {
          kind: 'table',
          title: 'Every package command',
          columns: ['Command', 'Purpose and important options'],
          rows: [
            [
              'omg search <query> (s)',
              'Search configured repositories; --detailed, --no-aur, and --limit control source detail and result count',
            ],
            [
              'omg install [packages] (i)',
              'Install packages or open the interactive picker; --yes, --dry-run, --review, and --allow-local-file',
            ],
            [
              'omg remove <packages> (r)',
              'Remove packages; --recursive is Arch-only, with --yes and --dry-run',
            ],
            [
              'omg update (u)',
              'Update packages; --check, --yes, --dry-run, --review, --no-sync, --aur-only, --fast, and --turbo',
            ],
            ['omg info <package>', 'Show package metadata from the active backend'],
            ['omg why <package>', 'Show dependency parents; --reverse shows dependents'],
            ['omg outdated', 'List packages with available updates'],
            ['omg size', 'Show package disk usage; --tree <package> and --limit <n> refine it'],
            ['omg blame <package>', 'Show when and why a package was installed'],
            [
              'omg clean',
              'Remove orphans or caches; --orphans, --cache, --aur, --all, --dry-run, --yes',
            ],
            ['omg explicit', 'List explicitly installed packages; --count prints only the count'],
            ['omg sync (sy)', 'Refresh package databases from mirrors'],
            ['omg ec / tc / oc / uc', 'Print explicit, total, orphan, or available-update counts'],
          ],
        },
        {
          kind: 'commands',
          title: 'Safe package workflow',
          commands: [
            'omg search ripgrep --detailed',
            'omg install ripgrep --dry-run',
            'omg install ripgrep --yes',
            'omg history --search ripgrep',
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'Package operations are backend-specific. AUR recipes execute community build code, and rollback depends on the backend, cached archives, or reachable source history. Keep the native package manager available for recovery. The Bash and Zsh hooks provide omg-ec, omg-tc, omg-oc, and omg-uc count helpers. The v0.2.1 CLI also provides omg ec, omg tc, omg oc, and omg uc.',
        },
      ],
    },
    {
      id: 'runtimes',
      heading: 'Runtime management',
      level: 'intermediate',
      blocks: [
        {
          kind: 'table',
          title: 'Runtime commands',
          columns: ['Command', 'Purpose and options'],
          rows: [
            [
              'omg use <runtime> [version]',
              'Install or select a version; omit the version to use a detected project pin. --uninstall requires an explicit version',
            ],
            [
              'omg list [runtime]',
              'List installed versions; --available or -a lists downloadable versions',
            ],
            ['omg which <runtime>', 'Report the version selected for the current directory'],
            [
              'omg hook <shell>',
              'Print or install the directory-change hook; --uninstall removes the managed hook',
            ],
          ],
        },
        {
          kind: 'table',
          title: 'Native runtime managers',
          columns: ['Runtime', 'Names, pins, and exposed tools'],
          rows: [
            [
              'node',
              'Alias nodejs; .node-version, .nvmrc, .tool-versions, and package.json; node, npm, npx',
            ],
            [
              'python',
              'Alias python3; .python-version, pyproject.toml, and .tool-versions; python3, pip',
            ],
            ['go', 'Alias golang; .go-version, go.mod, and .tool-versions; go, gofmt'],
            [
              'rust',
              'Alias rustlang; rust-toolchain, rust-toolchain.toml, and .tool-versions; rustc, cargo',
            ],
            ['ruby', '.ruby-version and .tool-versions; ruby, gem'],
            ['java', '.java-version and .tool-versions; java, javac'],
            ['bun', 'Alias bunjs; .bun-version, .tool-versions, and package.json; bun'],
            ['pi', '.tool-versions; pi'],
            ['deno', '.deno-version, .dvmrc, and .tool-versions; deno'],
            ['zig', 'Alias ziglang; .zig-version and .tool-versions; zig'],
            ['dotnet', 'global.json and .tool-versions; dotnet'],
            ['erlang', '.tool-versions; erl, erlc'],
            ['php', '.php-version and .tool-versions; php'],
            ['swift', '.swift-version and .tool-versions; swift, swiftc'],
          ],
        },
        {
          kind: 'table',
          title: 'The exact 54 registry tools',
          columns: ['Registry', 'Names'],
          rows: [
            [
              'GitHub-release tools',
              'ripgrep, fd, bat, eza, fzf, zoxide, starship, just, task, jq, yq, gh, lazygit, delta, neovim, helix, zellij, helm, k9s, terraform, opentofu, vault, consul, minikube, kind, kustomize, tilt, skaffold, lazydocker, glow, pandoc, shellcheck, shfmt, hadolint, actionlint, hyperfine, tokei, dust, duf, procs, ruff, uv, fnm, protoc, terragrunt, packer, dive, golangci-lint, delve, stylua, kotlin, scala, elixir, ghcup',
            ],
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'The hook walks from the current directory toward its parents; the nearest explicit pin wins. It also reads mise.toml, .mise.toml, and package.json where the native parser supports them. Unknown runtime names fail explicitly instead of invoking another version manager.',
          ],
        },
      ],
    },
    {
      id: 'development',
      heading: 'Tasks, developer tools, and project setup',
      level: 'intermediate',
      blocks: [
        {
          kind: 'table',
          title: 'Development commands',
          columns: ['Command', 'Purpose and options'],
          rows: [
            [
              'omg run <task>',
              'Run a detected project task; --watch, --parallel, --using <ecosystem>, and --all are mutually exclusive modes',
            ],
            [
              'omg new <stack> <name>',
              'Scaffold rust, react, node, python, or go projects; alias create',
            ],
            [
              'omg tool install <name>',
              'Install a curated registry tool or an ecosystem-prefixed tool (gem:, npm:, cargo:, pip:, go:)',
            ],
            ['omg tool list / remove <name>', 'Inspect or remove managed tools'],
            ['omg tool update <name>', 'Update one tool or use the special name all'],
            ['omg tool search <query> / registry', 'Search or list the curated tool registry'],
            [
              'omg init',
              'Run first setup; --defaults or a non-interactive terminal applies defaults and captures omg.lock; --skip-shell and --skip-daemon skip those setup actions',
            ],
          ],
        },
        {
          kind: 'table',
          title: 'Ecosystem-prefixed tool installs',
          columns: ['Prefix', 'Example'],
          rows: [
            ['gem:', 'omg tool install gem:rubocop'],
            ['npm:', 'omg tool install npm:typescript'],
            ['cargo:', 'omg tool install cargo:bacon'],
            ['pip:', 'omg tool install pip:ruff'],
            ['go:', 'omg tool install go:golang.org/x/tools/gopls'],
          ],
        },
        {
          kind: 'table',
          title: 'Task detection',
          columns: ['Project file', 'Native command family'],
          rows: [
            ['package.json', 'npm, yarn, pnpm, or bun scripts'],
            ['deno.json', 'deno task'],
            ['Cargo.toml / Makefile / Taskfile.yml', 'cargo, make, or task'],
            ['pyproject.toml / Pipfile', 'poetry or pipenv'],
            ['composer.json / pom.xml / build.gradle', 'composer, Maven, or Gradle'],
            ['mise.toml / .mise.toml', 'OMG reads supported tasks, tools, and environment entries'],
          ],
        },
      ],
    },
    {
      id: 'shell-and-workspaces',
      heading: 'Shell integration, Git hooks, and workspaces',
      level: 'intermediate',
      blocks: [
        {
          kind: 'table',
          title: 'Shell and monorepo commands',
          columns: ['Command', 'Purpose and options'],
          rows: [
            [
              'omg completions <shell>',
              'Install completions for bash, zsh, fish, powershell/pwsh, or elvish; --stdout prints instead',
            ],
            [
              'omg hooks install',
              'Install environment-sync Git hooks; --force overwrites existing hooks',
            ],
            ['omg hooks uninstall / status', 'Remove hooks or show their status'],
            ['omg hooks run <hook>', 'Run pre-commit, post-checkout, or post-merge manually'],
            ['omg workspace init <name>', 'Create a workspace definition'],
            ['omg workspace add <path>', 'Add a project; --name overrides the directory name'],
            ['omg workspace remove <project> / list', 'Remove a project or list workspace members'],
            [
              'omg workspace run <command>',
              'Run across projects; --parallel, --filter, and --yes control execution',
            ],
            [
              'omg workspace diff [branch]',
              'Compare workspace environments with a branch (default main)',
            ],
            ['omg workspace check / status', 'Check project environments or show workspace state'],
          ],
        },
        {
          kind: 'commands',
          title: 'Shell setup examples',
          commands: [
            'eval "$(omg hook bash)"',
            'eval "$(omg hook zsh)"',
            'omg hook fish | source',
            'omg completions powershell',
          ],
        },
      ],
    },
    {
      id: 'diagnostics',
      heading: 'Daily status, TUI dashboard, and security audits',
      level: 'intermediate',
      blocks: [
        {
          kind: 'commands',
          title: 'Daily dashboard and security checks',
          commands: [
            'omg dash',
            'omg audit check npm lodash 4.17.21',
            'omg audit scan',
            'omg audit eol',
          ],
        },
        {
          kind: 'table',
          title: 'Health, dashboard, and diagnostics',
          columns: ['Command', 'Purpose and options'],
          rows: [
            [
              'omg dash (d)',
              'Open the interactive TUI dashboard for package search, updates, runtime switching, daemon status, and system monitoring',
            ],
            [
              'omg status',
              'Show package totals, updates, orphans, vulnerabilities, and cached runtimes; --fast uses counts only',
            ],
            [
              'omg doctor',
              'Check backend, daemon, PATH, and shell hook; --network tests mirrors and --eol checks runtime end-of-life. Exit 0 means no health issues were found; warnings can remain. Issues exit nonzero. --turbo instead primes sudo credentials; it does not run the health checks',
            ],
            [
              'omg audit check <ecosystem> <name> <version>',
              'Run a pre-install version assessment against OMG Security (/v2/packages/assess/local) before installing a package or tool',
            ],
            [
              'omg audit [scan]',
              'Scan installed packages for advisories using the daemon or direct backend. Findings are report-only by default; audit scan --fail-on-findings makes them fail the command',
            ],
            [
              'omg audit sbom',
              'Write a CycloneDX system-package SBOM on Arch, Debian, Ubuntu, or Fedora; -o/--output selects the file. --inventory-only explicitly skips advisory matching',
            ],
            ['omg audit secrets', 'Scan a directory for credentials; -p/--path selects it'],
            [
              'omg audit log',
              'Read or export audit entries; --limit, --severity, and --export filter output',
            ],
            [
              'omg audit verify / policy',
              'Check local audit-chain consistency or show policy status',
            ],
            [
              'omg audit slsa <package>',
              'Verify supported artifact signatures against the required --certificate-identity and --certificate-oidc-issuer values, or an offline Sigstore --bundle <path>; this does not establish a SLSA level',
            ],
            [
              'omg audit licenses',
              'Report installed-package licenses on Arch; --format, --export, and --filter control output. --check-policy checks the full installed inventory and exits nonzero on policy violations',
            ],
            [
              'omg audit fix',
              'Upgrade vulnerable Arch packages when updates are available; --dry-run, --yes, and --min-severity',
            ],
            [
              'omg audit export',
              'Export SOC 2 evidence on a supported backend; other accepted framework names are not implemented. --period records metadata rather than filtering events',
            ],
            [
              'omg audit eol',
              'Check end-of-life dates for installed Node.js, Python, Rust, Go, Ruby, Java, Bun, and Deno',
            ],
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'Audit verification checks local consistency, not authenticity or completeness. SBOM and compliance exports are plaintext evidence bundles; the SLSA-named command does not certify a SLSA build level.',
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'These audit options ship in v0.2.1. A failure to collect required inventory or advisories is an error, not an empty successful scan. An inventory-only SBOM marks advisory matching as skipped; it is not a vulnerability verdict.',
        },
      ],
    },
    {
      id: 'environments',
      heading: 'Environments, lockfiles, and migration',
      level: 'intermediate',
      blocks: [
        {
          kind: 'table',
          title: 'Environment state commands',
          columns: ['Command', 'Purpose and options'],
          rows: [
            [
              'omg env capture',
              'Write explicit package names and probed supported OMG runtime and registry-tool versions to omg.lock on Arch, Debian, or Ubuntu',
            ],
            [
              'omg env check',
              'Report drift against omg.lock on those backends without changing the machine',
            ],
            [
              'omg env share',
              'Publish a GitHub Gist; --description and --public control metadata and visibility',
            ],
            [
              'omg env sync <url-or-id>',
              'Fetch and check a shared environment record without installing software',
            ],
            [
              'omg env export --source-target <platform>',
              'Read omg.lock and print a portable TOML manifest; source-target identifies the capture platform',
            ],
            [
              'omg env plan --target <platform>',
              'Read .omg.toml and print a JSON requirements plan without installing or copying files',
            ],
            ['omg diff <to>', 'Compare the current lock or --from <file> with another lock file'],
            [
              'omg migrate export',
              'Write a portable manifest; -o/--output defaults to omg-manifest.json',
            ],
            [
              'omg migrate import <manifest>',
              'Map and install from a manifest; --dry-run previews changes',
            ],
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'Environment records are inventories and drift checks, not complete machine images. A shared Gist can disclose private package and runtime information, even when it is secret and unlisted.',
        },
      ],
    },
    {
      id: 'configuration-and-privacy',
      heading: 'Configuration and privacy',
      level: 'intermediate',
      blocks: [
        {
          kind: 'table',
          title: 'Configuration commands',
          columns: ['Command', 'Purpose'],
          rows: [
            ['omg config get <key> / set <key> <value>', 'Read or change a setting'],
            ['omg config list / validate', 'List effective settings or validate syntax and values'],
            ['omg config reset', 'Restore defaults; --yes skips confirmation'],
            ['omg config path', 'Print the active configuration path'],
            ['omg privacy status', 'Show local privacy settings and policy summary'],
            ['omg privacy export', 'Export local OMG data; -o/--output selects a file'],
            ['omg privacy opt-out / opt-in', 'Disable or re-enable telemetry collection'],
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Configuration paths follow XDG on Linux and WSL and Application Support on macOS. Unprivileged processes can use OMG_DATA_DIR, OMG_CONFIG_DIR, OMG_CACHE_DIR, and OMG_SOCKET_PATH overrides; root ignores these caller-supplied locations. Review exported data before sharing it.',
          ],
        },
      ],
    },
    {
      id: 'automation-and-ci',
      heading: 'Scripting, CI exit codes, and admission rules',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'In non-interactive scripts and CI jobs, rely on explicit exit-status contracts rather than scraping human output. Install-time advisory and behavioral admission runs across Arch, Debian/Ubuntu, Fedora, Homebrew, managed runtimes, and tools: findings or unknown coverage require explicit foreground-terminal confirmation, and --yes never bypasses security findings, unknown coverage, or required AUR source review.',
          ],
        },
        {
          kind: 'table',
          title: 'Exit status and automation contracts in v0.2.1',
          columns: ['Command or option', 'What an agent or CI job can rely on'],
          rows: [
            [
              'omg env check',
              'Read-only comparison; missing omg.lock or detected drift exits nonzero',
            ],
            [
              'omg audit scan --fail-on-findings',
              'Findings and scan errors exit nonzero; omit the flag for report-only findings',
            ],
            [
              'omg audit licenses --check-policy',
              'Arch only; policy violations fail even when --filter narrows displayed rows',
            ],
            [
              'omg config validate',
              'Validates config.toml and policy.toml and exits nonzero when configuration errors or issues are found',
            ],
            [
              '--json',
              'Only use where the command implements JSON; it does not convert every command into a stable machine protocol',
            ],
            [
              '--yes',
              'Only accepted by specific mutation commands; it never bypasses security findings, unknown coverage, required AUR source review, or attended security gates',
            ],
            [
              'omg run <task> -- <args...>',
              'Requires a task name, forwards trailing arguments, and executes project-defined code',
            ],
          ],
        },
        {
          kind: 'commands',
          title: 'CI gates, offline Sigstore verification, and pinned containers',
          commands: [
            'omg config validate',
            'omg env check',
            'omg audit scan --fail-on-findings',
            'omg audit slsa artifacts/omg-v0.2.1-x86_64-linux-arch.tar.gz --bundle omg-release.sigstore.json --certificate-identity "$EXPECTED_SIGNER_IDENTITY" --certificate-oidc-issuer "https://token.actions.githubusercontent.com"',
            `omg container init --base debian:bookworm-slim --installer-digest "${SITE_ORIGIN}/install.sh=<SHA256>"`,
          ],
        },
        {
          kind: 'table',
          title: 'Nested parser options',
          columns: ['Command family', 'Exact nested arguments and options'],
          rows: [
            [
              'hooks and workspace',
              'hooks install --force; hooks run <hook>; workspace add <path> --name; workspace run <command> [-- <args...>] --parallel --filter --yes; workspace diff [branch] defaults to main',
            ],
            [
              'config, privacy, and env',
              'config reset --yes; privacy export --output; env export --source-target <platform>; env plan --target <platform>; env share --description --public; env sync <url-or-id>',
            ],
            [
              'audit',
              'check <ecosystem> <name> <version>; scan --fail-on-findings; sbom --output --inventory-only; secrets --path; log --limit --severity --export; slsa <package> --certificate-identity <identity> --certificate-oidc-issuer <issuer> [--bundle <path>]; licenses --format --export --filter --check-policy; fix --dry-run --yes --min-severity; export --framework --period --output',
            ],
            [
              'snapshots, CI, and migration',
              'snapshot create --message; restore <id> --dry-run --yes; ci init <provider> --advanced; migrate export --output; migrate import <manifest> --dry-run',
            ],
            [
              'team',
              'team init <team-id> --name; golden-path create <name> --node --python --packages; compliance --export --enforce; activity --days',
            ],
            [
              'containers',
              'run <image> [-- <command...>] --name --detach --interactive --env --volume --workdir; shell --image --workdir --env --volume; build --dockerfile --tag --no-cache --build-arg --target; init --base --installer-digest <URL=SHA256>',
            ],
            [
              'account and enterprise',
              'account link --token-stdin; enterprise reports --report-type; policy show --scope; audit-export --framework --period --output; license-scan --export',
            ],
            [
              'hidden shell helpers',
              'hook-env --shell is called by generated hooks; complete --shell --current --last [--full] powers dynamic completion',
            ],
          ],
        },
      ],
    },
    {
      id: 'snapshots-and-rollback',
      heading: 'Snapshots, history, and rollback',
      level: 'expert',
      blocks: [
        {
          kind: 'table',
          title: 'Snapshot, history, and rollback commands',
          columns: ['Command', 'Purpose and options'],
          rows: [
            [
              'omg snapshot create / list',
              'Create a state snapshot with optional --message or list snapshots',
            ],
            ['omg snapshot restore <id>', 'Preview or restore a snapshot with --dry-run and --yes'],
            ['omg snapshot delete <id>', 'Delete one snapshot'],
            [
              'omg history',
              'Show transactions; --limit, --search, --type, --from, and --to filter entries',
            ],
            [
              'omg rollback [id]',
              'Restore a previous package state; omit the id for the newest transaction and use --yes in non-interactive shells',
            ],
          ],
        },
        {
          kind: 'commands',
          title: 'Snapshot and recovery workflow',
          commands: [
            'omg snapshot create --message "Before system upgrade"',
            'omg snapshot list',
            'omg snapshot restore <id> --dry-run',
            'omg history --limit 20',
            'omg rollback --yes',
          ],
        },
      ],
    },
    {
      id: 'team-and-containers',
      heading: 'Team, container, and account commands',
      level: 'expert',
      blocks: [
        {
          kind: 'table',
          title: 'Team workflows',
          columns: ['Command', 'Purpose and options'],
          rows: [
            ['omg team init <team-id>', 'Create a team workspace; --name sets its display name'],
            ['omg team join <url>', 'Join a team from a GitHub Gist URL or ID'],
            ['omg team status / members', 'Show sync state or members'],
            ['omg team push / pull', 'Publish local state or fetch team state'],
            ['omg team dashboard', 'Open the interactive team TUI'],
            ['omg team roles list', 'List available roles'],
            [
              'omg team golden-path create <name>',
              'Create a template with --node, --python, and --packages',
            ],
            ['omg team golden-path list / delete <name>', 'Inspect or delete templates'],
            [
              'omg team compliance',
              'Report that local compliance scoring is unavailable; --enforce warns without enforcing, and --export fails because no evaluated report exists',
            ],
            ['omg team activity', 'Show activity; --days sets the lookback window'],
          ],
        },
        {
          kind: 'table',
          title: 'Containers and dashboard account',
          columns: ['Command', 'Purpose and options'],
          rows: [
            ['omg container status', 'Check Docker or Podman'],
            [
              'omg container run <image>',
              'Run a command; --name, --detach, --interactive, --env, --volume, and --workdir',
            ],
            [
              'omg container shell',
              'Open a project-mounted shell; --image, --workdir, --env, and --volume',
            ],
            [
              'omg container build',
              'Build an image from the current directory; --dockerfile, --tag, --no-cache, --build-arg, and --target. The default file is Dockerfile; an explicit -f path must be relative',
            ],
            [
              'omg container list / images / pull <image>',
              'Inspect containers, images, or download an image',
            ],
            [
              'omg container stop <container> / exec <container>',
              'Stop or execute in a running container',
            ],
            [
              'omg container init',
              'Generate Dockerfile.omg; --base selects the image and --installer-digest <URL=SHA256> pins digests. Build with omg container build -f Dockerfile.omg -t myapp. Existing Dockerfile.omg is not overwritten; remote installers are checksum-pinned',
            ],
            [
              'omg account link / status / unlink',
              'Optional dashboard link; --token-stdin avoids putting the token in shell history',
            ],
          ],
        },
      ],
    },
    {
      id: 'ci-and-enterprise',
      heading: 'CI, daemon, metrics, and enterprise',
      level: 'expert',
      blocks: [
        {
          kind: 'table',
          title: 'CI and lifecycle commands',
          columns: ['Command', 'Purpose and options'],
          rows: [
            [
              'omg ci init <provider>',
              'Generate GitHub, GitLab, or CircleCI configuration; --advanced adds matrices and audit steps',
            ],
            ['omg ci validate / cache', 'Check CI expectations or print recommended cache paths'],
            ['omg daemon [--foreground]', 'Start omgd on Unix; --foreground keeps it attached'],
            ['omg daemon-status', 'Show daemon health and socket details (Unix)'],
            ['omg metrics', 'Print Prometheus-style system metrics (Unix)'],
            ['omg stats', 'Show usage statistics'],
            [
              'omg self-update (up)',
              'Update the paired omg and omgd binaries; --force or --version selects the update',
            ],
            ['omg generate-man', 'Generate man pages; -o/--output changes the destination'],
          ],
        },
        {
          kind: 'table',
          title: 'Fleet and enterprise commands',
          columns: ['Command', 'Purpose and options'],
          rows: [
            ['omg fleet status', 'Show fleet status across machines'],
            [
              'omg enterprise reports',
              'Create monthly, quarterly, or custom executive reports with --report-type',
            ],
            ['omg enterprise policy show', 'Show policies, optionally scoped with --scope'],
            [
              'omg enterprise audit-export',
              'Export generic evidence with --framework, --period, and --output',
            ],
            [
              'omg enterprise license-scan',
              'Scan license compliance; --export accepts json or csv',
            ],
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'Unix-only commands are not available in a native Windows process. The account command is compiled when the license feature is enabled. Compliance labels do not turn a plaintext inventory into certified framework evidence.',
        },
      ],
    },
  ],
};
