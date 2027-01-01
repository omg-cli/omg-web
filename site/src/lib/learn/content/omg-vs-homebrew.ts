import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Understand how OMG works with Homebrew on macOS and native managers on Linux: keep Homebrew for macOS packages and Casks while gaining one cross-platform CLI and runtime manager.',
      focus: [
        'Why OMG delegates to Homebrew on Apple Silicon macOS instead of replacing it',
        'Why OMG uses native pacman, APT, and DNF on Linux instead of a second Linuxbrew prefix',
        'Adding per-project language version switching (.nvmrc, .python-version) and security audits',
      ],
    },
    intermediate: {
      summary:
        'Compare macOS and Linux developer onboarding, per-project runtime isolation vs global brew formulas, and install-time CVE screening.',
      focus: [
        'Preventing global Homebrew formula upgrades from breaking pinned project Node or Python versions',
        'Sharing the same omg install and omg use commands across MacBooks and Linux/WSL2 machines',
        'Running omg audit for SBOMs, secret scanning, and CVE admission checks',
      ],
    },
    expert: {
      summary:
        'Review OMG’s backend delegation model on macOS and Linux, zero-shim runtime PATH isolation, and supply-chain security gates.',
      focus: [
        'Delegated Homebrew execution on Apple Silicon vs native libalpm/APT/DNF on Linux',
        'Zero-shim per-directory runtime activation vs global /opt/homebrew/bin symlinks',
        'Combining Homebrew formulas with omg audit slsa and live advisory checks',
      ],
    },
  },
  sections: [
    {
      id: 'summary',
      heading: 'Delegation on macOS, native backends on Linux',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Homebrew is the standard package manager for macOS and also offers Linuxbrew for Linux. On macOS, Homebrew manages command-line formulas and GUI applications (Casks).',
            'OMG does not replace Homebrew on Apple Silicon macOS. Instead, OMG delegates macOS system package commands to Homebrew, while on Linux it delegates to each distribution’s native manager (`pacman`, `apt`, or `dnf`) so your OS package database stays authoritative. On top of both, OMG adds zero-shim per-project language runtimes and install-time CVE and behavioral security checks.',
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
          title: 'OMG vs Homebrew for macOS and Linux developer workstations',
          columns: ['Dimension', 'OMG and Homebrew'],
          rows: [
            [
              'macOS system packages',
              'Homebrew is the native macOS formula and Cask manager. On Apple Silicon macOS, OMG delegates system package commands to Homebrew so existing formulas stay intact.',
            ],
            [
              'Linux system packages',
              'OMG uses native pacman/AUR, APT, and DNF directly. Homebrew on Linux installs a separate Linuxbrew prefix under `/home/linuxbrew/.linuxbrew`.',
            ],
            [
              'Per-project language versions',
              'OMG switches runtimes automatically per directory using `.nvmrc`, `.python-version`, `.tool-versions`, and `rust-toolchain.toml`. Homebrew links global formula versions (`node@22`, `python@3.13`).',
            ],
            [
              'Install-time security & SBOMs',
              'OMG adds live CVE and behavioral admission, `omg audit`, secret scans, and CycloneDX SBOMs. Homebrew verifies bottle checksums without an integrated CVE admission gate.',
            ],
            [
              'GUI macOS apps (Casks)',
              'Homebrew provides first-class GUI Casks (`brew install --cask`). Continue using Homebrew directly for macOS GUI applications.',
            ],
          ],
        },
      ],
    },
    {
      id: 'workflow',
      heading: 'Use OMG and Homebrew together on macOS',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'On Apple Silicon macOS, keep Homebrew for GUI Casks and system libraries while using OMG for consistent cross-platform commands, project runtime pins, and security audits.',
          ],
        },
        {
          kind: 'commands',
          title: 'Cross-platform workflow on macOS and Linux',
          commands: ['omg install ripgrep', 'omg use node 22', 'omg use python 3.13', 'omg audit'],
        },
      ],
    },
    {
      id: 'choosing',
      heading: 'When to use OMG alongside Homebrew',
      level: 'beginner',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Use OMG alongside Homebrew if your team works across both Apple Silicon Macs and Linux or WSL2 machines and wants one command vocabulary.',
            'Use OMG if global `brew upgrade` runs have broken project-specific Node, Python, or Go versions and you want automatic per-directory runtime pins.',
            'Keep using Homebrew directly for macOS GUI Casks and macOS-only formula taps.',
          ],
        },
      ],
    },
  ],
  sources: [
    { title: 'OMG package installation guide', href: '/docs/packages/' },
    { title: 'OMG runtime management guide', href: '/docs/runtimes/' },
    { title: 'Homebrew documentation', href: 'https://docs.brew.sh/' },
  ],
  related: ['/docs/packages/', '/docs/installation/', '/compare/omg-vs-mise/', '/runtimes/'],
};
