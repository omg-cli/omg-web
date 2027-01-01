/**
 * Curated configuration handbook. Reviewed against the omg-cli/omg implementation
 * and docs/configuration.md at the commit recorded in the topic registry.
 */
import type { DocsTopic } from '../topic';
import { docsTopicMeta } from '../topics';

export const configurationTopic: DocsTopic = {
  ...docsTopicMeta('configuration'),
  tracks: {
    beginner: {
      summary:
        'Learn where OMG stores personal settings versus safety rules, what the safe defaults already do, and how to inspect or update options with omg config.',
      focus: [
        'Where config.toml, policy.toml, and local data live on Linux, WSL, and macOS',
        'Safe out-of-the-box defaults with zero required setup',
        'Inspecting, changing, and validating settings with omg config get, set, and validate',
      ],
    },
    intermediate: {
      summary:
        'Tune AUR build caching and concurrency, share project version files across a team, configure environment overrides, and run the optional omgd daemon.',
      focus: [
        'Build caching and compiler-cache settings such as cache_builds = true',
        'Project version files and team-shared environment patterns',
        'Environment variables, systemd user service setup, and configuration recovery',
      ],
    },
    expert: {
      summary:
        'Enforce hardened policy.toml rules and aur.security_profile = "hardened", gate CI with strict omg config validate exit codes, and reason about override precedence.',
      focus: [
        'Security grades, policy.toml evaluation order, and backend enforcement boundaries',
        'Hardened versus standard AUR build isolation profiles',
        'Precedence rules for unprivileged overrides versus root, and strict CI validation',
      ],
    },
  },
  sections: [
    {
      id: 'locations',
      heading: 'Where OMG stores config',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'OMG splits your settings into two plain TOML files so everyday preferences stay separate from security rules. Use config.toml for personal preferences such as telemetry and AUR build speed, and policy.toml for package safety rules. Everything else OMG installs or records, such as runtimes, tools, and history, lives in a separate local data folder.',
            'An empty configuration is completely valid. Every setting has a safe built-in default, so most machines need no manual edits before you start using OMG. On Linux and WSL, OMG follows the XDG base directory specification; on macOS, it uses ~/Library/Application Support/omg.',
          ],
        },
        {
          kind: 'table',
          title: 'Linux and WSL default paths',
          columns: ['Path', 'Purpose'],
          rows: [
            [
              '~/.config/omg/config.toml',
              'Personal preferences such as telemetry and AUR build tuning',
            ],
            [
              '~/.config/omg/policy.toml',
              'Package safety policy enforced against prepared Arch transactions',
            ],
            ['~/.local/share/omg/versions/', 'Installed runtime versions'],
            ['~/.local/share/omg/tools/', 'CLI tools installed with omg tool'],
            ['~/.local/share/omg/status-cache.json', 'Versioned daemon status snapshot'],
            ['~/.local/share/omg/completion-cache.json', 'Shell completion cache'],
            ['~/.local/share/omg/history.json', 'Transaction history'],
            ['~/.local/share/omg/audit/audit.jsonl', 'Hash-chained audit log'],
          ],
        },
        {
          kind: 'diagram',
          diagram: {
            title: 'Where the files live',
            caption:
              'Your home folder holds the settings you edit and the data OMG keeps. Nothing in the figure is created until you ask for it.',
            nodes: [
              { id: 'home', label: 'Home folder', detail: 'the tilde, ~' },
              { id: 'config', label: 'config.toml', detail: 'personal preferences' },
              { id: 'policy', label: 'policy.toml', detail: 'safety rules' },
              { id: 'data', label: 'Local data', detail: 'runtimes and history' },
            ],
            edges: [
              { from: 'home', to: 'config' },
              { from: 'home', to: 'policy' },
              { from: 'home', to: 'data' },
            ],
          },
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'The table shows unprivileged Linux and WSL defaults. On macOS, data and configuration default to ~/Library/Application Support/omg. Run omg config path and omg config get data_dir to see the exact paths active on your machine before editing any file.',
        },
      ],
    },
    {
      id: 'starter-defaults',
      heading: 'Safe starter defaults and omg config',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Out of the box, OMG chooses conservative defaults: runtime telemetry is off (telemetry_enabled = false), AUR builds run inside a bubblewrap sandbox with network access disabled, PKGBUILD review is required before building, and built packages are cached locally so rebuilds stay fast.',
            'You do not need to edit TOML files by hand for common preferences. Use omg config list to inspect active values, omg config get to read one key, omg config set to update a supported key, and omg config validate to verify your files have no syntax or schema errors.',
          ],
        },
        {
          kind: 'commands',
          title: 'Inspect, update, and validate starter settings',
          commands: [
            'omg config path',
            'omg config list',
            'omg config get data_dir',
            'omg config set telemetry.enabled false',
            'omg config set aur.build_concurrency 4',
            'omg config validate',
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'The TOML telemetry key is telemetry_enabled, while omg config get and omg config set use telemetry.enabled. In v0.2.1, writable CLI keys are telemetry.enabled, aur.security_profile, aur.build_concurrency, aur.enable_ccache, aur.enable_sccache, aur.secure_makepkg, and aur.makeflags. The data_dir and socket keys are read-only. Edit the file printed by omg config path for any other supported TOML setting.',
          ],
        },
      ],
    },
    {
      id: 'config-toml',
      heading: 'Cache and build settings in config.toml',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Workstations that build AUR packages frequently benefit from enabling build caching, parallel builds, and compiler caches. Keeping cache_builds = true reuses previously built packages, while enable_ccache and enable_sccache accelerate repeated C, C++, and Rust builds.',
          ],
        },
        {
          kind: 'commands',
          title: 'Developer workstation example',
          language: 'toml',
          commands: [
            'telemetry_enabled = false',
            '',
            '[aur]',
            'build_concurrency = 8',
            'cache_builds = true',
            'enable_ccache = true',
            'enable_sccache = true',
          ],
        },
        {
          kind: 'table',
          title: 'AUR build settings and defaults',
          columns: ['Setting', 'Default and meaning'],
          rows: [
            ['build_method', '"bubblewrap" by default; alternatives are "chroot" and "native"'],
            [
              'security_profile',
              '"standard" by default; set to "hardened" to enforce stricter AUR build isolation and verification controls',
            ],
            [
              'build_concurrency',
              '1 by default; the config command accepts 1 through 8 parallel AUR builds',
            ],
            [
              'review_pkgbuild',
              'true by default; requires interactive PKGBUILD review before building',
            ],
            ['secure_makepkg', 'true by default; uses stricter makepkg flags'],
            ['allow_unsafe_builds', 'false by default; permits native builds without sandboxing'],
            [
              'allow_network',
              'false by default; opt in to expose host networking to sandboxed build code',
            ],
            ['use_metadata_archive', 'true by default; bulk AUR metadata for fast update checks'],
            [
              'metadata_cache_ttl_secs',
              '300 seconds by default; freshness window for AUR metadata',
            ],
            ['makeflags', 'Unset by default; optional make flags, validated before use'],
            [
              'pkgdest / srcdest',
              'Unset by default; optional shared package and source cache paths',
            ],
            ['ccache_dir / sccache_dir', 'Unset by default; optional compiler-cache paths'],
            ['cache_builds', 'true by default; reuses built packages'],
            ['enable_ccache', 'false by default; speeds up C and C++ builds'],
            ['enable_sccache', 'false by default; speeds up Rust builds'],
            ['telemetry_enabled', 'false by default; runtime telemetry is strictly opt-in'],
          ],
        },
      ],
    },
    {
      id: 'version-files',
      heading: 'Project version files and team-shared configuration',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Keep config.toml personal to each developer machine and share project requirements through version-controlled files in the repository. OMG reads standard language version files automatically when you enter a project directory, so teams do not need a proprietary config format.',
            'For multi-machine alignment on Arch, Debian, and Ubuntu, commit your runtime version files alongside omg.lock generated by omg env capture. Teammates run omg env check to spot drift without modifying their machines, and can use omg env export with .omg.toml when planning portable environments across targets.',
          ],
        },
        {
          kind: 'table',
          title: 'Detected version files',
          columns: ['File', 'Runtime'],
          rows: [
            ['.nvmrc', 'Node.js'],
            ['.node-version', 'Node.js'],
            ['.bun-version', 'Bun'],
            ['.python-version', 'Python'],
            ['.ruby-version', 'Ruby'],
            ['.go-version', 'Go'],
            ['.java-version', 'Java'],
            ['rust-toolchain', 'Rust'],
            ['rust-toolchain.toml', 'Rust'],
            ['.tool-versions', 'Multiple runtimes in asdf format'],
            ['package.json', 'Node.js and Bun through the engines or volta field'],
            ['go.mod', 'Go through the go directive'],
          ],
        },
        {
          kind: 'commands',
          title: 'Rust toolchain file format',
          language: 'toml',
          commands: [
            '[toolchain]',
            'channel = "stable"',
            'components = ["rustfmt", "clippy"]',
            'profile = "minimal"',
          ],
        },
      ],
    },
    {
      id: 'environment-variables',
      heading: 'Environment variables',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Unprivileged users can override storage, cache, config, telemetry, and logging behavior through environment variables. These overrides are especially useful in CI runners, containers, and isolated test shells.',
          ],
        },
        {
          kind: 'table',
          title: 'Variables OMG respects',
          columns: ['Variable', 'Purpose'],
          rows: [
            ['OMG_SOCKET_PATH', 'Unprivileged override for the daemon socket path'],
            ['OMG_DATA_DIR', 'Unprivileged override for runtime, tool, history, and audit data'],
            ['OMG_CACHE_DIR', 'Unprivileged override for derived cache and update-notice state'],
            [
              'OMG_DAEMON_DATA_DIR',
              'Unprivileged daemon data override; set consistently for a separately configured service',
            ],
            [
              'OMG_CONFIG_DIR',
              'Unprivileged configuration-directory override; must be absolute, otherwise it is ignored with a warning',
            ],
            ['OMG_TELEMETRY=0', 'Disable runtime telemetry; false, off, and no are also accepted'],
            [
              'OMG_DISABLE_TELEMETRY=1',
              'Disable runtime telemetry; true, on, and yes are also accepted',
            ],
            [
              'OMG_NO_UPDATE_CHECK=1',
              'Suppress built-in update notices and checks; presence of the variable is sufficient',
            ],
            [
              'OMG_NO_TELEMETRY=1',
              'Installer-only consent opt-out; use runtime controls for installed OMG',
            ],
            ['OMG_SKIP_SHELL=1', 'Installer-only control to skip shell integration'],
            [
              'OMG_VERSION=v0.2.1',
              'Installer-only release selection; unset defaults to its latest release marker',
            ],
            [
              'RUST_LOG',
              'Logging filter. The CLI defaults to warn and the daemon defaults to info',
            ],
            ['GITHUB_TOKEN', 'Credential required by omg env share; supply through a secret store'],
            [
              'OMG_DASHBOARD_TOKEN',
              'Optional dashboard-link credential; omg account link --token-stdin accepts stdin instead',
            ],
            [
              'XDG_RUNTIME_DIR',
              'Linux socket directory. Falls back to /run/user/$UID or a private /tmp/omg-$UID directory',
            ],
            ['XDG_DATA_HOME', 'Linux data directory. The default is ~/.local/share'],
            ['XDG_CONFIG_HOME', 'Linux configuration directory. The default is ~/.config'],
            ['XDG_CACHE_HOME', 'Linux cache directory. The default is ~/.cache'],
            [
              'MISE_ENV',
              'Select supported mise environment configuration layers during project detection',
            ],
          ],
        },
      ],
    },
    {
      id: 'daemon-service',
      heading: 'Running the daemon with systemd',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'The daemon omgd is optional. Without it, the CLI falls back to direct package-manager queries. On Linux, a systemd user unit can keep it running across logins.',
          ],
        },
        {
          kind: 'steps',
          steps: [
            {
              text: 'Create ~/.config/systemd/user/omgd.service with ExecStart pointing at %h/.local/bin/omgd and Restart=on-failure.',
            },
            {
              text: 'Enable and start the unit.',
              command: 'systemctl --user enable omgd && systemctl --user start omgd',
            },
            { text: 'Check the result.', command: 'omg daemon-status' },
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'There is no config switch to disable the daemon. Simply do not start omgd on machines where you do not want it.',
        },
      ],
    },
    {
      id: 'problems',
      heading: 'When configuration misbehaves',
      level: 'intermediate',
      blocks: [
        {
          kind: 'table',
          title: 'Common configuration problems',
          columns: ['Symptom', 'Fix'],
          rows: [
            [
              'Config not loading',
              'Check the file path and TOML syntax, then run omg config validate',
            ],
            [
              'Permission denied',
              'Ensure the socket and data directories are writable by your user',
            ],
            [
              'Policy blocks installs',
              'Raise or lower minimum_grade, or adjust allow_aur and require_pgp',
            ],
            [
              'Runtime not found',
              'Use one of the documented native runtime names, such as node or python',
            ],
          ],
        },
        {
          kind: 'commands',
          title: 'Back up Linux or WSL configuration and reset',
          commands: [
            'mv ~/.config/omg/config.toml ~/.config/omg/config.toml.bak',
            'mv ~/.config/omg/policy.toml ~/.config/omg/policy.toml.bak',
            'omg config validate',
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'On macOS, configuration and runtime data share ~/Library/Application Support/omg. Moving that directory resets both. Back it up before making changes.',
        },
      ],
    },
    {
      id: 'policy-toml',
      heading: 'Hardened policy.toml and AUR security profiles',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Use policy.toml to enforce organization-wide package admission rules and combine it with aur.security_profile = "hardened" in config.toml when stricter AUR build isolation is required. The default "standard" profile already enables bubblewrap sandboxing, PKGBUILD review, and secure_makepkg; switching to "hardened" enforces stricter AUR build isolation and verification controls on top of those defaults.',
            'The default policy uses a minimum_grade of Community, allows AUR packages, and does not require the Verified grade. Tighten minimum_grade, allow_aur, require_pgp, allowed_licenses, and banned_packages for managed or high-assurance machines.',
          ],
        },
        {
          kind: 'table',
          title: 'Security grades from lowest to highest',
          columns: ['Grade', 'Meaning'],
          rows: [
            ['Risk', 'The configured vulnerability scanner found a known vulnerability'],
            ['Community', 'AUR or another nonofficial package source'],
            ['Verified', 'Official repository metadata identifies the package'],
            [
              'Locked',
              'Reserved for provenance evidence that automatic grading does not yet assign',
            ],
          ],
        },
        {
          kind: 'steps',
          steps: [
            { text: 'Package grading. Every candidate gets a grade from the table above.' },
            { text: 'Grade check. The grade must meet minimum_grade.' },
            { text: 'AUR check. AUR packages are rejected when allow_aur is false.' },
            { text: 'Trust check. Grades below Verified are rejected when require_pgp is true.' },
            {
              text: 'License check. Licenses outside allowed_licenses are rejected when the list is set.',
            },
            { text: 'Ban check. Packages in banned_packages are always rejected.' },
          ],
        },
        {
          kind: 'commands',
          title: 'Hardened policy.toml example',
          language: 'toml',
          commands: [
            'minimum_grade = "Verified"',
            'allow_aur = false',
            'require_pgp = true',
            'allowed_licenses = ["Apache-2.0", "MIT", "BSD-3-Clause"]',
            'banned_packages = []',
          ],
        },
        {
          kind: 'commands',
          title: 'Enable the hardened AUR profile via CLI',
          commands: [
            'omg config set aur.security_profile hardened',
            'omg config set aur.secure_makepkg true',
            'omg config validate',
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'Explicit policy.toml rules are enforced against prepared Arch transactions, including transitive dependencies. Native APT, DNF, and Homebrew mutations refuse explicit policy because a precheck cannot guarantee their final transactions.',
        },
      ],
    },
    {
      id: 'precedence-and-ci',
      heading: 'Override precedence and strict CI validation',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Understanding precedence prevents surprises in automated environments. For unprivileged users, explicit OMG path overrides (OMG_CONFIG_DIR, OMG_DATA_DIR, OMG_CACHE_DIR, OMG_SOCKET_PATH, OMG_DAEMON_DATA_DIR) take priority over XDG environment variables on Linux, which in turn override platform defaults. OMG_CONFIG_DIR must be an absolute path; relative values are ignored with a warning.',
            'Root follows a strict isolation boundary: it stores data and daemon state in /var/lib/omg and caches in /var/cache/omg, ignores caller-supplied OMG storage, configuration, daemon, and socket overrides, and never imports existing user state automatically.',
          ],
        },
        {
          kind: 'table',
          title: 'Configuration precedence and validation rules',
          columns: ['Layer or rule', 'Behavior'],
          rows: [
            [
              'Unprivileged OMG_* path variables',
              'Highest path priority across supported platforms; OMG_CONFIG_DIR requires an absolute path',
            ],
            [
              'XDG_* variables (Linux and WSL)',
              'Applied when OMG_* path overrides are unset; ignored on macOS',
            ],
            [
              'Platform defaults',
              '~/.config/omg and ~/.local/share/omg on Linux/WSL; ~/Library/Application Support/omg on macOS',
            ],
            [
              'Root process boundary',
              'Uses /var/lib/omg and /var/cache/omg; ignores caller-supplied OMG_* path and socket overrides',
            ],
            [
              'Telemetry runtime env overrides',
              'OMG_TELEMETRY=0 or OMG_DISABLE_TELEMETRY=1 disables telemetry regardless of config.toml',
            ],
            [
              'File size and schema limits',
              'Files larger than 1 MiB, unknown current-schema keys, and invalid values fail validation and command loading',
            ],
          ],
        },
        {
          kind: 'commands',
          title: 'Fail-fast CI configuration gate',
          commands: [
            'OMG_CONFIG_DIR=/etc/omg-ci OMG_NO_UPDATE_CHECK=1 OMG_TELEMETRY=0 omg config validate',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'omg config validate checks both config.toml and policy.toml and exits with a nonzero status whenever syntax errors, unknown current-schema keys, invalid values, or oversized files are detected. Run it as an early CI gate before any package or runtime installation step.',
        },
      ],
    },
  ],
};
