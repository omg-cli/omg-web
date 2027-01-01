import { SECURITY_ORIGIN, SITE_HOSTNAME } from '../../../../../shared/public-site';
import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Compare OMG Security and Snyk in plain English: OMG pairs a free MIT local CLI (omg audit) with zero-signup GitHub Actions, MCP, and live CVE plus behavioral malware checks.',
      focus: [
        'Running local vulnerability, secret, license, and SBOM audits with zero account required',
        'Getting install-time CVE and behavioral malware protection before a package lands on disk',
        `Using the free OMG Security API, 14-tool MCP server, and GitHub Action on security.${SITE_HOSTNAME}`,
      ],
    },
    intermediate: {
      summary:
        'Compare install-time admission and behavioral malware detection against traditional SCA scanning, SARIF CI gates, automated remediation PRs, and team pricing.',
      focus: [
        'Catching zero-day malicious packages before a CVE ID is even assigned',
        'Zero-signup GitHub Actions gate with SARIF 2.1.0 upload and sticky PR citations',
        'One unified workflow across local CLI installs, CI/CD pipelines, and AI coding agents via MCP',
      ],
    },
    expert: {
      summary:
        'Evaluate OMG’s multi-source CVE + CISA KEV + EPSS + behavioral malware pipeline, CycloneDX SBOM export, offline Sigstore verification, and Bubblewrap AUR sandboxing.',
      focus: [
        `63-ecosystem advisory and behavioral coverage backed by security.${SITE_HOSTNAME}`,
        'Local hash-chained tamper-evident audit logs and hardened policy.toml gates',
        'When Snyk’s commercial enterprise SAST, container registry, or IaC suites fit a broader compliance program',
      ],
    },
  },
  sections: [
    {
      id: 'summary',
      heading: 'Install-time admission + open CLI vs commercial SCA platform',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Snyk is a commercial developer security platform offering SCA (Snyk Open Source), SAST (Snyk Code), container scanning, and IaC checks with free tiers limited by monthly test quotas and commercial per-developer pricing.',
            `OMG takes a developer-first, install-time approach. The open-source OMG CLI ships built-in \`omg audit\` (CVEs, secrets, licenses, CycloneDX SBOMs, and offline Sigstore verification) alongside native package and runtime management, backed by OMG Security (security.${SITE_HOSTNAME}) for live CVE advisories, behavioral malware verdicts, a 14-tool MCP server for AI coding agents, and a zero-signup GitHub Actions gate.`,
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
          title: 'OMG + OMG Security vs Snyk across scanning, malware, and developer ergonomics',
          columns: ['Dimension', 'OMG + OMG Security and Snyk'],
          rows: [
            [
              'Local CLI & install-time defense',
              'OMG screens packages at install time before they land on disk, isolates Arch AUR builds in Bubblewrap by default, and runs `omg audit` locally without requiring an account. Snyk focuses on post-install manifest scanning and PR checks.',
            ],
            [
              'Behavioral malware detection',
              `OMG Security (security.${SITE_HOSTNAME}) evaluates behavioral signals (install scripts, obfuscated payloads, typosquats, exfiltration patterns) to catch malicious npm, PyPI, and registry releases before a CVE exists.`,
            ],
            [
              'CI/CD & SARIF integration',
              'OMG Security provides a fast zero-signup GitHub Action with SARIF 2.1.0 upload, sticky PR comments, and Conventional-Commits remediation PRs. Snyk requires account tokens and enforces monthly test caps on free plans.',
            ],
            [
              'AI coding agent security (MCP)',
              `OMG Security ships a native 14-tool MCP server at security.${SITE_HOSTNAME}/mcp so coding agents check packages, lockfiles, and workflows before installing dependencies.`,
            ],
            [
              'Enterprise SAST & IaC breadth',
              'Snyk offers mature commercial SAST (Snyk Code), Terraform/Kubernetes IaC scanning, and enterprise Jira/reporting integrations for large AppSec organizations.',
            ],
          ],
        },
      ],
    },
    {
      id: 'commands',
      heading: 'Audit a project locally in seconds',
      level: 'beginner',
      blocks: [
        {
          kind: 'commands',
          title: 'Run vulnerability, secret, license, and SBOM checks with zero login',
          commands: [
            'omg audit scan --fail-on-findings',
            'omg audit sbom',
            'omg audit secrets',
            'omg audit licenses',
          ],
        },
      ],
    },
    {
      id: 'choosing',
      heading: 'When to choose OMG Security or Snyk',
      level: 'beginner',
      blocks: [
        {
          kind: 'bullets',
          items: [
            `Choose OMG and OMG Security (security.${SITE_HOSTNAME}) if you want install-time CVE and behavioral malware blocking, a free MIT local CLI, zero-signup GitHub Actions, and native MCP protection for AI coding agents.`,
            'Choose Snyk if your organization already standardizes on Snyk’s commercial SAST, IaC, and enterprise compliance dashboards.',
          ],
        },
      ],
    },
  ],
  sources: [
    { title: 'OMG CLI security model', href: '/docs/security/' },
    { title: `OMG Security Portal (security.${SITE_HOSTNAME})`, href: SECURITY_ORIGIN },
    { title: 'OMG Security GitHub Action guide', href: `${SECURITY_ORIGIN}/github-action` },
    { title: 'Snyk documentation', href: 'https://docs.snyk.io/' },
  ],
  related: ['/compare/omg-vs-socket/', '/docs/security/', '/security/', '/docs/cli/'],
};
