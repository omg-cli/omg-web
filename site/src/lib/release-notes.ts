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
    title: 'Live RubyGems admission & getomg.dev migration',
    changes: [
      'Protect pinned RubyGems tool installs with live version admission before execution.',
      'Update website, installer, and AI endpoint links across the CLI and docs to getomg.dev.',
      'Ship Sigstore build provenance bundles (omg-release.sigstore.json) across Linux and macOS archives.',
    ],
  },
  {
    version: 'v0.2.0',
    date: '2026-12-02',
    title: 'OMG v0.2.0 beta: unified package admission & hardened runtimes',
    changes: [
      'Wire the CLI package scanner to live behavioral & advisory assessment (/v2/packages/assess/local) and enforce package review on Debian/Ubuntu and Homebrew installs.',
      'Harden runtime staging ownership, download deadlines, and async subprocess waits across 13 supported runtimes.',
      'Harden Native CI, Inspector, and Coder boundaries with verified advisory publisher failover.',
    ],
  },
  {
    version: 'v0.1.225',
    date: '2026-11-16',
    title: 'Transaction-bound admission across 13 runtimes',
    changes: [
      'Require fresh, content-bound advisory admission across 13 runtimes and route managed npm tools through pre-materialization dependency review.',
      'Authenticate Node.js release manifests with pinned publisher keys before downloading or executing candidate archives.',
      'Add OpenSSF Scorecard, governance docs, and downloadable Sigstore provenance bundles.',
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
