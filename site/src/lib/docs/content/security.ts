/**
 * Curated security handbook. Reviewed against the omg-cli/omg implementation and
 * docs/security.md at the commit recorded in the topic registry.
 */
import { SITE_HOSTNAME } from '../../../../../shared/public-site';
import type { DocsTopic } from '../topic';
import { docsTopicMeta } from '../topics';

export const securityTopic: DocsTopic = {
  ...docsTopicMeta('security'),
  tracks: {
    beginner: {
      summary:
        'Understand how OMG screens every package before it lands on your machine, how to read audit checks, and why --yes never overrides a security warning.',
      focus: [
        'Automatic pre-install CVE and behavioral checks before anything installs',
        'Checking single packages with omg audit check and hosts with omg audit scan',
        'Package security grades and why --yes never skips security prompts',
      ],
    },
    intermediate: {
      summary:
        'Go deeper into live /v2/packages/assess/local admission with OSV fallback, CycloneDX SBOM exports, repository secret scanning, and opt-in telemetry controls.',
      focus: [
        'Live admission coverage across Arch, Debian/Ubuntu, Fedora, Homebrew, tools, and runtimes',
        'CycloneDX 1.5 SBOM generation and SOC 2 evidence exports',
        'Project secret scanning and privacy controls including omg privacy opt-out',
      ],
    },
    expert: {
      summary:
        'Lock down workstations and CI with hardened policy.toml and AUR profiles, offline Sigstore bundle verification, hash-chained audit logs, and strict supply-chain gates.',
      focus: [
        'Hardened policy.toml rules and aur.security_profile = "hardened"',
        'Sigstore/Rekor verification with --certificate-identity, --certificate-oidc-issuer, and --bundle',
        'Tamper-evident audit logs, Arch license policy checks, and CI supply-chain enforcement',
      ],
    },
  },
  sections: [
    {
      id: 'automatic-protection',
      heading: 'How OMG protects you automatically',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Every time you install a system package, language runtime, or developer tool with OMG, the CLI checks the exact candidate version before anything is written to your machine. It looks up known vulnerabilities (CVEs) and live behavioral detections so risky releases are caught before installation rather than discovered days later.',
            'You can inspect a single candidate ahead of time with omg audit check, or review everything already installed on your machine with omg audit scan. Both commands explain what was checked, what advisory source answered, and whether any findings need attention.',
          ],
        },
        {
          kind: 'commands',
          title: 'Everyday security checks',
          commands: ['omg audit check npm lodash 4.17.21', 'omg audit scan', 'omg audit eol'],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'Passing --yes never skips a security warning or unknown-coverage gate. When OMG finds a known vulnerability or cannot verify coverage for a candidate version, it requires an explicit confirmation in an interactive foreground terminal.',
        },
      ],
    },
    {
      id: 'grades',
      heading: 'Security grades',
      level: 'beginner',
      blocks: [
        {
          kind: 'table',
          title: 'How OMG classifies packages',
          columns: ['Grade', 'Classification'],
          rows: [
            ['Locked', 'Reserved for provenance evidence. Automatic grading does not assign it'],
            ['Verified', 'Official repository metadata identifies the package'],
            ['Community', 'AUR and other nonofficial package sources'],
            ['Risk', 'The configured vulnerability scanner found a known vulnerability'],
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'The grade order is Risk, Community, Verified, then Locked. Current automatic grading returns Risk, Community, or Verified. A package name alone never grants Locked status.',
        },
      ],
    },
    {
      id: 'scanning',
      heading: 'Live admission and vulnerability scanning',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            `In v0.2.1, omg audit scan prefers a running omgd and falls back to direct package-backend scanning when the daemon is unavailable. It combines native distribution advisories (Arch, Fedora DNF, Debian/Ubuntu OSV) with live behavioral and advisory checks via security.${SITE_HOSTNAME}. A scan with no findings is not proof that every package is safe. Findings are reported without failing by default; use omg audit scan --fail-on-findings for a nonzero exit when vulnerabilities are found.`,
            'Before installing packages, runtimes, or developer tools, OMG screens candidate versions through live advisory and behavioral admission (/v2/packages/assess/local with OSV fallback) across Arch, Debian/Ubuntu (including simulated APT transitive dependencies), Fedora, Homebrew, managed runtimes, and pinned RubyGems tools. Findings or unknown coverage require explicit foreground-terminal confirmation; --yes never bypasses security findings or unknown coverage. Run omg audit check <ecosystem> <name> <version> to inspect a single candidate ahead of time.',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: `Live advisory freshness, zero-storage YARA-X firehose telemetry, and public SLA checks are published continuously at security.${SITE_HOSTNAME}/status and security.${SITE_HOSTNAME}/detections.`,
        },
        {
          kind: 'commands',
          title: 'Scan and report',
          commands: [
            'omg audit',
            'omg audit check npm lodash 4.17.21',
            'omg audit scan --fail-on-findings',
            'omg audit log --severity error',
            'omg audit eol',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'OSV requests use the shared HTTP client with a five-second connection timeout and a fifteen-second total timeout. The vulnerability scanner does not retry a failed request.',
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'For CI, distinguish a completed scan with findings from a scanner failure. --fail-on-findings makes findings fail the command; inventory or advisory errors also fail rather than becoming an empty successful scan. Review the reported coverage and advisory source.',
        },
      ],
    },
    {
      id: 'sbom',
      heading: 'SBOM generation and compliance',
      level: 'intermediate',
      blocks: [
        {
          kind: 'commands',
          title: 'Generate and export evidence',
          commands: [
            'omg audit sbom -o sbom.json',
            'omg audit log --export audit.csv',
            'omg audit export --framework soc2 --output ./audit-evidence',
            'omg enterprise audit-export --framework soc2 --period 2026-Q1',
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'In v0.2.1, the CLI writes a CycloneDX 1.5 system-package SBOM on Arch, Debian, Ubuntu, and Fedora when inventory and advisory data are available; Homebrew is unsupported. The SBOM contains installed package identities and matched findings, not application dependency graphs. An inventory or advisory failure stops default generation. If the installed inventory changes during collection, generation also fails rather than combining inconsistent snapshots.',
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'omg audit export --framework soc2 writes an audit log, vulnerability scan, SBOM, and policy snapshot on a supported backend. Failure to collect a required component stops the export. Other accepted framework names return an unimplemented error. --period is metadata, not a time-range filter. The separate enterprise audit-export writes a generic inventory bundle for its accepted framework labels. These plaintext files are evidence to review, not compliance certification.',
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'Use omg audit sbom --inventory-only -o inventory.json when you need package inventory without advisory matching. v0.2.1 labels that omission in the SBOM; the result cannot be read as a clean vulnerability scan. Inventory failures still stop generation. The default command requires advisory matching.',
        },
      ],
    },
    {
      id: 'secrets',
      heading: 'Secret scanning',
      level: 'intermediate',
      blocks: [
        {
          kind: 'table',
          title: 'Detected credential families',
          columns: ['Credential type', 'Severity'],
          rows: [
            ['AWS access and secret keys', 'Critical'],
            ['GitHub and GitLab tokens', 'Critical'],
            ['Private keys', 'Critical'],
            ['Stripe live keys', 'Critical'],
            ['Slack tokens and Google API keys', 'High'],
            ['NPM tokens', 'High'],
            ['JWT and generic API keys or passwords', 'Medium'],
          ],
        },
        {
          kind: 'commands',
          title: 'Scan a project',
          commands: ['omg audit secrets', 'omg audit secrets -p /path/to/project'],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'The scanner skips placeholder-shaped values such as your_api_key_here, example_token, and template variables. Markdown and text files are still scanned, so realistic example credentials can trigger findings.',
        },
      ],
    },
    {
      id: 'telemetry',
      heading: 'Privacy and opt-in telemetry',
      level: 'intermediate',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Runtime telemetry is disabled by default and activates only after you explicitly enable it.',
            'Installer tracking asks for consent, defaults to no, and can be skipped permanently with OMG_NO_TELEMETRY=1.',
            'At runtime, OMG_TELEMETRY=0 or OMG_DISABLE_TELEMETRY=1 also disables collection.',
            'Collected telemetry never includes package names, search queries, file paths, arguments, or error output.',
            'Events are queued locally in your data directory and sent only over HTTPS, and network failures never fail the command you ran.',
          ],
        },
        {
          kind: 'commands',
          title: 'Manage telemetry and export local data',
          commands: ['omg privacy status', 'omg privacy opt-out', 'omg privacy export'],
        },
      ],
    },
    {
      id: 'policy',
      heading: 'Hardened policy and AUR isolation',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'On Arch, OMG checks policy.toml against the prepared ALPM transaction, including dependencies. It rejects candidates below minimum_grade, disallowed AUR sources, packages below Verified when require_pgp is true, licenses outside allowed_licenses, and banned_packages. Native APT, DNF, and Homebrew installs and upgrades refuse an explicit policy because a separate precheck cannot guarantee their final transactions.',
            'Pair policy.toml with aur.security_profile = "hardened" in config.toml when AUR builds are enabled on Arch. The hardened profile enforces stricter AUR build isolation and verification controls alongside sandboxed bubblewrap builds and mandatory PKGBUILD review.',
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
          title: 'Enable hardened AUR profile and inspect active policy',
          commands: [
            'omg config set aur.security_profile hardened',
            'omg config validate',
            'omg audit policy',
          ],
        },
      ],
    },
    {
      id: 'verification',
      heading: 'Artifact signature verification',
      level: 'expert',
      blocks: [
        {
          kind: 'diagram',
          diagram: {
            title: 'How an artifact signature is checked',
            caption:
              'A successful check ties the file you hold to the signing identity you specified. It is not a build-level or safety verdict.',
            nodes: [
              { id: 'artifact', label: 'Downloaded artifact', detail: 'the file you hold' },
              { id: 'identity', label: 'Expected identity', detail: 'email or OIDC URI' },
              { id: 'digest', label: 'SHA-256 digest', detail: 'computed locally' },
              { id: 'rekor', label: 'Rekor SET', detail: 'signed entry timestamp' },
              { id: 'fulcio', label: 'Fulcio certificate', detail: 'chain checked' },
              {
                id: 'verified',
                label: 'Signature verified',
                detail: 'identity is bound',
                tone: 'signal',
              },
              {
                id: 'limits',
                label: 'Not a SLSA level',
                detail: 'nor proof of safety',
                tone: 'muted',
              },
            ],
            edges: [
              { from: 'artifact', to: 'digest' },
              { from: 'digest', to: 'rekor' },
              { from: 'rekor', to: 'fulcio' },
              { from: 'fulcio', to: 'verified' },
              { from: 'identity', to: 'verified', label: 'must match' },
              { from: 'verified', to: 'limits', label: 'with limits', dashed: true },
            ],
          },
        },
        {
          kind: 'bullets',
          items: [
            'Runtime installers and self-update compare downloaded bytes with the expected SHA-256 digest when that digest is available.',
            'AUR key preparation invokes gpg to inspect and import keys required by a build.',
            'omg audit slsa verifies a Sigstore hashedrekord artifact signature and Rekor signed entry timestamp (SET) against the pinned log key, or verifies an offline Sigstore bundle (such as omg-release.sigstore.json) when --bundle <PATH> is provided.',
            'Supply both an independently trusted publisher email or OIDC URI with --certificate-identity and the expected OIDC issuer with --certificate-oidc-issuer. Both options are required; choosing an identity from the untrusted artifact itself does not establish trust.',
            'The current hashedrekord check does not establish build provenance or assign a SLSA level. It is a standalone audit and does not gate installation.',
          ],
        },
        {
          kind: 'commands',
          title: 'Verify a downloaded artifact online or with an offline bundle',
          commands: [
            'omg audit slsa artifacts/package.pkg.tar.zst --certificate-identity "$EXPECTED_SIGNER_IDENTITY" --certificate-oidc-issuer "$EXPECTED_OIDC_ISSUER"',
            'omg audit slsa artifacts/omg-v0.2.1-x86_64-linux-arch.tar.gz --bundle omg-release.sigstore.json --certificate-identity "$EXPECTED_SIGNER_IDENTITY" --certificate-oidc-issuer "https://token.actions.githubusercontent.com"',
          ],
        },
      ],
    },
    {
      id: 'licenses',
      heading: 'License review, fixes, and supply-chain CI enforcement',
      level: 'expert',
      blocks: [
        {
          kind: 'commands',
          title: 'Review licenses and enforce supply-chain gates',
          commands: [
            'omg audit licenses',
            'omg audit licenses --check-policy',
            'omg audit fix --dry-run',
            'omg audit scan --fail-on-findings',
            'omg audit sbom -o sbom.json',
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'The installed-package license report and automatic vulnerability fix require the Arch backend. On Debian, Ubuntu, Fedora, and macOS they return an unsupported-backend error. In v0.2.1, --check-policy evaluates the complete installed Arch inventory and exits nonzero on violations, even when --filter narrows the displayed report. A successful check only establishes that the configured local license restrictions were satisfied. omg audit fix upgrades affected Arch packages when updates are available; review the dry run first.',
            'For supply-chain CI enforcement, combine omg config validate, omg audit scan --fail-on-findings, omg audit secrets -p ., and omg audit sbom -o sbom.json (plus omg audit licenses --check-policy on Arch runners). Any collection error or policy violation exits nonzero rather than producing a silent pass.',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'For machine-readable license output, use omg audit licenses --format json or --format csv. Add --check-policy when the command must also enforce the configured allowed-license list. Review the full policy before relying on the exit status.',
        },
      ],
    },
    {
      id: 'audit-log',
      heading: 'Tamper-evident audit log',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Package changes, security scan summaries, policy rejections, and daemon lifecycle events are appended to audit/audit.jsonl under the OMG data directory. Editing a retained entry breaks its hash chain. The local chain cannot prove that an attacker with filesystem access did not delete or truncate entries.',
          ],
        },
        {
          kind: 'commands',
          title: 'Review and verify local chain integrity',
          commands: ['omg audit log --limit 50', 'omg audit verify'],
        },
        {
          kind: 'commands',
          title: 'How each entry is linked',
          commands: [
            '# entry N carries both the previous entry hash and its own:',
            '#   "prev_hash": hash(entry N-1)',
            '#   "hash":      sha256(canonical fields + prev_hash)',
            '',
            '# Writers read the last hash under a lock, so two concurrent processes',
            '# cannot fork the chain, and a writer that starts after another one has',
            '# appended keeps the linkage correct instead of reusing a stale value.',
            '',
            '# verify recomputes the linkage and reports the first entry that does not match',
            'omg audit verify',
          ],
        },
        {
          kind: 'note',
          tone: 'warning',
          text: 'Chain verification checks internal consistency, not authorship or completeness. Anyone who can rewrite the file can recompute the chain, so treat it as local tamper evidence rather than an independently anchored record.',
        },
      ],
    },
  ],
};
