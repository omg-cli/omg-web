/**
 * Curated installation handbook. Reviewed against the omg-cli/omg implementation
 * and docs/installation.md at the commit recorded in the topic registry.
 */
import { SITE_ORIGIN } from '../../../../../shared/public-site';
import type { DocsTopic } from '../topic';
import { docsTopicMeta } from '../topics';

export const installationTopic: DocsTopic = {
  ...docsTopicMeta('installation'),
  tracks: {
    beginner: {
      summary:
        'Install OMG in one command, verify that it works with omg --version and omg doctor, and turn on your shell hook.',
      focus: [
        'Run the universal installer into ~/.local/bin',
        'Verify the binary with omg --version and omg doctor',
        'Enable Bash, Zsh, or Fish shell integration and fix PATH if needed',
      ],
    },
    intermediate: {
      summary:
        'Choose the right platform archive, match Debian or Ubuntu APT 6 vs APT 7 ABIs, keep OMG updated, and uninstall cleanly.',
      focus: [
        'Platform packages and WSL2 Linux guest requirements',
        'APT 6 (Debian 12 and Ubuntu 24.04) vs APT 7 (Debian 13 and Ubuntu 26.04) ABI matching',
        'Atomic updates with omg self-update and clean script uninstall',
      ],
    },
    expert: {
      summary:
        'Verify offline Sigstore provenance bundles, build backend-specific binaries from source, and automate non-interactive CI installs.',
      focus: [
        'Pinned OMG_VERSION, OMG_SKIP_SHELL=1, and OMG_NO_TELEMETRY=1 automation flags',
        'Offline Sigstore bundle checks with omg-release.sigstore.json and omg audit slsa --bundle',
        'Backend-specific cargo build --locked source builds and omgd daemon pairing',
      ],
    },
  },
  sections: [
    {
      id: 'installer',
      heading: 'First install with the universal installer',
      level: 'beginner',
      blocks: [
        {
          kind: 'diagram',
          diagram: {
            title: 'What the installer checks',
            caption:
              'Two independent gates run before anything is copied into your home folder. A failed gate stops the install.',
            nodes: [
              {
                id: 'download',
                label: 'Download the script',
                detail: 'curl | bash',
                tone: 'signal',
              },
              { id: 'check-archive', label: 'Check the archive', detail: 'published sha256' },
              { id: 'provenance', label: 'Verify build proof', detail: 'gh attestation verify' },
              { id: 'install', label: 'Install the binaries', detail: 'into ~/.local/bin' },
              { id: 'path', label: 'Add the folder to PATH' },
              {
                id: 'stop',
                label: 'Stop and report',
                detail: 'do not disable the check',
                tone: 'danger',
              },
            ],
            edges: [
              { from: 'download', to: 'check-archive' },
              { from: 'check-archive', to: 'provenance' },
              { from: 'provenance', to: 'install' },
              { from: 'install', to: 'path' },
              { from: 'check-archive', to: 'stop', label: 'mismatch', dashed: true },
              { from: 'provenance', to: 'stop', label: 'failed', dashed: true },
            ],
          },
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'The universal installer detects your operating system and native package manager, downloads the matching release binaries, and copies omg and omgd into ~/.local/bin. Before moving anything into place, it checks the archive SHA-256 checksum and uses the GitHub CLI (gh) to verify the release attestation.',
          ],
        },
        {
          kind: 'commands',
          title: 'Linux and macOS, including WSL2',
          commands: [`curl -fsSL ${SITE_ORIGIN}/install.sh | bash`],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'Native Windows is not supported. Run the installer inside a supported WSL2 Linux guest so OMG uses its native package backend. The v0.2.1 release publishes APT 6 archives for Debian 12 and Ubuntu 24.04, an APT 7 debian-trixie archive for Debian 13 and Ubuntu 26.04, and Sigstore provenance bundles (omg-release.sigstore.json) across Linux and macOS archives.',
        },
      ],
    },
    {
      id: 'setup',
      heading: 'Shell integration and quick verification',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'After the installer finishes, open a new terminal or reload your shell profile so ~/.local/bin is on PATH. Then verify the installed version, run the built-in health check, and enable the shell hook so project runtimes switch automatically when you change directories.',
          ],
        },
        {
          kind: 'steps',
          steps: [
            {
              text: 'Enable the shell hook so runtime versions switch when you change directories.',
              command: 'echo \'eval "$(omg hook bash)"\' >> ~/.bashrc',
            },
            {
              text: 'For Zsh, add eval "$(omg hook zsh)" to ~/.zshrc. For Fish, add omg hook fish | source to ~/.config/fish/config.fish.',
            },
            {
              text: 'Verify the installation and run the health check.',
              command: 'omg --version && omg doctor',
            },
            {
              text: 'Optionally install tab completions for your shell.',
              command: 'omg completions zsh',
            },
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'omg doctor checks connectivity, required tools, package-backend health, the daemon, PATH, and the shell hook. Add --network to test mirrors. Add --eol to find end-of-life runtimes.',
        },
      ],
    },
    {
      id: 'path-problems',
      heading: 'If the command is not found',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'The installer places the binary in ~/.local/bin. If your shell reports command not found, add ~/.local/bin to PATH and restart your terminal. If the binary exists in ~/.local/bin but will not execute, restore its execute permission.',
          ],
        },
        {
          kind: 'commands',
          title: 'Fix PATH and permissions',
          commands: [
            'echo \'export PATH="$HOME/.local/bin:$PATH"\' >> ~/.bashrc',
            'chmod +x ~/.local/bin/omg',
          ],
        },
      ],
    },
    {
      id: 'platforms',
      heading: 'Platform packages and APT ABI selection',
      level: 'intermediate',
      blocks: [
        {
          kind: 'table',
          title: 'Supported platforms and install methods',
          columns: ['Platform', 'Install method'],
          rows: [
            ['Arch Linux', 'Universal installer or a matching GitHub release archive'],
            [
              'Debian 12/13 and Ubuntu 24.04/26.04',
              'Universal installer, or download a release tarball and copy the binary to /usr/local/bin',
            ],
            ['Fedora', 'Universal installer or a matching Fedora release archive'],
            ['macOS', 'Universal installer. Homebrew packaging is not available yet'],
            [
              'Windows',
              'WSL2 on a supported Arch, Debian, Ubuntu, or Fedora guest, using the installer inside the distribution',
            ],
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Release binaries support x86_64 Linux and Apple Silicon macOS. Linux archives are backend-specific for Arch, Debian/Ubuntu, and Fedora. Intel macOS, Linux ARM64, 32-bit x86, ARMv7 release installs, and native Windows are unsupported. The installer maps RHEL/CentOS-family identification to the Fedora artifact as a best-effort fallback, but Fedora evidence does not establish RHEL compatibility. The supported installation channels are the universal installer and GitHub release downloads.',
            'Debian 12 and Ubuntu 24.04 use the APT 6 archives. Debian 13 and Ubuntu 26.04 use the APT 7 `debian-trixie` release pair. The installer checks the native APT library ABI; do not substitute an archive built for a different ABI. Published assets establish availability, not execution verification on every host configuration.',
          ],
        },
        {
          kind: 'table',
          title: 'Backend and feature matrix',
          columns: ['Backend', 'What it means'],
          rows: [
            ['Arch (arch)', 'libalpm plus AUR workflows; the default source-build feature set'],
            [
              'Debian/Ubuntu (debian)',
              'Native APT operations; source builds need libapt-pkg-dev and native build headers',
            ],
            [
              'Fedora (fedora)',
              'DNF/RPM operations with snapshot, history, status, SBOM, and live install-time advisory admission; source builds use the pure-Rust RPM database path',
            ],
            [
              'Apple Silicon macOS (macos)',
              'Homebrew package operations; published macOS binaries are ARM64',
            ],
            [
              'Debian index/test (debian-pure)',
              'Pure-Rust index fixtures only; refuses live package mutations',
            ],
            [
              'Windows',
              'No native backend or binary; install inside WSL2 and use the guest distribution backend',
            ],
          ],
        },
      ],
    },
    {
      id: 'updating',
      heading: 'Updating and clean uninstall',
      level: 'intermediate',
      blocks: [
        {
          kind: 'commands',
          title: 'Update OMG itself',
          commands: ['omg self-update'],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'omg self-update verifies and stages the matching omg and omgd binaries before replacing either one. Each replacement is atomic, and a failure restores the prior files. Restart a running daemon afterward so it loads the new code. You can also obtain a release through the universal installer or GitHub releases.',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'Interactive successful commands can show a cached update notice; the check never installs anything. CI, root, quiet, and JSON runs stay silent. Set OMG_NO_UPDATE_CHECK=1 to disable checks and notices. The notice cache is update-notice.json under the cache directory, which OMG_CACHE_DIR can override for ordinary users.',
        },
        {
          kind: 'commands',
          title: 'Remove a script installation',
          commands: [`curl -fsSL ${SITE_ORIGIN}/install.sh | bash -s -- --uninstall`],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'The installer backs up shell files it changes as <file>.omg-backup and leaves configuration and caches in place. On Linux and WSL, removing ~/.local/share/omg or ~/.config/omg deletes installed runtimes, tools, history, policy, and settings. On macOS, data and configuration default to ~/Library/Application Support/omg. Back up state before deleting it.',
        },
      ],
    },
    {
      id: 'options',
      heading: 'Automation flags for CI and provisioning',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'The installer reads environment variables for unattended installs. Put them on the bash side of the pipe, not in front of curl, so they reach the installer process.',
          ],
        },
        {
          kind: 'table',
          title: 'Installer environment variables',
          columns: ['Variable', 'Effect'],
          rows: [
            ['OMG_VERSION=v0.2.1', 'Pin and install a specific release tag'],
            ['OMG_SKIP_SHELL=1', 'Skip shell profile edits and hook setup'],
            ['OMG_NO_TELEMETRY=1', 'Skip the telemetry consent prompt and keep telemetry disabled'],
            ['INSTALL_DIR=~/.omg/bin', 'Install omg and omgd into a custom directory'],
          ],
        },
        {
          kind: 'commands',
          title: 'Non-interactive pinned install for CI or provisioning',
          commands: [
            `curl -fsSL ${SITE_ORIGIN}/install.sh | OMG_VERSION=v0.2.1 OMG_NO_TELEMETRY=1 OMG_SKIP_SHELL=1 bash`,
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'For CI pipelines, install a pinned OMG release in a setup step, add ~/.local/bin to PATH, then install the runtime requested by the committed project pin with omg use node before running omg run build. Shell startup files are not normally loaded by CI steps; expose the installed runtime directory on PATH and verify node --version in the step that runs the build.',
          ],
        },
      ],
    },
    {
      id: 'provenance',
      heading: 'Offline Sigstore provenance verification',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Release v0.2.1 publishes Sigstore provenance bundles (omg-release.sigstore.json) alongside Linux and macOS release archives. In air-gapped or strictly audited environments, you can verify a downloaded release tarball offline by passing the bundle to omg audit slsa along with the expected signer identity and OIDC issuer.',
          ],
        },
        {
          kind: 'commands',
          title: 'Verify a downloaded archive offline with its Sigstore bundle',
          commands: [
            'omg audit slsa artifacts/omg-v0.2.1-x86_64-linux-arch.tar.gz --bundle omg-release.sigstore.json --certificate-identity "$EXPECTED_SIGNER_IDENTITY" --certificate-oidc-issuer "https://token.actions.githubusercontent.com"',
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'Both --certificate-identity and --certificate-oidc-issuer are required. Offline bundle verification checks the artifact digest, Fulcio certificate chain, and Rekor signed entry timestamp against the identity you supply; it does not certify a SLSA build level.',
        },
      ],
    },
    {
      id: 'source-builds',
      heading: 'Reproducible builds from source',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Source builds use the Rust toolchain pinned by the repository and --locked to enforce the committed Cargo.lock. Select exactly one package backend with --no-default-features; feature names are additive. A source build is not the same trust path as a signed release archive and should come from a reviewed checkout.',
          ],
        },
        {
          kind: 'commands',
          title: 'Backend-specific release builds',
          commands: [
            'cargo build --release --locked --no-default-features --features arch,pgp,license',
            'cargo build --release --locked --no-default-features --features debian,pgp,license',
            'cargo build --release --locked --no-default-features --features fedora,pgp,license',
            'cargo build --release --locked --no-default-features --features macos,pgp,license',
            'cargo build --release --locked --no-default-features --features debian-pure,pgp,license',
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'The optional license feature gates only omg account. It is not a local paywall. The debian-pure feature is for indexing and test fixtures and refuses live Debian or Ubuntu mutations. Native Windows has no Cargo backend feature.',
        },
      ],
    },
    {
      id: 'daemon',
      heading: 'Daemon and release pairing',
      level: 'expert',
      blocks: [
        {
          kind: 'commands',
          title: 'Check and start the daemon',
          commands: ['omg daemon-status', 'omg daemon --foreground', 'omg daemon'],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Release archives pair omg with omgd on supported Linux and macOS targets. Restart a running daemon after omg self-update so it loads the new binary. In v0.2.1, vulnerability audits can use the direct package backend when no daemon is available, and install-time advisory and behavioral admission runs across Arch, Debian/Ubuntu, Fedora, Homebrew, managed runtimes, and tools. Metrics still need daemon support.',
          ],
        },
      ],
    },
  ],
};
