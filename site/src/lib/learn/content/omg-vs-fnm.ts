import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Pick between OMG and fnm in plain English: stay with fnm for a fast Node-only manager on native Windows, or choose OMG for Node plus 13 other runtimes and OS packages.',
      focus: [
        'Why both fnm and OMG avoid slow shell startup compared to classic nvm',
        'How OMG reuses your existing .node-version and .nvmrc files without extra setup',
        'When fnm is the better fit (native Windows outside WSL2 or Node-only workflows)',
      ],
    },
    intermediate: {
      summary:
        'Compare day-to-day Node.js switching, multi-language repositories, environment lockfiles, and install-time security checks across Linux, WSL2, and Apple Silicon macOS.',
      focus: [
        'Version-file precedence across .node-version, .nvmrc, .tool-versions, and package.json',
        'Replacing fnm + pyenv + rustup + brew/apt with one unified CLI and task runner',
        'Keeping npm, pnpm, and Bun lockfiles owned by their native package managers',
      ],
    },
    expert: {
      summary:
        'Inspect OMG’s pure-Rust Node.js pipeline, in-memory SHASUMS256.txt verification, zero-shim PATH activation, and install-time CVE and behavioral admission.',
      focus: [
        'Direct PATH prepending on directory entry without shim wrapper processes',
        'SHA-256 verification before disk writes and atomic version staging',
        'Pairing omg use with omg audit for SBOMs, secret scans, and CVE admission',
      ],
    },
  },
  sections: [
    {
      id: 'summary',
      heading: 'Two fast Rust tools with different scopes',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'fnm (Fast Node Manager) is a single-purpose Node.js version manager written in Rust. It is fast, reads `.node-version` and `.nvmrc`, and supports Linux, macOS, and native Windows.',
            'OMG is also written in Rust and uses zero-shim PATH activation, but covers a wider developer surface. Alongside Node.js, OMG manages 13 other language runtimes (Python, Go, Rust, Bun, Deno, Ruby, Java, Zig, .NET, Erlang, PHP, Swift, and Pi), delegates system packages to your OS manager (`pacman`, `apt`, `dnf`, or Homebrew), and runs install-time CVE and behavioral security checks.',
          ],
        },
      ],
    },
    {
      id: 'comparison',
      heading: 'Direct technical comparison',
      level: 'intermediate',
      blocks: [
        {
          kind: 'table',
          title: 'OMG vs fnm across architecture, platforms, and workflow scope',
          columns: ['Dimension', 'OMG and fnm'],
          rows: [
            [
              'Implementation',
              'Both are compiled Rust binaries. OMG verifies Node.js downloads in pure Rust against official SHA-256 manifests before writing to disk.',
            ],
            [
              'Activation model',
              'Both use shell hooks that update PATH directly without shim wrapper processes.',
            ],
            [
              'Supported version files',
              'OMG reads `.node-version`, `.nvmrc`, `.tool-versions`, and `package.json`. fnm reads `.node-version`, `.nvmrc`, and optional `package.json` engines.',
            ],
            [
              'Language scope',
              'OMG manages Node.js plus 13 additional runtimes (Python, Go, Rust, Bun, Deno, Ruby, Java, Zig, .NET, Erlang, PHP, Swift, and Pi). fnm focuses strictly on Node.js.',
            ],
            [
              'System packages & security',
              'OMG wraps pacman/AUR, APT, DNF, and Homebrew and includes `omg audit`, SBOM export, and install-time CVE admission. fnm has no OS package or vulnerability auditing scope.',
            ],
            [
              'Platform support',
              'OMG supports x86_64 Linux, WSL2, and Apple Silicon macOS (no native Windows). fnm supports Linux, macOS, and native Windows.',
            ],
          ],
        },
      ],
    },
    {
      id: 'try-alongside',
      heading: 'Test OMG in an existing fnm repository',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'You do not have to uninstall fnm before trying OMG. Run `omg use node` inside a repository that already has `.node-version` or `.nvmrc` and verify the resolved binary path.',
          ],
        },
        {
          kind: 'commands',
          title: 'Verify Node.js resolution without removing fnm',
          commands: ['omg use node', 'omg which node', 'node --version', 'omg doctor'],
        },
      ],
    },
    {
      id: 'choosing',
      heading: 'When to choose OMG or fnm',
      level: 'beginner',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Choose OMG if your repositories mix Node.js with Python, Go, Rust, or other runtimes and you want one CLI across runtimes and OS packages.',
            'Choose OMG if you want install-time CVE checks, `omg audit` SBOM generation, and `omg.lock` environment drift detection.',
            'Choose fnm if you need native Windows support outside WSL2 or only want a minimal Node.js-only version switcher.',
          ],
        },
      ],
    },
  ],
  sources: [
    { title: 'OMG Node.js runtime guide', href: '/runtimes/node/' },
    { title: 'OMG runtime pin precedence', href: '/docs/runtimes/' },
    { title: 'fnm repository and documentation', href: 'https://github.com/Schniz/fnm' },
  ],
  related: [
    '/runtimes/node/',
    '/compare/omg-vs-nvm/',
    '/compare/omg-vs-volta/',
    '/compare/omg-vs-mise/',
  ],
};
