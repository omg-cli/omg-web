/**
 * Curated architecture handbook. Reviewed against the omg-cli/omg implementation
 * and docs/architecture.md at the commit recorded in the topic registry.
 */
import type { DocsTopic } from '../topic';
import { docsTopicMeta } from '../topics';

export const architectureTopic: DocsTopic = {
  ...docsTopicMeta('architecture'),
  tracks: {
    beginner: {
      summary:
        'Learn how OMG connects one CLI to your OS package manager, manages project runtimes without shims, and runs a security gate before installs.',
      focus: [
        'See how OMG works with pacman, APT, DNF, and Homebrew instead of replacing them',
        'Understand zero-shim runtime PATH switching inside your user directory',
        'Know where the automatic security gate checks packages before installation',
      ],
    },
    intermediate: {
      summary:
        'Trace OMG core components: the omg CLI, omgd daemon, native backend adapters, runtime manager, caches, and lockfile and snapshot subsystems.',
      focus: [
        'Follow how omg and omgd split in-memory query caches from native package mutations',
        'Walk through search, runtime switch, cache tier, and background worker flows',
        'Distinguish disposable status snapshots from durable history, lockfiles, and snapshots',
      ],
    },
    expert: {
      summary:
        'Examine native libalpm, libapt-pkg ABI, and pure-Rust RPM DB boundaries, zero-shim PATH internals, IPC framing, admission clients, and audit storage.',
      focus: [
        'Review native FFI, C++ ABI, and pure-Rust database boundaries across Linux and macOS',
        'Inspect zero-shim PATH resolution, Unix socket bitcode framing, and the 32-byte omg.status record',
        'Audit the /v2/packages/assess/local admission pipeline with OSV fallback and hash-chained audit.jsonl storage',
      ],
    },
  },
  sections: [
    {
      id: 'sixty-seconds',
      heading: 'How OMG works in 60 seconds',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'OMG does not invent a parallel package ecosystem or replace your operating system package manager. It puts one consistent CLI in front of three things: your OS package manager for system packages, a user-owned runtime folder for language versions, and an automatic security gate that checks what you are about to install.',
          ],
        },
        {
          kind: 'diagram',
          diagram: {
            title: 'How OMG fits together',
            caption:
              'Every install passes through the security gate before touching your OS package manager or your user runtime folder.',
            nodes: [
              {
                id: 'cli',
                label: 'You run omg',
                detail: 'one CLI for packages & tools',
                tone: 'signal',
              },
              { id: 'gate', label: 'Security gate', detail: 'advisory & policy checks' },
              {
                id: 'daemon',
                label: 'omgd background cache',
                detail: 'optional fast queries',
                tone: 'muted',
              },
              {
                id: 'native',
                label: 'OS package manager',
                detail: 'libalpm, APT, RPM, Homebrew',
              },
              {
                id: 'runtimes',
                label: 'User runtime folder',
                detail: 'zero-shim PATH switching',
              },
            ],
            edges: [
              { from: 'cli', to: 'gate' },
              { from: 'cli', to: 'daemon', label: 'queries', dashed: true },
              { from: 'gate', to: 'native', label: 'system packages' },
              { from: 'gate', to: 'runtimes', label: 'dev runtimes' },
            ],
          },
        },
        {
          kind: 'table',
          title: 'The three parts of OMG in plain English',
          columns: ['Part', 'What it does'],
          rows: [
            [
              'OS package backend',
              'Talks to your real system package manager (Arch libalpm, Debian/Ubuntu APT, Fedora DNF/RPM, or macOS Homebrew) so native tools stay in sync',
            ],
            [
              'Zero-shim runtime PATH',
              'Stores language runtimes inside your own user directory and points PATH straight at the active version folder, with no wrapper scripts and no sudo',
            ],
            [
              'Security gate',
              'Screens candidate packages, runtimes, and tools for known advisories and behavioral signals before installation and enforces local policy rules',
            ],
          ],
        },
      ],
    },
    {
      id: 'binaries',
      heading: 'Two release binaries and core components',
      level: 'intermediate',
      blocks: [
        {
          kind: 'table',
          title: 'The OMG binaries and their roles',
          columns: ['Binary', 'Role'],
          rows: [
            [
              'omg',
              'The CLI handles arguments, package operations, runtime management, lockfiles, snapshots, policy, interactive views, and prompt counters',
            ],
            [
              'omgd',
              'The daemon maintains an in-memory package index, background status refresh, and query caches',
            ],
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Current Linux and macOS release archives include both binaries. Archives from v0.1.222 and earlier omit omgd on non-Arch targets. The CLI talks to the daemon over a Unix socket when omgd is running. Bash and Zsh hooks provide prompt count helpers that read the fixed-size omg.status snapshot beside the socket. The v0.2.1 CLI also provides omg ec, omg tc, omg oc, and omg uc with daemon and backend fallbacks.',
            'Inside the CLI, work is split across native backend adapters, the user-space runtime manager, the security admission and policy layer, and durable state subsystems for transaction history, Arch and Fedora snapshots, and omg.lock environment capture on Arch, Debian, and Ubuntu.',
          ],
        },
      ],
    },
    {
      id: 'search-flow',
      heading: 'What happens on a search',
      level: 'intermediate',
      blocks: [
        {
          kind: 'diagram',
          diagram: {
            title: 'Search request path',
            caption:
              'A running daemon answers from memory. Without one, the same query takes the direct backend path.',
            nodes: [
              { id: 'cli', label: 'omg search', detail: 'your command', tone: 'signal' },
              { id: 'daemon', label: 'omgd daemon', detail: 'only when running', tone: 'muted' },
              { id: 'direct', label: 'Direct backend', detail: 'no daemon needed', tone: 'muted' },
              { id: 'cache', label: 'Cache lookup', detail: 'in-memory hit or miss' },
              { id: 'index', label: 'In-memory index' },
              { id: 'official', label: 'Official repositories', detail: 'libalpm, APT, RPM' },
              { id: 'aur', label: 'AUR', detail: 'over HTTPS' },
            ],
            edges: [
              { from: 'cli', to: 'daemon', label: 'daemon running' },
              { from: 'cli', to: 'direct', label: 'no daemon', dashed: true },
              { from: 'daemon', to: 'cache' },
              { from: 'cache', to: 'index', label: 'cache miss' },
              { from: 'index', to: 'official' },
              { from: 'index', to: 'aur', label: 'AUR query' },
              { from: 'direct', to: 'official', dashed: true },
            ],
          },
        },
        {
          kind: 'steps',
          steps: [
            {
              text: 'A simple omg search or omg info call takes an optimized path. Search may query a running daemon; Debian package info can read the local APT database directly.',
            },
            {
              text: 'When a daemon answers, it checks its in-memory cache.',
            },
            {
              text: 'On a daemon cache miss, the daemon searches its in-memory package index and remote sources.',
            },
            { text: 'The daemon caches that result and returns it to the CLI.' },
            {
              text: 'If the daemon is unavailable, the CLI uses the same direct backend path. On Arch, official repositories and the AUR can be queried in parallel.',
            },
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'On Arch, OMG binds libalpm through direct FFI instead of invoking pacman for queries. Debian and Ubuntu read the native APT database. Fedora reads RPM data directly, with a subprocess fallback when the database format requires it. AUR requests use HTTPS. Fedora support does not establish RHEL compatibility.',
          ],
        },
      ],
    },
    {
      id: 'runtime-flow',
      heading: 'What happens on a runtime switch',
      level: 'intermediate',
      blocks: [
        {
          kind: 'diagram',
          diagram: {
            title: 'Runtime switch path',
            caption:
              'Every step stays inside your own data directory, so no administrator password is involved.',
            nodes: [
              {
                id: 'detect',
                label: 'Detect the runtime',
                detail: 'node, python, rust',
                tone: 'signal',
              },
              { id: 'check', label: 'Version installed?', detail: 'checked in the data dir' },
              { id: 'download', label: 'Download release', detail: 'from the provider' },
              { id: 'verify', label: 'Check integrity data', detail: 'provider-specific' },
              { id: 'extract', label: 'Extract version', detail: 'versions/runtime/version' },
              { id: 'current', label: 'Update current link' },
              { id: 'hook', label: 'Project PATH updated', detail: 'by the shell hook' },
            ],
            edges: [
              { from: 'detect', to: 'check' },
              { from: 'check', to: 'download', label: 'missing' },
              { from: 'download', to: 'verify' },
              { from: 'verify', to: 'extract' },
              { from: 'extract', to: 'current' },
              { from: 'current', to: 'hook' },
            ],
          },
        },
        {
          kind: 'steps',
          steps: [
            {
              text: 'The CLI detects the runtime type and checks whether the requested version is installed.',
            },
            {
              text: 'If not, it downloads the release from its configured provider and checks the integrity data available for that provider.',
            },
            {
              text: 'The version is extracted under versions/runtime/version in the OMG data directory.',
            },
            {
              text: 'The current symlink records the selected version. When a project pin exists, the shell hook prepends that concrete version directory to PATH.',
            },
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'Unknown runtime names fail explicitly. OMG does not invoke or download another version manager. A Node project pin can reuse a matching binary from an existing nvm directory. Pi installs through npm with lifecycle scripts disabled.',
        },
      ],
    },
    {
      id: 'caching',
      heading: 'Cache tiers and durable state',
      level: 'intermediate',
      blocks: [
        {
          kind: 'table',
          title: 'From hottest to most durable',
          columns: ['Tier', 'What it holds'],
          rows: [
            [
              'In-memory',
              'Recent searches, package details, and system status shared by all CLI instances',
            ],
            [
              'Status snapshots',
              'Versioned JSON persisted with atomic writes for quick status and history-independent cache state',
            ],
            [
              'Binary status file',
              'Fixed-size omg.status counts read by Bash and Zsh hook helpers; CLI count commands can also use daemon and backend fallbacks',
            ],
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Search indexes are rebuilt from native package-manager databases rather than treated as durable authority. The status-cache.json snapshot is derived state; transaction history, audit logs, snapshots, omg.lock files, installed runtimes, and package archives have separate purposes and must not be treated as disposable status caches. Status snapshots use a same-directory temporary file, fsync, and atomic rename.',
          ],
        },
        {
          kind: 'commands',
          title: 'The binary snapshot is a fixed record, not a summary',
          commands: [
            '# omg.status is exactly 32 bytes, laid out as:',
            '#   offset 0   4 bytes   magic 0x4F4D4753 ("OMGS")',
            '#   offset 4   4 bytes   format version',
            '#   offset 8  16 bytes   four u32 counts: total, explicit, orphan, updates',
            '#   offset 24  8 bytes   unix timestamp in seconds',
            '',
            '# Hook helpers accept the file only when its owner, size, format, and age pass',
            '# validation. When it is missing or stale, check current state with omg status.',
            'omg-ec   # explicitly installed packages in Bash or Zsh',
            'omg-uc   # updates available in Bash or Zsh',
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'A snapshot can lag a package change between refreshes, so a prompt counter is not a transaction record. Use omg status for a fresh count and the native package tool when you need the authority.',
        },
      ],
    },
    {
      id: 'workers',
      heading: 'Background workers and shutdown',
      level: 'intermediate',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'A status refresh worker probes runtime versions, counts vulnerabilities, updates caches, and rewrites the binary status file and JSON snapshot.',
            'An optional ALSA scanner periodically fetches Arch security advisories and matches them against installed packages.',
            'On SIGINT or SIGTERM the daemon stops accepting connections, lets active requests finish, stops workers, and cleans up the socket.',
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'The daemon maintains derived query and status state rather than owning native package transactions. Prefer a graceful shutdown and restart it with omg daemon when needed; its caches repopulate on demand. Package-manager locks and transaction recovery remain the responsibility of the active backend.',
          ],
        },
      ],
    },
    {
      id: 'backend-boundaries',
      heading: 'Native backend ABI and database boundaries',
      level: 'expert',
      blocks: [
        {
          kind: 'table',
          title: 'Backend integration boundaries in v0.2.1',
          columns: ['Backend', 'Native boundary and mutation contract'],
          rows: [
            [
              'Arch (libalpm FFI)',
              'Direct C FFI to libalpm for queries and prepared transaction policy checks; still depends on the system C libalpm library and keeps required C fallbacks. AUR queries use HTTPS and builds use makepkg and GPG',
            ],
            [
              'Debian and Ubuntu (libapt-pkg ABI)',
              'Links against native libapt-pkg (APT 6 on Debian 12 and Ubuntu 24.04; APT 7 debian-trixie on Debian 13 and Ubuntu 26.04). Simulates APT transitive dependencies for install-time admission; debian-pure is index-only and refuses live mutations',
            ],
            [
              'Fedora (pure-Rust RPM DB + DNF)',
              'Reads the RPM database through a pure-Rust implementation with subprocess fallback when database format requires it, paired with DNF mutations, snapshot and history tracking, SBOM export, and live admission',
            ],
            [
              'macOS (Homebrew)',
              'Delegates system package operations to Homebrew on Apple Silicon ARM64 while keeping runtime management and install-time admission inside OMG',
            ],
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Source builds select exactly one backend feature via --no-default-features. System package mutations can elevate through sudo when the active native backend requires root privileges, while read-only queries and user runtime operations stay unprivileged.',
          ],
        },
      ],
    },
    {
      id: 'zero-shim-internals',
      heading: 'Zero-shim PATH resolution internals',
      level: 'expert',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Installed runtimes are unpacked under versions/<runtime>/<version> inside omg config get data_dir, with a current symlink selecting the default global version.',
            'When you change directories, the shell hook walks upward for project version files (.node-version, .nvmrc, .python-version, pyproject.toml, .tool-versions, omg.toml) and rewrites PATH to prepend the concrete installed version bin directory directly.',
            'Because PATH points straight at the real binary directory, launching node, python, go, or rustc incurs zero shim-wrapper process spawn or lookup overhead.',
            'The shell hook resolves already-installed versions only and never downloads software implicitly on directory change; Node pins can also reuse a matching version from an existing nvm installation.',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'CI runners usually do not execute interactive shell hooks. In CI, install the pinned runtime with omg use and export its resolved bin directory on PATH explicitly before running build or test steps.',
        },
      ],
    },
    {
      id: 'ipc',
      heading: 'Daemon IPC protocol',
      level: 'expert',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Transport is a Unix domain socket with length-delimited framing.',
            'Messages use a compact binary serialization format chosen for low latency.',
            'Requests cover search, package info, system status, security audits, explicit package listings, and cache or health controls.',
            'A daemon cache hit returns the stored result. A miss searches the in-memory index and, when the command needs them, the native databases and remote sources.',
            'Without a running daemon, the CLI falls back to direct package-manager queries instead of failing.',
          ],
        },
        {
          kind: 'commands',
          title: 'What one call puts on the wire',
          commands: [
            '# frame = [ length ][ version prefix ][ bitcode payload ]',
            '#   both peers reject a version prefix they do not understand',
            '',
            '# 1. the CLI writes one request frame',
            '# 2. the daemon decodes it and routes it to a handler',
            '# 3. the daemon writes one response frame',
            '# 4. a decode error fails the call; it is never reported as an empty success',
            '',
            '# For unprivileged users: OMG_SOCKET_PATH, then $XDG_RUNTIME_DIR/omg.sock.',
            '# Without XDG_RUNTIME_DIR, Unix uses /run/user/$UID/omg.sock when available,',
            '# otherwise a validated private /tmp/omg-$UID directory or home fallback.',
            "# It will not use another user's socket when ownership checks fail.",
            'omg daemon-status',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'The socket stays on the local machine and carries no transport encryption or authentication beyond filesystem ownership. It is not a network interface.',
        },
      ],
    },
    {
      id: 'security-pipeline',
      heading: 'Local admission client and tamper-evident audit log',
      level: 'expert',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              text: 'Before installing packages, runtimes, or developer tools, the local admission client screens candidate versions via /v2/packages/assess/local with OSV fallback (5-second connect timeout, 15-second total timeout, no blind retry) across Arch, Debian/Ubuntu (including simulated APT transitive dependencies), Fedora, Homebrew, managed runtimes, and pinned tools.',
            },
            {
              text: 'Findings or unknown coverage require explicit foreground-terminal confirmation; --yes never bypasses security findings or unknown coverage.',
            },
            {
              text: 'Runtime and self-update downloads verify expected SHA-256 digests, and AUR key preparation invokes gpg to inspect and import required keys.',
            },
            {
              text: 'omg audit slsa verifies a Sigstore hashedrekord artifact signature and Rekor signed entry timestamp (online or via --bundle). It does not verify a Merkle inclusion proof or establish a SLSA build level.',
            },
            {
              text: 'Arch installs and updates check policy.toml against prepared ALPM transactions. Native APT, DNF, and Homebrew mutations refuse explicit policy because a separate precheck cannot guarantee their final native transaction.',
            },
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Audited security events, package mutations, policy rejections, and daemon lifecycle transitions are appended to audit/audit.jsonl under the OMG data directory. Each JSON line records prev_hash and hash computed as SHA-256 over canonical fields plus prev_hash. Writers acquire a lock before reading the tail hash so concurrent processes cannot fork the chain.',
            'omg audit verify recomputes the chain locally and reports the first mismatched entry. Chain verification detects edits to retained entries, but anyone with filesystem write access can delete, truncate, or recompute the entire file, so treat it as local tamper evidence rather than an independently anchored ledger.',
          ],
        },
      ],
    },
  ],
};
