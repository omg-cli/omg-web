import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Choose between OMG and Nix in plain English: pick OMG for fast daily package installs and runtime pins without learning a new language, or Nix for hermetic flake builds.',
      focus: [
        'Why OMG keeps your existing Linux or macOS package manager and adds omg.lock drift checks',
        'When Nix flakes and /nix/store isolation are worth their steeper learning curve',
        'Getting reproducible project runtimes in minutes using standard .nvmrc and .python-version files',
      ],
    },
    intermediate: {
      summary:
        'Compare omg.lock environment capture and drift checks against Nix flakes, native OS package delegation vs /nix/store closures, and team onboarding speed.',
      focus: [
        'Native pacman, APT, DNF, and Homebrew integration vs purely functional /nix/store derivations',
        'Standard repository version files vs Nix expression language and flake.lock maintenance',
        'Built-in install-time CVE screening, secret scans, and CycloneDX SBOM export',
      ],
    },
    expert: {
      summary:
        'Evaluate hermetic closure reproducibility against native OS package boundaries, Bubblewrap AUR isolation, Sigstore provenance verification, and CI portability.',
      focus: [
        'Exact scope of omg env capture and omg env check on Arch, Debian, and Ubuntu',
        'Where Nix provides stronger bit-for-bit build reproducibility across C/system libraries',
        'Pairing OMG with containers (omg container init) when full filesystem hermeticity is required',
      ],
    },
  },
  sections: [
    {
      id: 'summary',
      heading: 'Pragmatic native workflow vs purely functional closures',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Nix is a purely functional package manager and build system that installs isolated package graphs into `/nix/store`. With Nix flakes and NixOS, teams can pin exact system library closures across machines at the cost of learning the Nix language and maintaining Nix expressions.',
            'OMG takes a pragmatic native-first approach. It delegates system packages to your operating system manager (`pacman`, `apt`, `dnf`, or Homebrew), activates 14 language runtimes directly on `PATH` from standard version files, records drift in `omg.lock`, and runs install-time CVE and behavioral security checks.',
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
          title: 'OMG vs Nix across reproducibility, ergonomics, and security',
          columns: ['Dimension', 'OMG and Nix'],
          rows: [
            [
              'Learning curve',
              'OMG uses familiar package commands (`omg install`, `omg use`) and standard version files (`.nvmrc`, `.python-version`, `.tool-versions`). Nix requires learning the Nix expression language, flakes, and store concepts.',
            ],
            [
              'System package model',
              'OMG delegates to your OS package manager (`pacman`, `apt`, `dnf`, Homebrew) so system databases stay clean. Nix builds and links isolated closures inside `/nix/store`.',
            ],
            [
              'Reproducibility model',
              'OMG captures selected runtimes and explicitly installed package names in `omg.lock` (Arch, Debian, Ubuntu) and checks drift with `omg env check`. Nix provides deeper cryptographic closure pinning across transitive C libraries.',
            ],
            [
              'Install-time security & SBOMs',
              'OMG ships built-in `omg audit` for CVEs, secrets, licenses, CycloneDX SBOMs, Sigstore verification, and Arch Bubblewrap AUR sandboxing. Nix focuses on build purity rather than vulnerability admission.',
            ],
            [
              'Team onboarding',
              'New contributors can run `omg use` and `omg env check` in under a minute without rewriting existing Dockerfiles, npm lockfiles, or Cargo manifests.',
            ],
          ],
        },
      ],
    },
    {
      id: 'workflow',
      heading: 'Capture and verify environment drift with OMG',
      level: 'beginner',
      blocks: [
        {
          kind: 'commands',
          title: 'Lightweight environment lockfiles on Arch, Debian, and Ubuntu',
          commands: ['omg use node 22', 'omg use python 3.13', 'omg env capture', 'omg env check'],
        },
      ],
    },
    {
      id: 'choosing',
      heading: 'When to choose OMG or Nix',
      level: 'beginner',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Choose OMG if you want fast team onboarding, standard version-file compatibility, native OS package management, and built-in CVE and behavioral security checks.',
            'Choose Nix if you require bit-for-bit hermetic builds across every transitive C library or manage entire fleets declaratively with NixOS.',
            'Use both when Nix builds your release artifacts and OMG manages everyday local runtimes, tasks, and security audits.',
          ],
        },
      ],
    },
  ],
  sources: [
    { title: 'OMG environment lockfile guide', href: '/docs/environments/' },
    { title: 'OMG reproducible dev environments', href: '/guides/reproducible-dev-environments/' },
    { title: 'Nix reference manual', href: 'https://nix.dev/manual/nix/stable/' },
  ],
  related: [
    '/guides/reproducible-dev-environments/',
    '/compare/omg-vs-mise/',
    '/docs/environments/',
    '/docs/containers/',
  ],
};
