/**
 * Curated troubleshooting handbook. Reviewed against the omg-cli/omg implementation
 * and docs/troubleshooting.md at the commit recorded in the topic registry.
 */
import type { DocsTopic } from '../topic';
import { docsTopicMeta } from '../topics';

export const troubleshootingTopic: DocsTopic = {
  ...docsTopicMeta('troubleshooting'),
  tracks: {
    beginner: {
      summary:
        'Start with three plain-English checks to pinpoint what failed before changing files or reinstalling.',
      focus: [
        'Run omg doctor, omg status, and omg --version to see which layer failed',
        'Verify PATH and shell hook wiring when omg or a runtime version is not found',
        'Test network mirrors and package-backend health without modifying system state',
      ],
    },
    intermediate: {
      summary:
        'Fix daemon socket issues, shell hook activation, policy blocks, stale caches, runtime switching, and rollback gaps.',
      focus: [
        'Inspect and restart omgd and resolve XDG_RUNTIME_DIR socket ownership errors',
        'Repair shell hooks, Zsh completions, and runtime PATH precedence',
        'Reset derived caches, read policy rejections, and recover package rollbacks',
      ],
    },
    expert: {
      summary:
        'Run structured JSON diagnostics and resolve ABI mismatches, update lock contention, offline Sigstore failures, and history forensics.',
      focus: [
        'Parse omg doctor --json output for automated triage and CI failure capture',
        'Resolve Debian and Ubuntu APT 6 vs APT 7 library ABI mismatches and flock update contention',
        'Diagnose offline Sigstore bundle failures and inspect Arch and Fedora snapshots and history',
      ],
    },
  },
  sections: [
    {
      id: 'first-three-commands',
      heading: 'First 3 commands when something is not working',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'When a command fails, run three read-only checks before editing config files or reinstalling. They tell you whether the problem is your shell PATH, your network or mirrors, or your OS package manager.',
          ],
        },
        {
          kind: 'steps',
          steps: [
            {
              text: 'Run the built-in health check. It inspects required tools, your package backend, the background daemon, PATH, and the shell hook in one pass.',
              command: 'omg doctor',
            },
            {
              text: 'Check that your shell finds omg and the expected runtime directory first on PATH. If a runtime version will not switch, an older version manager is usually listed ahead of OMG.',
              command: 'command -v omg && omg which node',
            },
            {
              text: 'Check mirror reachability and backend state without changing installed packages.',
              command: 'omg doctor --network && omg status',
            },
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'Keep the exact error message and the output of omg doctor before making changes. Most issues point to one specific layer: missing PATH entry, inactive shell hook, unreachable mirror, or a package-manager lock.',
        },
      ],
    },
    {
      id: 'diagnostics',
      heading: 'Read the built-in diagnostics',
      level: 'beginner',
      blocks: [
        {
          kind: 'commands',
          title: 'Baseline diagnostic commands',
          commands: ['omg doctor', 'omg status', 'omg --version'],
        },
        {
          kind: 'diagram',
          diagram: {
            title: 'Which result points where',
            caption:
              'Read the exit status first, then follow the line that matches it. Change nothing until you know which one you are looking at.',
            nodes: [
              { id: 'failed', label: 'One command failed', detail: 'start here', tone: 'signal' },
              { id: 'doctor', label: 'omg doctor', detail: 'reads exit status' },
              { id: 'not-found', label: 'command not found', detail: 'PATH problem' },
              { id: 'daemon', label: 'daemon-status', detail: 'background helper' },
              { id: 'policy', label: 'audit policy', detail: 'rule rejection' },
              {
                id: 'evidence',
                label: 'Keep the evidence',
                detail: 'before you change anything',
              },
            ],
            edges: [
              { from: 'failed', to: 'doctor' },
              { from: 'doctor', to: 'not-found', label: 'PATH' },
              { from: 'doctor', to: 'daemon', label: 'socket' },
              { from: 'doctor', to: 'policy', label: 'rejected' },
              { from: 'not-found', to: 'evidence' },
              { from: 'daemon', to: 'evidence' },
              { from: 'policy', to: 'evidence' },
            ],
          },
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'omg doctor checks connectivity, required tools, package-backend health, the daemon, PATH, and the shell hook. Add --network to test mirrors. Add --eol to flag end-of-life runtime versions. Most recovery steps below start from these results.',
          ],
        },
      ],
    },
    {
      id: 'daemon',
      heading: 'Daemon problems',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Current Linux and macOS release archives include a matching omgd. Archives from v0.1.222 and earlier omit it on non-Arch targets. When no daemon is running, supported package queries use the direct backend path. Use omg daemon-status to inspect the daemon.',
          ],
        },
        {
          kind: 'steps',
          steps: [
            { text: 'Check whether the daemon responds.', command: 'omg daemon-status' },
            { text: 'Start it if needed.', command: 'omg daemon' },
            {
              text: 'Run omgd in the foreground to see startup errors. It removes stale sockets only after ownership checks.',
              command: 'omgd',
            },
            {
              text: 'If you use a systemd user service, inspect its recent log.',
              command: 'journalctl --user -u omgd -n 50',
            },
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'Permission denied on the socket usually means XDG_RUNTIME_DIR or its socket has the wrong owner. Do not delete a socket owned by another user. Fix the directory ownership, then start the daemon as your own user.',
        },
      ],
    },
    {
      id: 'shell',
      heading: 'Shell hook and completions',
      level: 'intermediate',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              text: 'Confirm the hook is installed in your profile.',
              command: 'grep "omg hook" ~/.zshrc',
            },
            {
              text: 'Reinstall it if missing.',
              command: 'echo \'eval "$(omg hook zsh)"\' >> ~/.zshrc',
            },
            {
              text: 'Restart the shell completely, not just re-source the profile.',
              command: 'exec zsh',
            },
            { text: 'Test the hook in a project with a version file.', command: 'omg which node' },
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Check whether a prompt theme runs full package queries on each prompt. Prefer the cached prompt functions such as omg-ec for counts; a running daemon refreshes their snapshot. Runtime pin detection itself reads project files and installed versions. For broken completions, regenerate them and rebuild the Zsh completion cache.',
          ],
        },
        {
          kind: 'commands',
          title: 'Regenerate completions',
          commands: ['omg completions zsh', 'rm -f ~/.zcompdump && compinit'],
        },
      ],
    },
    {
      id: 'packages',
      heading: 'Search, AUR builds, and policy blocks',
      level: 'intermediate',
      blocks: [
        {
          kind: 'table',
          title: 'Package problems and first fixes',
          columns: ['Symptom', 'Fix'],
          rows: [
            [
              'Search returns nothing',
              'Refresh package databases with omg sync, then retry the search',
            ],
            [
              'AUR build fails',
              'Install base-devel, clear AUR build directories with omg clean --aur, and retry',
            ],
            [
              'Install blocked by policy',
              'Read the rule in the error and inspect the active policy with omg audit policy',
            ],
            [
              'Rollback fails',
              'The package cache lacks the old version; fetch it from the distribution archive',
            ],
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'On Arch, policy rejections name the violated rule, such as a grade below minimum_grade or a disallowed AUR source. On native APT, DNF, and Homebrew paths, an explicit policy can stop an install because OMG cannot enforce it against the final native transaction. Inspect policy.toml and the active backend before changing either.',
          ],
        },
        {
          kind: 'commands',
          title: 'AUR build recovery',
          commands: ['pacman -Q base-devel', 'omg clean --aur', 'omg install <package>'],
        },
      ],
    },
    {
      id: 'runtimes',
      heading: 'Runtime downloads and switching',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'When a version will not switch, an older manager often precedes the OMG path. Run which -a node to see every candidate in order. Remove stale PATH entries, run omg use again, then restart the shell with exec zsh.',
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Read the specific download error before retrying. Check connectivity to the runtime origin, proxy settings, and free space in the directory shown by omg config get data_dir. A checksum mismatch, rejected archive path, or missing launcher is an integrity failure: preserve the error and do not disable verification. Unsupported runtime names fail by design; OMG does not install a fallback manager for them.',
          ],
        },
      ],
    },
    {
      id: 'cache',
      heading: 'Cache and history corruption',
      level: 'intermediate',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              text: 'Restart the daemon to clear its in-memory search and package caches.',
              command: 'pkill -x omgd; omg daemon',
            },
            {
              text: 'If the status snapshot is corrupt, stop the daemon and move the snapshot aside before restarting.',
              command:
                'pkill -x omgd; data_dir="$(omg config get data_dir)"; mv "$data_dir/status-cache.json" "$data_dir/status-cache.json.bak"; omg daemon',
            },
            {
              text: 'Reading malformed history fails and leaves the original file in place. When a later transaction is recorded, OMG can quarantine malformed history before starting a fresh log. Preserve the original and inspect any existing recovery copies.',
              command:
                'data_dir="$(omg config get data_dir)"; ls "$data_dir"/history.json.corrupt-*',
            },
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'If omg audit verify fails, back up the audit log instead of editing it. Editing a hash-chained log makes reconstruction harder; the backup preserves evidence.',
        },
      ],
    },
    {
      id: 'rollback',
      heading: 'Rollback limits',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'On Arch, official package rollback needs the old archive in the pacman cache. If it is missing, obtain the exact package from a trusted distribution archive, review its provenance, and install the local file explicitly. On Debian or Ubuntu, rollback asks APT to install the recorded package version, which must still be available from configured sources.',
          ],
        },
        {
          kind: 'commands',
          title: 'Install a downloaded Arch package',
          commands: ['omg install ./package.pkg.tar.zst --allow-local-file'],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'On Arch, AUR rollback rebuilds the historical commit recorded for the transaction. Debian cannot restore AUR package changes.',
        },
      ],
    },
    {
      id: 'deep-diagnostics',
      heading: 'Structured diagnostics, APT ABI mismatches, and update locks',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'For remote hosts, bug reports, or CI runners, run omg doctor --json to emit structured check results without parsing terminal formatting. Combine it with --network and --eol when capturing a complete diagnostic bundle.',
          ],
        },
        {
          kind: 'commands',
          title: 'Machine-readable diagnostics and shared-library inspection',
          commands: [
            'omg doctor --json',
            'omg doctor --network --eol --json',
            'ldd "$(command -v omg)" | grep -E "libapt-pkg|libalpm|not found"',
            'pgrep -af "omg|omgd"',
          ],
        },
        {
          kind: 'table',
          title: 'Low-level runtime failures and root causes',
          columns: ['Failure', 'Root cause and fix'],
          rows: [
            [
              'Missing libapt-pkg6.0 or libapt-pkg7.0 at launch',
              'Debian 12 and Ubuntu 24.04 require the APT 6 archive; Debian 13 and Ubuntu 26.04 require the APT 7 debian-trixie archive. Reinstall the matching archive instead of symlinking shared libraries',
            ],
            [
              'omg self-update blocked by flock lock contention',
              'self-update holds an advisory flock lock while staging and atomically swapping omg and omgd. Inspect active processes with pgrep -af omg and let the running update finish or exit cleanly before retrying',
            ],
            [
              'Daemon version drift after self-update',
              'A long-lived omgd process stays on the old binary until restarted. Stop omgd and start it again with omg daemon so the socket serves the updated release',
            ],
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'Never symlink libapt-pkg7.0 to libapt-pkg6.0 or vice versa. The C++ ABI differs across APT 6 and APT 7, and a mismatched binary can crash inside package-cache operations.',
        },
      ],
    },
    {
      id: 'sigstore-and-snapshots',
      heading: 'Offline Sigstore failures and snapshot inspection',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Offline release verification with omg audit slsa --bundle checks the local SHA-256 digest, Fulcio certificate chain, and Rekor signed entry timestamp against the pinned log key without contacting the network. Verification fails if the archive does not match the bundle digest, if --certificate-identity or --certificate-oidc-issuer disagrees with the certificate, or if the bundle JSON is truncated.',
          ],
        },
        {
          kind: 'commands',
          title: 'Verify an offline bundle and inspect Arch or Fedora history',
          commands: [
            'omg audit slsa artifacts/omg-v0.2.1-x86_64-linux-arch.tar.gz --bundle omg-release.sigstore.json --certificate-identity "$EXPECTED_SIGNER_IDENTITY" --certificate-oidc-issuer "https://token.actions.githubusercontent.com"',
            'omg snapshot list',
            'omg history --limit 20',
            'omg audit verify',
          ],
        },
        {
          kind: 'bullets',
          items: [
            'Always supply both --certificate-identity and --certificate-oidc-issuer from an independently trusted source; never copy them out of an untrusted bundle to make a check pass.',
            'On Arch and Fedora, cross-check omg snapshot list and omg history against the native package log (pacman.log on Arch, dnf history on Fedora) when a transaction stopped partway through.',
            'Inspect quarantined history.json.corrupt-* files and audit/audit.jsonl under omg config get data_dir before rolling back so you know which transactions completed natively.',
          ],
        },
      ],
    },
    {
      id: 'reset',
      heading: 'Last-resort reset and bug reports',
      level: 'expert',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              text: 'Use a full reset only after targeted recovery fails. Stop the daemon first.',
              command: 'pkill -x omgd',
            },
            {
              text: 'Print the data directory and review it before moving anything.',
              command: 'omg config get data_dir',
            },
            {
              text: 'Move the reviewed data directory aside instead of deleting it. On macOS this also moves configuration.',
              command: 'data_dir="$(omg config get data_dir)"; mv "$data_dir" "$data_dir.bak"',
            },
            {
              text: 'On Linux or WSL, move the separate configuration directory aside.',
              command: 'mv ~/.config/omg ~/.config/omg.bak',
            },
            {
              text: 'Start the daemon and confirm the clean state.',
              command: 'omg daemon && omg status',
            },
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'When reporting a problem, include four artifacts. Send the operating system release, omg --version, the output of omg doctor (or omg doctor --json), and the failing command with its full error output.',
          ],
        },
      ],
    },
  ],
};
