import { SITE_HOSTNAME } from '../../../shared/public-site';

interface ReleaseNote {
  readonly version: string;
  readonly date: string;
  readonly title: string;
  readonly changes: ReadonlyArray<string>;
}

/** Reviewed summaries of published OMG releases, newest first. */
export const RELEASE_NOTES: ReadonlyArray<ReleaseNote> = [
  {
    version: 'v0.2.1',
    date: '2026-12-04',
    title: `Live RubyGems admission & ${SITE_HOSTNAME} migration`,
    changes: [
      'Protect pinned RubyGems tool installs with live version admission before execution.',
      `Update website, installer, and AI endpoint links across the CLI and docs to ${SITE_HOSTNAME}.`,
      'Ship Sigstore build provenance bundles (omg-release.sigstore.json) across Linux and macOS archives.',
    ],
  },
  {
    version: 'v0.2.0',
    date: '2026-12-01',
    title: 'OMG v0.2.0 beta: unified package admission & hardened runtimes',
    changes: [
      'Wire the CLI package scanner to live behavioral & advisory assessment (/v2/packages/assess/local) and enforce package review on Debian/Ubuntu and Homebrew installs.',
      'Harden runtime staging ownership, download deadlines, and async subprocess waits across 13 supported runtimes.',
      'Harden Native CI, Inspector, and Coder boundaries with verified advisory publisher failover.',
    ],
  },
  {
    version: 'v0.1.232',
    date: '2026-11-30',
    title: 'Pre-beta release preparation',
    changes: [
      'Consolidate release preparation and multi-distro verification ahead of the v0.2.0 beta milestone.',
    ],
  },
  {
    version: 'v0.1.231',
    date: '2026-11-30',
    title: 'Hardened package advisories & runtime publisher verification',
    changes: [
      'Add a private OSV package assessment pilot with scheduled source refreshes and delta tracking.',
      'Require publisher signatures for fresh Zig and Eclipse Temurin runtime downloads.',
      'Upgrade Sequoia OpenPGP to 2.5.0 to incorporate RustSec security fixes.',
    ],
  },
  {
    version: 'v0.1.230',
    date: '2026-11-29',
    title: 'Audit remediation & Fedora parity fixes',
    changes: [
      'Integrate installer, CLI, shell hook, and daemon hardening fixes across audit remediation PRs.',
      'Include Fedora package and diagnostic reliability improvements.',
    ],
  },
  {
    version: 'v0.1.229',
    date: '2026-11-26',
    title: 'Signed APT release smoke & polling defaults',
    changes: [
      'Reuse signed APT indexes across release smoke checks and switch to signed Ubuntu mirrors.',
      'Honor native APT polling defaults during package operations.',
    ],
  },
  {
    version: 'v0.1.228',
    date: '2026-11-26',
    title: 'Release publication gating fixes',
    changes: ['Fix release publication gating and archive verification in the release pipeline.'],
  },
  {
    version: 'v0.1.227',
    date: '2026-11-26',
    title: 'Verified Linux archive reuse & Fedora DNF diagnostic redaction',
    changes: [
      'Reuse verified Linux release archives across publication checks and validate the release sync guard.',
      'Redact sensitive details from native Fedora DNF diagnostic output.',
    ],
  },
  {
    version: 'v0.1.226',
    date: '2026-11-24',
    title: 'Charm/Lipgloss CLI UI & human-friendly security review',
    changes: [
      'Refresh CLI presentation with structured terminal output and human-friendly security review prompts.',
      'Back package advisory lookups with PlanetScale Postgres.',
    ],
  },
  {
    version: 'v0.1.225',
    date: '2026-11-23',
    title: 'Transaction-bound admission across 13 runtimes',
    changes: [
      'Require fresh, content-bound advisory admission across 13 runtimes and route managed npm tools through pre-materialization dependency review.',
      'Authenticate Node.js release manifests with pinned publisher keys before downloading or executing candidate archives.',
      'Add OpenSSF Scorecard, governance docs, downloadable Sigstore provenance bundles, and HTTP/2 download retry and doctor fixes.',
    ],
  },
  {
    version: 'v0.1.224',
    date: '2026-09-23',
    title: 'v0.1.224 release candidate',
    changes: [
      'Ship consolidated CLI, runtime, and documentation updates building on paired daemon releases.',
    ],
  },
  {
    version: 'v0.1.223',
    date: '2026-09-16',
    title: 'Paired CLI and daemon releases',
    changes: [
      'Ship matching omg and omgd binaries in Linux and macOS release archives.',
      'Stage both binaries during self-update, prevent concurrent updates, and restore previous files when replacement fails.',
      'Expand QEMU daemon lifecycle checks across Arch, Debian, Ubuntu, and Fedora, and serialize native APT access.',
    ],
  },
  {
    version: 'v0.1.218',
    date: '2026-09-04',
    title: 'Clearer CLI behavior',
    changes: [
      'Keep redirected output plain and handle closed output pipes.',
      'Honor setup skip options and improve root command discovery.',
      'Improve release synchronization recovery and benchmark controls.',
    ],
  },
  {
    version: 'v0.1.217',
    date: '2026-09-04',
    title: 'Update and runtime fixes',
    changes: ['Repair the update experience and runtime command dispatch.'],
  },
  {
    version: 'v0.1.216',
    date: '2026-09-03',
    title: 'Less noise in everyday commands',
    changes: [
      'Remove per-row search separators and tighten list spacing.',
      'Show source badges inline in update lists.',
      'Warn about a missing policy file only once per process.',
    ],
  },
];

/** Format a release date in UTC so build and browser output agree. */
export function releaseDate(date: string): string {
  return new Intl.DateTimeFormat('en', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(date));
}
