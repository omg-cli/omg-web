/**
 * Curated workflows handbook. Reviewed against the omg-cli/omg implementation and
 * docs/workflows.md at the commit recorded in the topic registry.
 */
import type { DocsTopic } from '../topic';
import { docsTopicMeta } from '../topics';

export const workflowsTopic: DocsTopic = {
  ...docsTopicMeta('workflows'),
  tracks: {
    beginner: {
      summary:
        'Build a calm daily rhythm: check system status, preview installs, let the shell hook switch runtimes automatically, and monitor everything in the TUI dashboard.',
      focus: [
        'Safe daily package installs and updates with dry-run previews',
        'Automatic runtime switching when moving between project folders',
        'Interactive monitoring with omg dash and shell prompt count helpers',
      ],
    },
    intermediate: {
      summary:
        'Keep projects and teams aligned with omg.lock, drift checks, pinned multi-ecosystem developer tools, and repeatable maintenance routines.',
      focus: [
        'Team onboarding with omg.lock and omg env check on Arch, Debian, and Ubuntu',
        'Pinned developer tools across npm, Cargo, pip, Go, and RubyGems',
        'Weekly system maintenance and periodic security reviews',
      ],
    },
    expert: {
      summary:
        'Enforce deterministic CI and container gates, pin remote container installers by SHA-256 digest, and recover cleanly with snapshots and cross-machine manifests.',
      focus: [
        'CI pipelines with strict exit-status drift, audit, and policy gates',
        'Checksum-pinned container recipes via omg container init --installer-digest',
        'Snapshot, rollback, and multi-machine portability across Arch and Fedora',
      ],
    },
  },
  sections: [
    {
      id: 'daily',
      heading: 'Your everyday OMG routine',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Most days with OMG follow the same predictable loop: check your machine state, preview changes before applying them, update when ready, and let the shell hook activate the right language runtimes as you move between projects. Nothing runs behind your back, and every install still goes through live security checks.',
          ],
        },
        {
          kind: 'steps',
          steps: [
            { text: 'Start the day with a quick system summary.', command: 'omg status' },
            {
              text: 'Preview a new tool before installing it so you can inspect the package source and dependencies.',
              command: 'omg install ripgrep --dry-run',
            },
            {
              text: 'Install the tool once the preview looks right.',
              command: 'omg install ripgrep',
            },
            { text: 'Apply available updates when you are ready.', command: 'omg update' },
            {
              text: 'Change into a project directory. The shell hook reads project version files and activates matching installed runtimes automatically; it does not download missing versions for you.',
            },
            {
              text: 'Run project tasks without remembering which ecosystem runner the repository uses.',
              command: 'omg run dev',
            },
            {
              text: 'Open the interactive TUI dashboard whenever you want a visual view of packages, updates, and runtimes.',
              command: 'omg dash',
            },
          ],
        },
        {
          kind: 'diagram',
          diagram: {
            title: 'Inspect, preview, approve, verify',
            caption:
              'Every mutation follows the same order. The dashed line is the step most people skip: going back to inspect when the preview surprises them.',
            nodes: [
              { id: 'inspect', label: 'Inspect the package', detail: 'search, info, why' },
              { id: 'preview', label: 'Preview the change', detail: 'dry run first' },
              { id: 'review', label: 'Review source and policy', detail: 'AUR and rules' },
              {
                id: 'approve',
                label: 'Approve the mutation',
                detail: 'the real command',
                tone: 'signal',
              },
              { id: 'verify', label: 'Check the result', detail: 'native state and history' },
            ],
            edges: [
              { from: 'inspect', to: 'preview' },
              { from: 'preview', to: 'review' },
              { from: 'review', to: 'approve' },
              { from: 'approve', to: 'verify' },
              { from: 'review', to: 'inspect', label: 'adjust', dashed: true },
            ],
          },
        },
      ],
    },
    {
      id: 'prompt',
      heading: 'Interactive dashboard and shell prompt helpers',
      level: 'beginner',
      blocks: [
        {
          kind: 'commands',
          title: 'Launch the TUI or read quick counts',
          commands: ['omg dash', 'omg d', 'omg ec', 'omg uc'],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Run omg dash (or omg d) to open the full-screen interactive TUI dashboard for package search, updates, runtime switching, and daemon monitoring. It is the fastest way to browse what is installed without memorizing flags.',
            'The Bash and Zsh shell hooks also provide lightweight count functions for prompts: omg-ec shows explicit packages, omg-tc shows all packages, omg-oc shows orphans, and omg-uc shows available updates. They read the daemon status snapshot when it is fresh; run omg status or the native package manager when you need live counts. The v0.2.1 CLI also provides omg ec, omg tc, omg oc, and omg uc directly.',
          ],
        },
      ],
    },
    {
      id: 'team',
      heading: 'Team onboarding and lockfiles',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'On Arch, Debian, and Ubuntu, omg env capture writes explicit package names and probed OMG runtime and registry-tool versions to omg.lock. Commit that file alongside your project version files so teammates can run omg env check and spot missing runtimes or drifted versions before debugging a broken build. It does not record system package versions or all application dependencies. Fedora and macOS do not support this capture path.',
          ],
        },
        {
          kind: 'steps',
          steps: [
            {
              text: 'Pin project runtimes in native version files and capture the baseline environment.',
              command: 'omg env capture',
            },
            {
              text: 'Commit the lockfile and version files to the repository.',
              command: 'git add omg.lock .nvmrc .python-version',
            },
            {
              text: 'A new teammate installs OMG and the shell hook, clones the repository, and checks for drift without modifying the machine.',
              command: 'omg env check',
            },
            {
              text: 'Install any missing runtimes or packages reported by the drift check, then start the project.',
              command: 'omg run dev',
            },
          ],
        },
        {
          kind: 'commands',
          title: 'Keeping a team workspace in sync',
          commands: [
            'omg team init mycompany/frontend',
            'omg team pull',
            'omg env capture',
            'omg team push',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'Environment capture and drift checks require an Arch, Debian, or Ubuntu backend. omg env share publishes the lockfile as a GitHub Gist and needs GITHUB_TOKEN. Teammates fetch and check it with omg env sync followed by the Gist URL; sync compares state and does not install missing software.',
        },
      ],
    },
    {
      id: 'pinned-tools',
      heading: 'Pinned developer tools across ecosystems',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Use omg tool to install command-line developer tools through OMG managed storage instead of polluting global language directories. Registry entries map familiar names to system packages, npm, Cargo, pip, Go, or RubyGems, and you can also install pinned RubyGems tools directly with gem:<name>@<version>.',
          ],
        },
        {
          kind: 'commands',
          title: 'Inspect, install, and maintain managed tools',
          commands: [
            'omg tool search prettier',
            'omg tool install prettier',
            'omg tool install gem:rubocop@1.73.0',
            'omg tool list',
            'omg tool update all',
          ],
        },
        {
          kind: 'table',
          title: 'Default protections by tool ecosystem',
          columns: ['Ecosystem', 'Managed install behavior'],
          rows: [
            [
              'npm',
              'Uses the public npm registry with scripts disabled first, then verifies npm audit signatures before activation',
            ],
            ['Cargo', 'Uses isolated Cargo settings and enforces cargo install --locked'],
            ['pip', 'Installs wheels only inside a dedicated virtual environment from public PyPI'],
            [
              'Go',
              'Uses the public proxy and checksum database with CGO disabled and local toolchain only',
            ],
            [
              'RubyGems',
              'Supports pinned gem:<name>@<version> installs screened through live version admission before execution',
            ],
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'Managed language-tool installs run in a staged home with a reduced environment so ambient registry, SSH, Git, and cloud credentials are not inherited. Use omg tool remove <name> to delete a managed payload and clean its bin link.',
        },
      ],
    },
    {
      id: 'maintenance',
      heading: 'Regular system maintenance',
      level: 'intermediate',
      blocks: [
        {
          kind: 'commands',
          title: 'Weekly maintenance',
          commands: ['omg update', 'omg clean --orphans', 'omg clean --cache', 'omg doctor --eol'],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Run omg doctor after system upgrades or shell edits to verify backend health, daemon connectivity, PATH ordering, and shell hooks. Add --eol to flag installed runtimes that have reached end-of-life and --network to test mirror reachability.',
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'Remove an installed runtime with omg use <runtime> <version> --uninstall. Switch away from an active version first, pass the explicit version number, and confirm the result with omg list <runtime>.',
        },
      ],
    },
    {
      id: 'security-routine',
      heading: 'A practical security routine',
      level: 'intermediate',
      blocks: [
        {
          kind: 'commands',
          title: 'Periodic security review',
          commands: [
            'omg audit',
            'omg audit secrets -p .',
            'omg audit sbom -o sbom.json',
            'omg audit verify',
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'In v0.2.1, SBOM generation supports Arch, Debian, Ubuntu, and Fedora when inventory and advisory data are available, and vulnerability scans can run without a daemon. Ordinary scans report findings; use omg audit scan --fail-on-findings when CI must fail on vulnerabilities. Inventory-only SBOMs explicitly omit advisory matching and are not clean scan results. The secret scan covers your project directory. audit verify checks the retained log for local consistency; filesystem access can still delete, truncate, or rewrite it. Review the results before changing packages.',
          ],
        },
      ],
    },
    {
      id: 'ci',
      heading: 'CI pipelines and automated drift and audit gates',
      level: 'expert',
      blocks: [
        {
          kind: 'steps',
          steps: [
            { text: 'Install a pinned OMG release in a setup step and add ~/.local/bin to PATH.' },
            {
              text: 'Fail fast when the runner does not match the committed lockfile.',
              command: 'omg env check',
            },
            {
              text: 'Enforce vulnerability and configuration gates before building release artifacts.',
              command: 'omg audit scan --fail-on-findings && omg config validate',
            },
            { text: 'Run project verification through the task runner.', command: 'omg run test' },
            {
              text: 'Print the recommended Linux cache paths and lockfile-based key, then wire them into your CI provider cache step.',
              command: 'omg ci cache',
            },
          ],
        },
        {
          kind: 'commands',
          title: 'Generate and validate CI workflows',
          commands: ['omg ci init github --advanced', 'omg ci init gitlab', 'omg ci validate'],
        },
        {
          kind: 'table',
          title: 'Automation gates with strict exit codes',
          columns: ['Command', 'Failure contract in CI'],
          rows: [
            ['omg env check', 'Read-only comparison; exits nonzero on missing omg.lock or drift'],
            [
              'omg audit scan --fail-on-findings',
              'Exits nonzero on vulnerability findings or scanner collection errors',
            ],
            [
              'omg audit licenses --check-policy',
              'Arch only; evaluates the complete installed inventory and exits nonzero on violations',
            ],
            [
              'omg config validate',
              'Validates config.toml and policy.toml and exits nonzero on schema or value errors',
            ],
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'Use --yes only on mutation commands that accept it. Required AUR source reviews, security findings, and unknown admission coverage still require interactive confirmation and will fail cleanly rather than bypass protection in CI.',
        },
      ],
    },
    {
      id: 'containers',
      heading: 'Checksum-pinned container builds',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'OMG wraps Docker and Podman (preferring Podman when both are installed) and generates reviewed container recipes with omg container init. Whenever a generated Dockerfile.omg pulls a remote installer, OMG resolves and embeds a SHA-256 digest verification step and creates protective .dockerignore rules. Generation refuses to overwrite an existing Dockerfile.omg so hand-reviewed edits are never clobbered.',
          ],
        },
        {
          kind: 'commands',
          title: 'Generate a pinned recipe and build the image',
          commands: [
            'omg container init --base debian:bookworm-slim --installer-digest "URL=SHA256"',
            'omg container build -f Dockerfile.omg -t myapp:ci --no-cache',
            'omg container status',
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Pass repeatable --installer-digest <URL=SHA256> flags to pin expected remote installer digests explicitly instead of relying on live fetch-time resolution. In custom Dockerfiles, install a chosen OMG release in a RUN step, copy omg.lock and version files, install the required runtimes, and run omg env check as a build assertion. Remember that omg env check only compares state; it does not install missing software.',
          ],
        },
      ],
    },
    {
      id: 'recovery-and-reproducibility',
      heading: 'Snapshots, rollback, and multi-machine reproducibility',
      level: 'expert',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              text: 'Create a named restoration point before major system or toolchain upgrades on supported backends such as Arch and Fedora.',
              command: 'omg snapshot create -m "Before upgrade"',
            },
            {
              text: 'Inspect recent package transactions if a regression appears.',
              command: 'omg history --limit 20',
            },
            {
              text: 'Preview a snapshot restore before applying it, or roll back the latest transaction.',
              command: 'omg snapshot restore <id> --dry-run',
            },
            {
              text: 'Roll back the last transaction when an upgrade misbehaves.',
              command: 'omg rollback',
            },
          ],
        },
        {
          kind: 'commands',
          title: 'Cross-machine planning and migration manifests',
          commands: [
            'omg env export --source-target arch > .omg.toml',
            'omg env plan --target debian',
            'omg diff other-machine.lock',
            'omg migrate export -o omg-manifest.json',
            'omg migrate import omg-manifest.json --dry-run',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'Snapshots and rollbacks depend on the active backend (including Arch and Fedora), cached archives, or reachable source history. Keep the native package manager available for host recovery, and treat omg env export and omg env plan as portable manifests and dry-run plans rather than full disk images.',
        },
      ],
    },
  ],
};
