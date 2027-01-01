import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Choose between OMG and paru in plain English: pick OMG for default Bubblewrap AUR sandboxing plus runtimes in one CLI, or paru for a classic Arch-only AUR helper.',
      focus: [
        'How OMG isolates untrusted AUR builds from $HOME and SSH keys out of the box',
        'Why paru remains popular for Arch power users who want clean chroot builds and interactive review',
        'Using one CLI across Arch packages, AUR builds, and 14 language runtimes',
      ],
    },
    intermediate: {
      summary:
        'Compare Arch ALPM bindings, AUR review and caching workflows, attended security gates, and moving projects between Arch, Debian/Ubuntu, Fedora, and macOS.',
      focus: [
        'Default unprivileged Bubblewrap isolation vs opt-in clean chroot builds',
        'Non-bypassable attended prompts for install hooks, setuid binaries, and file capabilities',
        'Managing system packages and project runtimes without juggling separate tools',
      ],
    },
    expert: {
      summary:
        'Review OMG’s pure-Rust PKGBUILD metadata parser, Bubblewrap namespace flags, privilege separation boundary, and install-time advisory screening.',
      focus: [
        'Unprivileged bwrap flags (--clearenv, --unshare-pid, --new-session, read-only system mounts)',
        'Rust PKGBUILD parsing with 1MB input cap and O_NOFOLLOW protection',
        'Privilege separation: root elevation only for the sealed libalpm/pacman transaction',
      ],
    },
  },
  sections: [
    {
      id: 'summary',
      heading: 'Two Rust Arch tools with different security defaults',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'paru is a widely used Arch Linux AUR helper written in Rust. It wraps `pacman` and `makepkg`, adds interactive PKGBUILD review, and supports clean chroot builds when configured with `--chroot`.',
            'OMG is also written in Rust and integrates with `libalpm` on Arch Linux, but it isolates AUR builds inside an unprivileged Bubblewrap (`bwrap`) sandbox by default without requiring root chroot setup. OMG also spans Debian/Ubuntu APT, Fedora DNF, macOS Homebrew, 14 language runtimes, and install-time CVE and behavioral admission.',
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
          title: 'OMG vs paru for Arch Linux package and AUR workflows',
          columns: ['Dimension', 'OMG and paru'],
          rows: [
            [
              'Default AUR build isolation',
              'OMG isolates AUR builds in an unprivileged Bubblewrap (`bwrap`) sandbox by default with no `$HOME` or SSH key access. paru runs host `makepkg` by default and supports clean chroot builds via `--chroot`.',
            ],
            [
              'Attended security gates',
              'OMG halts for attended confirmation on install hooks, setuid/setgid files, and file capabilities (`--yes` cannot bypass). paru provides interactive PKGBUILD diff review before building.',
            ],
            [
              'PKGBUILD metadata parsing',
              'OMG parses PKGBUILD metadata in Rust with a 1MB input limit and `O_NOFOLLOW` protection. paru reads `.SRCINFO` and PKGBUILD files via Rust and `makepkg`.',
            ],
            [
              'Security & SBOM auditing',
              'OMG includes `omg audit` for CVEs, secrets, licenses, and CycloneDX SBOMs. paru focuses on Arch package management without a multi-ecosystem vulnerability scanner.',
            ],
            [
              'Multi-distro & runtimes',
              'OMG spans Arch, Debian/Ubuntu, Fedora, macOS Homebrew, 14 language runtimes, and 54 CLI tools. paru targets Arch Linux and Arch derivatives.',
            ],
          ],
        },
      ],
    },
    {
      id: 'try-safely',
      heading: 'Preview OMG alongside paru',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'OMG reads your existing Arch ALPM database directly, so you can search, inspect, and dry-run installs without removing paru or touching pacman configuration.',
          ],
        },
        {
          kind: 'commands',
          title: 'Read-only Arch inspection with OMG',
          commands: [
            'omg search ripgrep',
            'omg info ripgrep',
            'omg install --dry-run ripgrep',
            'omg doctor',
          ],
        },
      ],
    },
    {
      id: 'choosing',
      heading: 'When to choose OMG or paru',
      level: 'beginner',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Choose OMG if you want unprivileged Bubblewrap AUR sandboxing enabled by default and attended security gates on dangerous archive hooks.',
            'Choose OMG if you want one tool for Arch packages, language runtimes, `omg.lock` environment checks, and security audits across Linux and macOS.',
            'Choose paru if you prefer paru’s interactive paging/review flow, local repo mode, or devtools `--chroot` builds on Arch-only machines.',
          ],
        },
      ],
    },
  ],
  sources: [
    { title: 'OMG security model and AUR sandbox', href: '/docs/security/' },
    { title: 'OMG architecture and libalpm backend', href: '/docs/architecture/' },
    { title: 'paru repository and documentation', href: 'https://github.com/Morganamilo/paru' },
    { title: 'Bubblewrap sandbox project', href: 'https://github.com/containers/bubblewrap' },
  ],
  related: [
    '/compare/omg-vs-yay/',
    '/guides/migrate-from-yay/',
    '/docs/security/',
    '/docs/packages/',
  ],
};
