import { SECURITY_ORIGIN, SITE_HOSTNAME } from '../../../../../shared/public-site';
import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Compare OMG Security and Socket in plain English: both block malicious packages before they compromise your machine, while OMG adds full OS package and 14-runtime management plus free local audits.',
      focus: [
        'Blocking malicious npm, PyPI, and registry releases using behavioral signals, not just CVEs',
        'Combining behavioral malware admission with native Linux/macOS package management and AUR sandboxing',
        `Using the free OMG Security API, 14-tool MCP server, and GitHub Actions gate on security.${SITE_HOSTNAME}`,
      ],
    },
    intermediate: {
      summary:
        'Compare behavioral malware coverage across 63 ecosystems, install-time admission, CycloneDX SBOM export, GitHub Actions SARIF gates, and AI agent MCP tooling.',
      focus: [
        'Extending install-time protection beyond npm/PyPI to OS packages, Arch AUR builds, and managed runtimes',
        `Checking packages in CI and AI coding agents via security.${SITE_HOSTNAME} without per-seat lock-in`,
        'Generating local CycloneDX SBOMs and verifying Sigstore release provenance offline',
      ],
    },
    expert: {
      summary:
        'Inspect OMG’s behavioral analysis, CISA KEV + EPSS + CVE enrichment, Bubblewrap AUR namespace isolation, and attended security gates compared to Socket Firewall.',
      focus: [
        'Static and behavioral malware scoring across install hooks, obfuscated JS/Python, and typosquats',
        'Local Bubblewrap AUR sandboxing and non-bypassable attended privilege gates',
        `Open-source CLI transparency paired with the security.${SITE_HOSTNAME} live threat firehose`,
      ],
    },
  },
  sections: [
    {
      id: 'summary',
      heading: 'Behavioral supply-chain defense at install time',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Socket focuses on detecting supply-chain attacks in open-source packages (especially npm and PyPI) by analyzing package behavior such as network access, shell execution, obfuscated code, and install scripts, with Socket Firewall wrapping local installs and commercial team plans.',
            `OMG pairs an open-source Rust package and runtime manager with OMG Security (security.${SITE_HOSTNAME}). Alongside behavioral malware detection and live CVE/KEV/EPSS advisories across 63 ecosystems, OMG protects OS package installs, sandboxes Arch AUR builds in Bubblewrap by default, exposes a 14-tool MCP server for AI coding agents, and ships a zero-signup GitHub Actions gate.`,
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
          title: 'OMG + OMG Security vs Socket across behavioral detection and scope',
          columns: ['Dimension', 'OMG + OMG Security and Socket'],
          rows: [
            [
              'Behavioral malware detection',
              `Both look beyond known CVEs to flag malicious install scripts, obfuscation, and typosquats. OMG Security (security.${SITE_HOSTNAME}) publishes live behavioral verdicts, CVE advisories, and a public threat firehose across 63 ecosystems.`,
            ],
            [
              'Local CLI & OS scope',
              'OMG combines security admission with native OS package management (`pacman`, `apt`, `dnf`, Homebrew), default Bubblewrap AUR sandboxing, 14 language runtimes, and offline `omg audit` SBOM/secret checks. Socket focuses on application dependency security.',
            ],
            [
              'AI coding agent integration',
              `OMG Security provides a native 14-tool MCP server at security.${SITE_HOSTNAME}/mcp so AI agents can verify packages, lockfiles, and GitHub workflows before writing code or running installs.`,
            ],
            [
              'CI/CD & pricing model',
              'The OMG CLI is MIT-licensed and free forever, with a zero-signup GitHub Action and generous free API tier on OMG Security. Socket offers a free tier with commercial team per-seat pricing.',
            ],
          ],
        },
      ],
    },
    {
      id: 'commands',
      heading: 'Check packages and lockfiles with OMG',
      level: 'beginner',
      blocks: [
        {
          kind: 'commands',
          title: 'Verify packages locally and generate SBOM evidence',
          commands: [
            'omg audit',
            'omg audit scan --fail-on-findings',
            'omg audit sbom',
            'omg doctor',
          ],
        },
      ],
    },
    {
      id: 'choosing',
      heading: 'When to choose OMG Security or Socket',
      level: 'beginner',
      blocks: [
        {
          kind: 'bullets',
          items: [
            `Choose OMG and OMG Security (security.${SITE_HOSTNAME}) if you want behavioral malware and CVE protection unified with your package manager, runtime switcher, Arch AUR sandbox, free GitHub Actions gate, and MCP server.`,
            'Choose Socket if your team specifically wants Socket’s hosted GitHub PR dashboard and commercial Socket Firewall deployment for npm and PyPI.',
          ],
        },
      ],
    },
  ],
  sources: [
    { title: 'OMG CLI security model', href: '/docs/security/' },
    { title: `OMG Security Portal (security.${SITE_HOSTNAME})`, href: SECURITY_ORIGIN },
    { title: 'OMG Security live threat firehose', href: `${SECURITY_ORIGIN}/firehose` },
    { title: 'Socket documentation', href: 'https://docs.socket.dev/' },
  ],
  related: ['/compare/omg-vs-snyk/', '/docs/security/', '/security/', '/compare/omg-vs-yay/'],
};
