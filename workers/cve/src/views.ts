import {
  advisoryOrigin,
  freshAt,
  lagMinutes,
  sampleMetrics,
  type FeedStatus,
  type RecentPage,
  type RecordDetails,
  type Revision,
} from './advisories.ts';
import type { DashboardSnapshot } from './stream.ts';
import type { PackageFeed } from './package-advisories.ts';
import { PUBLISHER_DIRECTORY, SOURCE_CATALOG, type SourceCategory } from './source-registry.ts';
import type { PackageDetailResponse, SearchResponse } from './search.ts';
import { extractCisaSsvc } from './ssvc.ts';
import {
  projectZero,
  watchedPublishers,
  type ExploitationReport,
  type ZeroDay,
  type ZeroDayView,
} from './zero-days.ts';
import { SECURITY_ORIGIN, SITE_ORIGIN, serializeJsonLd } from '../../../shared/public-site.ts';
import { type VendorSignal } from './vendor-signals.ts';

export type DashboardTab = 'threats' | 'packages' | 'protection' | 'sources';

const project = 'https://github.com/omg-cli/omg';
const projectSecurity = `${project}/blob/main/docs/security.md`;
const canonical = SECURITY_ORIGIN;
const siteSecurityDocs = `${SITE_ORIGIN}/docs/security/`;
const siteSecurityUpdates = `${SITE_ORIGIN}/security/`;
const kevCatalog = 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog';
const githubAdvisories = 'https://github.com/advisories';
const release = `${project}/releases/tag/v0.1.232`;
const releaseSbom = `${project}/releases/download/v0.1.232/omg-v0.1.232.cdx.json`;
const number = new Intl.NumberFormat('en-US');
const date = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const clock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
});
const shortDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const feeds = [
  [
    'cve',
    'CVE Program',
    'Canonical CVE records, revisions & CISA SSVC',
    'https://github.com/CVEProject/cvelistV5',
  ],
  [
    'arch',
    'Arch Linux Security Tracker',
    'Distribution advisories & ALPM fixed versions',
    'https://security.archlinux.org/',
  ],
  ['kev', 'CISA KEV', 'Known exploited vulnerabilities', kevCatalog],
] as const;

const checks = [
  [
    'Arch Linux',
    'Arch Linux Security Tracker',
    'Prepared ALPM transaction, including dependencies and replacements. AUR, local packages and unmapped repositories can be Unknown.',
  ],
  [
    'Debian / Ubuntu',
    'OSV + native dpkg backport ordering',
    'Prepared APT versions compared with Debian/Ubuntu epoch and revision rules. Unmapped origins remain Unknown.',
  ],
  [
    'RHEL / Fedora / Rocky / Alma / SUSE',
    'OSV + Red Hat CSAF VEX + native rpmvercmp',
    'Epoch, version, release, tilde (~) and caret (^) comparison for RPM backports alongside Fedora DNF updateinfo.',
  ],
  [
    'Alpine / Wolfi / Chainguard',
    'Alpine SecDB & Wolfi OSV + native APK ordering',
    'APK version, pre-release suffix and pkgrel comparison for container and host packages.',
  ],
  [
    'npm, PyPI, Cargo, Go, Ruby, PHP, .NET, Java, Hex, Swift',
    'Pre-indexed OSV, GHSA, RustSec & vuln.go.dev',
    'Exact registry identity and native version evaluation for direct and transitive dependencies, including CVE-less malware.',
  ],
  [
    '13 Managed Runtimes',
    'Vendor disclosures & exact version mappings',
    'OMG reviews managed runtimes before installation or activation. OS, architecture, vendor and bundled components affect coverage.',
  ],
];

const vendors = [
  [
    'Node.js',
    'Node.js Security Working Group',
    'https://github.com/nodejs/security-wg/tree/main/vuln/core',
  ],
  [
    'Python',
    'Python Software Foundation and CVE Program',
    'https://github.com/psf/advisory-database',
  ],
  ['Go', 'Go vulnerability database via OSV', 'https://vuln.go.dev/'],
  ['Rust', 'RustSec toolchain advisories', 'https://github.com/RustSec/advisory-db/tree/main/rust'],
  [
    'Ruby',
    'RubySec interpreter advisories',
    'https://github.com/rubysec/ruby-advisory-db/tree/master/rubies/ruby',
  ],
  ['Java', 'Adoptium Temurin VDR', 'https://github.com/adoptium/temurin-vdr-generator'],
  ['Bun', 'Bun publisher advisories', 'https://github.com/oven-sh/bun/security/advisories'],
  ['Deno', 'Deno publisher advisories', 'https://github.com/denoland/deno/security/advisories'],
  ['Zig', 'Zig publisher advisories', 'https://github.com/ziglang/zig/security/advisories'],
  [
    '.NET',
    'Microsoft SDK release metadata and CVEs',
    'https://github.com/dotnet/core/tree/main/release-notes',
  ],
  [
    'Erlang',
    'OTP publisher advisories and component versions',
    'https://github.com/erlang/otp/security/advisories',
  ],
  ['PHP', 'PHP publisher advisories', 'https://github.com/php/php-src/security/advisories'],
  ['Swift', 'Swift publisher advisories', 'https://github.com/swiftlang/swift/security/advisories'],
];

const ecosystemFilters = [
  { id: 'all', label: 'All' },
  { id: 'npm', label: 'npm' },
  { id: 'pypi', label: 'PyPI' },
  { id: 'crates.io', label: 'Cargo' },
  { id: 'go', label: 'Go' },
  { id: 'rubygems', label: 'Ruby' },
  { id: 'packagist', label: 'PHP' },
  { id: 'nuget', label: '.NET' },
  { id: 'maven', label: 'Java' },
  { id: 'hex', label: 'Hex' },
  { id: 'debian', label: 'Debian' },
  { id: 'ubuntu', label: 'Ubuntu' },
  { id: 'fedora', label: 'Fedora' },
  { id: 'alpine', label: 'Alpine' },
  { id: 'rpm', label: 'RHEL / Rocky / Alma' },
  { id: 'suse', label: 'SUSE' },
  { id: 'wolfi', label: 'Wolfi' },
  { id: 'linux', label: 'Linux Kernel' },
] as const;

function escape(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function time(value: string | null, compact = false) {
  if (value === null) return '—';
  const day = compact ? shortDate.format(Date.parse(value)) : date.format(Date.parse(value));
  const hour = clock.format(Date.parse(value));
  return `<time datetime="${value}">${day} <span class="time-hour">${hour} UTC</span></time>`;
}

function calendarDay(value: string, prefix = '') {
  return `<time datetime="${escape(value.slice(0, 10))}">${prefix}${shortDate.format(Date.parse(value))}</time>`;
}

function duration(minutes: number | null) {
  if (minutes === null) return '—';
  if (minutes < 1) return `${Math.floor(minutes * 60)}s`;
  if (minutes < 60) return `${minutes.toFixed(1)} min`;
  if (minutes < 1_440) return `${(minutes / 60).toFixed(1)} hr`;
  return `${(minutes / 1_440).toFixed(1)} days`;
}

function normalizeEcosystemFilter(ecosystem: string): string {
  const lower = ecosystem.toLowerCase();
  if (lower.startsWith('debian')) return 'debian';
  if (lower.startsWith('ubuntu')) return 'ubuntu';
  if (lower.startsWith('fedora')) return 'fedora';
  if (lower.startsWith('alpine')) return 'alpine';
  if (lower.startsWith('wolfi') || lower.startsWith('chainguard')) return 'wolfi';
  if (lower.startsWith('red hat') || lower.startsWith('rocky') || lower.startsWith('almalinux')) {
    return 'rpm';
  }
  if (lower.startsWith('suse') || lower.startsWith('opensuse')) return 'suse';
  if (lower === 'pip' || lower === 'pypi') return 'pypi';
  if (lower === 'rust' || lower === 'cargo' || lower === 'crates.io') return 'crates.io';
  if (lower === 'linux') return 'linux';
  return lower;
}

const defaultDescription =
  'Real-time CVEs, zero-days, package malware, and Linux distro advisories powering OMG CLI install-time protection.';
const websiteStructuredData = serializeJsonLd({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'OMG Security Intelligence',
  url: `${canonical}/`,
  description: defaultDescription,
  potentialAction: {
    '@type': 'SearchAction',
    target: `${canonical}/lookup?q={search_term_string}`,
    'query-input': 'required name=search_term_string',
  },
});

function layout(
  title: string,
  path: string,
  body: string,
  refresh = false,
  description = defaultDescription,
  robots = 'index, follow'
) {
  const fullTitle = `${title} · OMG Security`;
  const canonicalUrl = `${canonical}${path}`;
  const structuredDataTag =
    path === '/' ? `\n<script type="application/ld+json">${websiteStructuredData}</script>` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#090909">
<title>${escape(fullTitle)}</title>
<meta name="description" content="${escape(description)}">
<meta name="robots" content="${escape(robots)}">
<link rel="canonical" href="${escape(canonicalUrl)}">
<link rel="icon" href="/logo.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="OMG Security">
<meta property="og:title" content="${escape(fullTitle)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${escape(canonicalUrl)}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${escape(fullTitle)}">
<meta name="twitter:description" content="${escape(description)}">
<link rel="preload" href="/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/dashboard.css">
<script src="/dashboard.js" defer></script>${structuredDataTag}
</head>
<body${refresh ? ' data-live-page="true"' : ''}>
<a class="skip" href="#main">Skip to content</a>
<header class="topbar"><div class="shell topbar-inner">
<a class="brand" href="${SITE_ORIGIN}/" aria-label="OMG Package Manager home"><img src="/logo.svg" width="110" height="33" alt="OMG"></a>
<nav class="tab-nav" aria-label="CVE intelligence sections">
<a href="/"${path === '/' ? ' aria-current="page"' : ''}>Threats</a>
<a href="/packages"${path === '/packages' ? ' aria-current="page"' : ''}>Packages &amp; Distros</a>
<a href="/protection"${path === '/protection' ? ' aria-current="page"' : ''}>CLI Protection</a>
<a href="/archive"${path === '/archive' ? ' aria-current="page"' : ''}>Archive</a>
<a href="/sources"${path === '/sources' ? ' aria-current="page"' : ''}>Sources &amp; Health</a>
</nav><a class="site-link" href="${siteSecurityDocs}">Security docs</a></div></header>
<main class="shell" id="main">${body}</main>
<footer class="shell footer"><a class="footer-home" href="${SITE_ORIGIN}/">OMG package manager</a><div><a href="/sources">Sources &amp; attribution</a><a href="${advisoryOrigin}/v1/status">Advisory API</a><a href="${siteSecurityDocs}">Security docs</a><a href="${siteSecurityUpdates}">Security updates</a><a href="${project}">GitHub</a></div></footer>
</body></html>`;
}

function lookup(compact = false, initialValue = '') {
  const inputId = compact ? 'omni-search' : 'cve-search';
  return `<form action="/lookup" class="omni-search${compact ? ' omni-spotlight' : ''}" role="search" data-omni-search>
<label class="sr-only" for="${inputId}">Search CVEs or packages</label>
<div class="omni-field">
<input id="${inputId}" name="id" type="search" maxlength="80" value="${escape(initialValue)}" placeholder="Search CVEs or packages — lodash, curl, CVE-2026-…" required spellcheck="false" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${inputId}-results">
<kbd class="omni-kbd" aria-hidden="true">/</kbd>
<button type="submit">Search</button>
</div>
<div id="${inputId}-results" class="omni-dropdown" role="listbox" hidden></div>
</form>`;
}

function sourceState(feed: FeedStatus['feeds'][number] | undefined, now: number) {
  if (!feed) return 'Unavailable';
  if (feed.error) return 'Check failed';
  if (!feed.checked_at) return 'Unavailable';
  if (!feed.fresh || !freshAt(feed.checked_at, now)) return 'Stale';
  return feed.complete ? 'Current' : 'Partial';
}

function checkState(checkedAt: string | null, complete: boolean, now: number, cadence: number) {
  if (!checkedAt) return 'Awaiting check';
  const age = now - Date.parse(checkedAt);
  if (age < 0 || age > (2 * cadence + 2) * 60_000) return 'Stale';
  return complete ? 'Current' : 'Partial';
}

function sourceRow(
  label: string,
  url: string,
  description: string,
  state: string,
  checkedAt: string | null
) {
  return `<li><div class="feed-top"><a href="${escape(url)}">${escape(label)} <span aria-hidden="true">↗</span></a><span class="status-label ${state === 'Current' ? 'ok' : 'warn'}">${state}</span></div><p>${description}</p><div class="feed-time">Checked ${time(checkedAt, true)}</div></li>`;
}

function sourcesPanel(status: FeedStatus | null, evidence: ZeroDayView | null, now: number) {
  const publishers = watchedPublishers(evidence);
  return `<section id="feed-status" class="sources sources-card" aria-labelledby="sources-title" data-live-region>
<div class="panel-heading"><div><h2 id="sources-title">Live feed health</h2><p>Independent edge collectors push updates on commit.</p></div><a class="text-link" href="${advisoryOrigin}/v1/status">Status JSON ↗</a></div>
<ul class="feed-grid">${feeds
    .map(([key, label, summary, url]) => {
      const feed = status?.feeds.find(item => item.source === key);
      return sourceRow(label, url, summary, sourceState(feed, now), feed?.checked_at ?? null);
    })
    .join('')}
${sourceRow('Google Project Zero', projectZero, 'Documented zero-days · 1 min', checkState(evidence?.checkedAt ?? null, evidence?.current ?? false, now, 1), evidence?.checkedAt ?? null)}
${publishers
  .map(publisher => {
    const input = PUBLISHER_DIRECTORY.get(publisher.provider);
    if (!input) return '';
    const description = `${number.format(publisher.signals)} CVEs · ${number.format(publisher.knownExploited)} exploited · ${input.cadence} min`;
    return sourceRow(
      publisher.provider,
      input.url,
      description,
      checkState(publisher.checkedAt, publisher.complete, now, input.cadence),
      publisher.checkedAt
    );
  })
  .join('')}
${
  evidence?.packages?.sources
    .map(source => {
      const cadence = source.provider === 'OSV' ? 15 : 15;
      const label = `${source.provider ?? 'GitHub'} ${source.kind === 'malware' ? 'malware' : 'packages'}`;
      return sourceRow(
        label,
        source.provider === 'OSV' ? 'https://google.github.io/osv.dev/data/' : githubAdvisories,
        `${number.format(source.total)} advisories stored · ${cadence} min`,
        checkState(source.checkedAt, source.complete, now, cadence),
        source.checkedAt
      );
    })
    .join('') ?? ''
}
</ul>
</section>`;
}

function metricsCard(label: string, value: string, note: string) {
  return `<div class="metric"><dt>${label}</dt><dd>${value}${note ? `<span>${note}</span>` : ''}</dd></div>`;
}

function intakeChart(page: RecentPage, metrics: ReturnType<typeof sampleMetrics>) {
  const { buckets, oldest, chartHours, chartStart, bucketWidth } = metrics;
  const max = Math.max(1, ...buckets.map(bucket => bucket.published + bucket.revised));
  return `<div class="chart" aria-label="Counts by publisher timestamp in ${bucketWidth / 60_000}-minute bins">
<div class="chart-bins">${buckets
    .map((bucket, index) => {
      const from = chartStart + index * bucketWidth;
      const until = from + bucketWidth;
      const older = page.next_cursor !== null && until <= oldest;
      const description = older
        ? `${clock.format(from)} to ${clock.format(until)} UTC · Outside sample`
        : `${clock.format(from)} to ${clock.format(until)} UTC · ${bucket.published} initial publications · ${bucket.revised} other revisions`;
      return `<div class="bin${older ? ' outside' : ''}" aria-label="${description}" role="img" title="${description}"><div class="bin-revised" style="height:${(bucket.revised / max) * 100}%"></div><div class="bin-published" style="height:${(bucket.published / max) * 100}%"></div></div>`;
    })
    .join('')}</div>
<div class="chart-axis" aria-hidden="true"><span>${chartHours}h ago</span><span>${clock.format(chartStart + 3 * bucketWidth)}</span><span>${clock.format(chartStart + 6 * bucketWidth)}</span><span>${clock.format(chartStart + 9 * bucketWidth)}</span><span>Latest</span></div>
<div class="chart-key"><span>Initial publication</span><span>Other revision</span>${page.next_cursor !== null && oldest > chartStart ? '<span>Outside sample</span>' : ''}</div>
</div>`;
}

function labels(record: Revision) {
  if (record.state === 'REJECTED') return 'Rejected';
  if (record.state === 'PUBLISHED') {
    return record.modified_at === record.published_at ? 'New' : 'Revised';
  }
  return 'Other';
}

function table(records: readonly Revision[]) {
  if (!records.length)
    return '<p class="notice">The advisory service returned no CVE revisions in this window.</p>';
  return `<div class="table-wrap"><table aria-label="Stored CVE revisions">
<thead><tr><th scope="col">CVE ID</th><th scope="col">Revision</th><th scope="col">Publisher time</th><th scope="col">Received by OMG</th><th scope="col">Lag</th></tr></thead>
<tbody>${records
    .map(record => {
      const state = labels(record);
      return `<tr><th scope="row"><a href="/cves/${record.id}">${record.id}</a></th><td><span class="record-label ${state.toLowerCase()}">${state}</span></td>
<td>${time(record.modified_at, true)}</td><td>${time(record.fetched_at, true)}</td><td class="lag">${duration(lagMinutes(record))}</td></tr>`;
    })
    .join('')}</tbody></table></div>`;
}

function zeroDayRows(entries: readonly ZeroDay[]) {
  return `<ul class="evidence-list">${entries
    .map(
      ({ id, product, patched, observedAt, evidence, source, archived, epss, euvd, kevAdded }) => {
        const badges = [
          kevAdded ? '<span class="pill pill-danger">KEV</span>' : '',
          euvd ? '<span class="pill pill-warn">EUVD</span>' : '',
          epss != null && epss >= 0.1
            ? `<span class="pill pill-muted">EPSS ${(epss * 100).toFixed(0)}%</span>`
            : '',
        ]
          .filter(Boolean)
          .join('');
        return `<li><div><div class="row-title"><a href="${archived === false ? escape(evidence) : `/cves/${escape(id)}`}">${escape(id)}</a>${badges}</div><span>${escape(product || 'Product in CVE record')}${archived === false ? ' · CVE record pending' : ''}</span></div><div><a class="text-link" href="${escape(evidence)}">${source}</a>${observedAt ? `<time datetime="${escape(observedAt)}">Added ${shortDate.format(Date.parse(observedAt))}</time>` : patched ? `<time datetime="${escape(patched)}">Patched ${shortDate.format(Date.parse(patched + 'T00:00:00Z'))}</time>` : ''}</div></li>`;
      }
    )
    .join('')}</ul>`;
}

function exploitation(feed: ZeroDayView | null) {
  const entries = feed?.entries ?? [];
  const reports = watchedPublishers(feed).flatMap(publisher =>
    (publisher.recentExploitation ?? [])
      .slice(0, 3)
      .map(report => ({ ...report, provider: publisher.provider }))
  );
  return `<section id="exploitation" class="editorial-section zero-days" data-live-region>
<div class="section-bar"><div><h2>Zero-days &amp; active exploitation</h2><p>In-the-wild exploitation documented by Project Zero, vendor CSAF feeds, and national CERTs.</p></div></div>
${feed?.current ? '' : `<p class="notice">${entries.length ? 'Showing the last confirmed entries.' : 'Zero-day evidence is unavailable.'}</p>`}
${entries.length ? zeroDayRows(entries.slice(0, 6)) : feed?.current ? '<p class="notice">No matching zero-day records yet.</p>' : ''}
${entries.length > 6 ? `<details id="more-zero-days" class="more-evidence"><summary>Show ${entries.length - 6} more documented zero-days</summary>${zeroDayRows(entries.slice(6))}</details>` : ''}
${
  reports.length
    ? `<div class="publisher-watch"><h3>Reported exploitation</h3><ul class="evidence-list">${reports
        .map(
          ({ id, advisoryUrl, published, archived, provider, exploitedSince }) =>
            `<li><div>${archived ? `<a href="/cves/${escape(id)}">${escape(id)}</a>` : `<a href="${escape(advisoryUrl)}">${escape(id)}</a><span>CVE record pending</span>`}</div><div><a class="text-link" href="${escape(advisoryUrl)}">${escape(provider)}</a>${exploitedSince ? calendarDay(exploitedSince, 'Exploited since ') : calendarDay(published)}</div></li>`
        )
        .join('')}</ul></div>`
    : ''
}
</section>`;
}

function malwareSidebar(feed: PackageFeed | undefined) {
  const malware = feed?.recent.filter(row => row.kind === 'malware').slice(0, 6) ?? [];
  return `<section id="package-advisories" class="editorial-section" data-live-region>
<div class="section-bar"><div><h2>Package malware alerts</h2><p>Active malicious packages across registries, including reports with no CVE.</p></div><a class="text-link" href="/packages">All packages →</a></div>
${
  malware.length
    ? `<ul class="evidence-list">${malware
        .map(({ id, cveId, advisoryUrl, publishedAt, packages }) => {
          const first = packages[0];
          const pkgUrl = first
            ? `/package?ecosystem=${encodeURIComponent(first.ecosystem)}&name=${encodeURIComponent(first.name)}`
            : advisoryUrl;
          return `<li><div><div class="row-title"><a href="${escape(pkgUrl)}">${first ? escape(first.name) : escape(id)}</a>${first ? `<span class="pill pill-danger">${escape(first.ecosystem)}</span>` : ''}</div><span>${first ? escape(first.range || 'Malicious release') : 'See advisory'}</span></div><div><a class="text-link" href="${escape(advisoryUrl)}">${escape(cveId ?? id)}</a>${time(publishedAt, true)}</div></li>`;
        })
        .join('')}</ul>`
    : '<p class="notice">No recent malware alerts in this snapshot.</p>'
}
</section>`;
}

function packageAdvisoriesFull(feed: PackageFeed | undefined) {
  const lists = [
    ['malware', 'Package malware', 'pill-danger'],
    ['reviewed', 'Package & distro vulnerabilities', 'pill-warn'],
  ] as const;
  return `<section class="section-flat" id="package-advisories" data-live-region>
<div class="filter-bar" role="group" aria-label="Filter package advisories by ecosystem">${ecosystemFilters
    .map(
      (filter, index) =>
        `<button type="button" class="filter-pill${index === 0 ? ' active' : ''}" data-eco-filter="${filter.id}" aria-pressed="${index === 0 ? 'true' : 'false'}">${filter.label}</button>`
    )
    .join('')}</div>
<div class="package-advisory-grid">${lists
    .map(([kind, title, badgeClass]) => {
      const rows = feed?.recent.filter(row => row.kind === kind) ?? [];
      return `<div class="editorial-section advisory-column"><div class="section-bar"><h2>${title} <span class="count-badge">${rows.length}</span></h2></div>${
        rows.length
          ? `<ul class="evidence-list">${rows
              .map(({ id, cveId, advisoryUrl, publishedAt, packages }) => {
                const first = packages[0];
                const ecoKey = first ? normalizeEcosystemFilter(first.ecosystem) : 'other';
                const ecoBadge = first
                  ? `<span class="pill ${badgeClass}">${escape(first.ecosystem)}</span>`
                  : '';
                const fixedPill = first?.fixed
                  ? `<span class="pill pill-ok">Fix ${escape(first.fixed)}</span>`
                  : '';
                const pkgUrl = first
                  ? `/package?ecosystem=${encodeURIComponent(first.ecosystem)}&name=${encodeURIComponent(first.name)}`
                  : advisoryUrl;
                return `<li data-ecosystem="${escape(ecoKey)}"><div><div class="row-title"><a href="${escape(pkgUrl)}">${first ? escape(first.name) : escape(id)}</a>${ecoBadge}${fixedPill}</div><span>${first ? `${escape(first.range || 'See affected versions')}${packages.length > 1 ? ` · +${packages.length - 1} more` : ''}` : 'See publisher advisory'}</span></div><div><a class="text-link" href="${escape(advisoryUrl)}">${escape(cveId ?? id)}</a>${time(publishedAt)}</div></li>`;
              })
              .join('')}</ul>`
          : '<p class="notice">No recent records loaded for this feed.</p>'
      }</div>`;
    })
    .join('')}</div>
<p class="section-note">Package &amp; distro data from <a href="https://google.github.io/osv.dev/data/">OSV &amp; OpenSSF Malicious Packages</a> and <a href="https://github.com/github/advisory-database#license">GitHub Advisory Database (CC BY 4.0)</a>.</p>
</section>`;
}

function sourceCatalogSection() {
  const groups: readonly { key: SourceCategory; title: string; subtitle: string }[] = [
    {
      key: 'core',
      title: 'Core CVEs, zero-days & exploitation',
      subtitle:
        'Authoritative vulnerability records, active exploitation catalogs, and government CSAF feeds.',
    },
    {
      key: 'packages',
      title: 'Package ecosystems & malware',
      subtitle: 'Exact-version ranges and CVE-less malicious package feeds for managed runtimes.',
    },
    {
      key: 'distros',
      title: 'Linux distribution backports & kernel',
      subtitle:
        'Native distro security trackers preserving backport version ordering and repository origin.',
    },
  ];

  return `<section class="section" id="sources-catalog">
<div class="section-heading"><div><h2>Authoritative sources &amp; attribution</h2><p>Every free, high-signal upstream feed indexed by OMG, with publisher cadence and redistribution license.</p></div></div>
<div class="catalog-groups">${groups
    .map(group => {
      const items = SOURCE_CATALOG.filter(entry => entry.category === group.key);
      return `<div class="catalog-group"><h3>${group.title}</h3><p class="catalog-sub">${group.subtitle}</p><div class="table-wrap"><table class="catalog-table" aria-label="${escape(group.title)}">
<thead><tr><th scope="col">Source</th><th scope="col">Coverage</th><th scope="col">Cadence</th><th scope="col">Attribution &amp; license</th></tr></thead>
<tbody>${items
        .map(
          item =>
            `<tr><th scope="row"><a href="${escape(item.url)}">${escape(item.name)} <span aria-hidden="true">↗</span></a></th><td>${escape(item.scope)}</td><td class="mono-cell">${item.cadenceMinutes ? `${item.cadenceMinutes} min` : 'On install'}</td><td class="mono-cell">${escape(item.attribution)} · ${escape(item.license)}</td></tr>`
        )
        .join('')}</tbody></table></div></div>`;
    })
    .join('')}</div>
<details class="vendors"><summary>Vendor sources for 13 managed runtimes</summary>
<p>GitHub-dependent runtime feeds refresh on scheduled Cloudflare Cron intervals. Other vendor evidence is checked on demand with content-addressed R2 snapshots.</p>
<ul>${vendors.map(([runtime, publisher, url]) => `<li><span>${runtime}</span><a href="${url}">${publisher} <span aria-hidden="true">↗</span></a></li>`).join('')}</ul>
<a class="text-link" href="${project}/tree/main/services/advisories#runtime-and-pi-coding-harness-assessments">Runtime source mappings and limits <span aria-hidden="true">↗</span></a>
</details>
</section>`;
}

function installCoverageSection() {
  return `<section class="section" id="coverage">
<div class="section-heading"><div><h2>What OMG checks before installation</h2><p>Coverage depends on the backend and the exact versions in the proposed operation.</p></div><a class="button subtle" href="${projectSecurity}">Security docs ↗</a></div>
<div class="coverage-grid">${checks.map(([name, input, scope]) => `<article><h3>${name}</h3><p class="source-name">${input}</p><p>${scope}</p></article>`).join('')}</div>
<div class="coverage-grid audit-row">
<article><h3><code>omg audit scan</code></h3><p>Matches installed versions against native distro trackers and OSV with backport version ordering. Reports coverage gaps explicitly.</p><a class="text-link" href="${projectSecurity}#vulnerability-scanning">Audit behavior ↗</a></article>
<article><h3><code>omg audit sbom</code></h3><p>Exports a CycloneDX inventory with vulnerability matches on supported systems.</p><a class="text-link" href="${projectSecurity}#sbom-generation">SBOM format ↗</a></article>
<article><h3>OMG release verification</h3><p>Checksums, source dependency SBOM, and signed build provenance for v0.1.232.</p><a class="text-link" href="${release}">Release artifacts ↗</a> <a class="text-link" href="${releaseSbom}">CycloneDX SBOM ↗</a></article>
</div>
</section>`;
}

export function renderLive(
  snapshot: DashboardSnapshot | null,
  now: number,
  tab: DashboardTab = 'threats'
) {
  const status = snapshot?.status ?? null;
  const page = snapshot?.recent ?? null;
  const cve = status?.feeds.find(item => item.source === 'cve');
  const cveState = sourceState(cve, now);
  const complete = page?.complete && freshAt(page.checked_at, now) && cveState === 'Current';
  const sample = page ? sampleMetrics(page) : null;
  const zeroDayCount = snapshot?.zeroDays.entries.length ?? 0;
  const packageTotals = (snapshot?.zeroDays.packages?.sources ?? []).reduce(
    (sum, source) => sum + source.total,
    0
  );

  if (tab === 'packages') {
    return `<div id="live-view" data-version="${escape(snapshot?.version ?? '')}" data-tab="packages">
<section class="page-head">
<div><h1>Packages &amp; Distros</h1><p class="lede">Exact-version advisories and CVE-less malware across 22 OSV ecosystems, GitHub Advisory Database, and Linux distro backports.</p></div>
<div class="head-status"><span id="stream-status" role="status" hidden></span><a class="button subtle" href="/sources">Source health →</a></div>
</section>
${packageAdvisoriesFull(snapshot?.zeroDays.packages)}
</div>`;
  }

  if (tab === 'protection') {
    return `<div id="live-view" data-version="${escape(snapshot?.version ?? '')}" data-tab="protection">
<section class="page-head">
<div>
<div class="hero-eyebrow"><span class="eyebrow-dot" aria-hidden="true"></span>Install-Time Security Backbone</div>
<h1>How OMG protects installs</h1>
<p class="lede">Before OMG installs a runtime, package, or Linux OS update, it evaluates the exact proposed versions against this index using native distro and ecosystem comparators.</p>
</div>
<div class="head-status"><a class="button" href="${projectSecurity}">Security documentation ↗</a></div>
</section>
<section class="editorial-section">
<div class="section-bar"><div><h2>Install-time enforcement flow</h2><p>Every transaction is verified before files are activated on disk.</p></div></div>
<ol class="flow-steps">
<li><strong>1. Resolve exact transaction</strong><span>OMG captures the exact package, distro release, architecture, and version proposed by ALPM, APT, DNF, APK, or runtime resolvers.</span></li>
<li><strong>2. Native version evaluation</strong><span>Evaluates locally in milliseconds using native <code>dpkg</code>, <code>rpmvercmp</code>, <code>apk</code>, ALPM, SemVer, and PEP 440 comparators—honoring distro backports and flagging CVE-less malware.</span></li>
<li><strong>3. Explicit human consent</strong><span>Vulnerable packages, active malware, or Unknown coverage block unattended installs—generic <code>--yes</code> never bypasses a security finding.</span></li>
</ol>
</section>
${installCoverageSection()}
<section class="section">
<div class="section-bar"><div><h2>13 managed runtimes covered</h2><p>Direct vendor disclosures and version mappings refreshed on scheduled Cloudflare Cron intervals.</p></div><a class="text-link" href="/sources">View live feed health →</a></div>
<ul class="runtime-list">${vendors.map(([runtime, publisher, url]) => `<li><strong>${runtime}</strong><a class="text-link" href="${url}">${publisher} ↗</a></li>`).join('')}</ul>
</section>
</div>`;
  }

  if (tab === 'sources') {
    const sampleNote = sample
      ? `${number.format(sample.measured)} measured revisions`
      : 'Publisher revision to receipt';
    return `<div id="live-view" data-version="${escape(snapshot?.version ?? '')}" data-tab="sources">
<section class="page-head">
<div><h1>Sources &amp; Health</h1><p class="lede">Real-time collector freshness, CVE intake latency, and publisher attribution powering OMG CLI.</p></div>
<div class="head-status"><span id="stream-status" role="status" hidden></span><span id="cve-status" data-live-region><span class="status-label ${complete ? 'ok' : 'warn'}">${complete ? 'All core feeds current' : `CVE feed ${cveState.toLowerCase()}`}</span></span></div>
</section>
<div class="sources-top-grid">
<section class="activity" id="intake-chart" aria-labelledby="activity-title" data-live-region>
<div class="panel-heading"><div><h2 id="activity-title">CVE intake velocity</h2><p>${page && sample ? `Latest ${page.records.length} revisions across ${sample.chartHours}h` : 'Publisher activity in the recent CVE feed'}</p></div><span class="tag">UTC</span></div>
${page && sample ? intakeChart(page, sample) : '<p class="notice">The recent CVE feed is unavailable.</p>'}
<dl class="chart-metrics">${metricsCard('Median intake lag', duration(sample?.median ?? null), sampleNote)}
${metricsCard('95th-percentile lag', duration(sample?.p95 ?? null), sampleNote)}</dl>
</section>
${sourcesPanel(status, snapshot?.zeroDays ?? null, now)}
</div>
${sourceCatalogSection()}
</div>`;
  }

  // Default tab: 'threats' (clean, focused, zero ops noise)
  return `<div id="live-view" data-version="${escape(snapshot?.version ?? '')}" data-tab="threats">
<section class="page-head threats-head">
<div>
<div class="hero-eyebrow"><span class="eyebrow-dot" aria-hidden="true"></span>OMG Security Intelligence</div>
<h1>Threats &amp; Zero-Days</h1>
<p class="lede">Active exploitation, package malware, and recent CVEs backing OMG install-time security.</p>
<div class="hero-meta"><span id="stream-status" role="status" hidden></span><span id="cve-status" data-live-region><span class="status-label ${complete ? 'ok' : 'warn'}">${complete ? 'CVE feed current' : `CVE feed ${cveState === 'Current' ? 'partial' : cveState.toLowerCase()}`}</span><span class="last-check">Checked ${time(cve?.checked_at ?? page?.checked_at ?? null, true)}</span></span><a class="text-link" href="/protection">How OMG protects installs →</a></div>
</div>
<div class="head-search">${lookup(true)}<div class="quick-searches" aria-label="Example searches"><span>Try:</span><button type="button" class="quick-search-chip" data-quick-search="openssl">openssl</button><button type="button" class="quick-search-chip" data-quick-search="curl">curl</button><button type="button" class="quick-search-chip" data-quick-search="lodash">lodash</button><button type="button" class="quick-search-chip" data-quick-search="python">python</button></div></div>
</section>
<dl class="metrics overview-metrics telemetry-strip" id="intake-totals" data-live-region>
${metricsCard('CVEs indexed', status ? number.format(status.baseline.imported) : '—', status?.baseline.archive_verified ? 'Archive verified' : 'Syncing archive')}
${metricsCard('Zero-days tracked', zeroDayCount ? number.format(zeroDayCount) : '—', 'Project Zero & CSAF')}
${metricsCard('Package advisories', packageTotals ? number.format(packageTotals) : '—', '22 ecosystems + GHSA')}
${metricsCard('Median intake lag', duration(sample?.median ?? null), 'Publisher to OMG')}
</dl>
<div class="threats-grid">${exploitation(snapshot?.zeroDays ?? null)}${malwareSidebar(snapshot?.zeroDays.packages)}</div>
<section class="section" id="recent">
<div class="section-heading"><div><h2>Recent CVE records</h2><p>Newest revisions by publisher timestamp.</p></div><a class="button subtle" href="/archive">Browse 30-day archive →</a></div>
<div id="current-revisions" data-live-region>
${page ? table(page.records.slice(0, 10)) : '<p class="notice">Recent CVE records are unavailable.</p>'}
</div></section></div>`;
}

function evidenceDetails(evidence: ZeroDay) {
  const dateLabel = (day: string) => shortDate.format(Date.parse(day + 'T00:00:00Z'));
  const details = [
    evidence.discovered ? `Discovered ${dateLabel(evidence.discovered)}` : '',
    evidence.patched ? `Patched ${dateLabel(evidence.patched)}` : '',
    evidence.euvd ? 'Listed as exploited by ENISA EUVD' : '',
    evidence.epss != null && evidence.epssDate
      ? `EPSS ${(evidence.epss * 100).toFixed(1)}% on ${escape(evidence.epssDate)}`
      : '',
  ].filter(Boolean);
  return `<p>Documented zero-day affecting ${escape(evidence.product || 'the product in the CVE record')}. <a class="text-link" href="${escape(evidence.evidence)}">${evidence.source}</a></p>
${details.length ? `<ul class="evidence-facts">${details.map(item => `<li>${item}</li>`).join('')}</ul>` : ''}
${evidence.vendorAdvisory ? `<p><a class="text-link" href="${escape(evidence.vendorAdvisory)}">Vendor advisory</a></p>` : ''}`;
}

function publisherReports(signals: readonly VendorSignal[]) {
  if (!signals.length) return '';
  return `<div class="publisher-reports"><h2>Publisher &amp; government reports</h2><ul class="evidence-facts">${signals.map(signal => `<li><a class="text-link" href="${escape(signal.advisoryUrl)}">${escape(signal.provider)} advisory</a> · ${signal.exploited ? 'Reported exploited in the wild' : 'Vendor disclosure'} · Advisory published ${signal.provider === 'ENISA EUVD' ? calendarDay(signal.published) : time(signal.published, true)} · ${signal.exploitedSince ? calendarDay(signal.exploitedSince, 'Exploited since ') : signal.exploited && signal.exploitationReceived ? `Exploitation first recorded by OMG ${time(signal.exploitationReceived, true)}` : `Received by OMG ${time(signal.received, true)}`}</li>`).join('')}</ul></div>`;
}

export function home(
  snapshot: DashboardSnapshot | null,
  now: number,
  tab: DashboardTab = 'threats'
) {
  const titles = {
    threats: { title: 'Threats & Zero-Days', path: '/' },
    packages: { title: 'Packages & Distros', path: '/packages' },
    protection: { title: 'CLI Protection', path: '/protection' },
    sources: { title: 'Sources & Health', path: '/sources' },
  } satisfies Record<DashboardTab, { title: string; path: string }>;
  const meta = titles[tab];
  return layout(meta.title, meta.path, renderLive(snapshot, now, tab), true);
}

export function archive(page: RecentPage, firstPage: boolean, now: number) {
  const next = page.next_cursor === null ? null : new URLSearchParams({ cursor: page.next_cursor });
  const fresh = page.complete && freshAt(page.checked_at, now);
  return layout(
    'CVE archive',
    '/archive',
    `<section class="subpage">
<div class="page-head"><div><h1>CVE archive</h1><p class="lede">Latest stored revisions in the 30-day window ending ${time(page.as_of)}.</p></div><div class="head-search">${lookup(true)}<div class="quick-searches" aria-label="Example searches"><span>Try:</span><button type="button" class="quick-search-chip" data-quick-search="openssl">openssl</button><button type="button" class="quick-search-chip" data-quick-search="curl">curl</button><button type="button" class="quick-search-chip" data-quick-search="lodash">lodash</button><button type="button" class="quick-search-chip" data-quick-search="python">python</button></div></div></div>
${fresh ? '' : '<p class="notice">Recent CVE coverage is partial or stale. Additional revisions may be missing.</p>'}
${table(page.records)}
<div class="pagination">${firstPage ? '' : '<a class="button subtle" href="/archive">Back to newest</a>'}${next ? `<a class="button" href="/archive?${escape(next.toString())}">Older revisions →</a>` : ''}</div></section>`
  );
}

export function detail(data: RecordDetails, evidence: ExploitationReport, now: number) {
  const { provenance: record, kev, kev_complete: kevComplete, kev_checked_at: kevCheckedAt } = data;
  const kevCurrent = kevComplete && freshAt(kevCheckedAt ?? null, now);
  const ssvc = data.payload_json ? extractCisaSsvc(data.payload_json) : null;
  const state =
    record.state === 'PUBLISHED'
      ? 'Published'
      : record.state === 'REJECTED'
        ? 'Rejected'
        : 'Other state';
  const ssvcSection = ssvc
    ? `<div class="ssvc-block"><h3>CISA Vulnrichment SSVC</h3><div class="ssvc-pills">${
        ssvc.exploitation
          ? `<span class="pill ${ssvc.exploitation === 'active' ? 'pill-danger' : ssvc.exploitation === 'poc' ? 'pill-warn' : 'pill-muted'}">Exploitation: ${escape(ssvc.exploitation)}</span>`
          : ''
      }${
        ssvc.automatable
          ? `<span class="pill ${ssvc.automatable === 'yes' ? 'pill-warn' : 'pill-muted'}">Automatable: ${escape(ssvc.automatable)}</span>`
          : ''
      }${
        ssvc.technicalImpact
          ? `<span class="pill ${ssvc.technicalImpact === 'total' ? 'pill-danger' : 'pill-muted'}">Impact: ${escape(ssvc.technicalImpact)}</span>`
          : ''
      }</div></div>`
    : '';

  const detailDescription = `${record.id} (${state}) — CISA KEV status, SSVC triage, and publisher exploitation evidence tracked by OMG Security.`;

  return layout(
    record.id,
    `/cves/${record.id}`,
    `<section class="subpage"><a class="text-link" href="/archive">← CVE archive</a>
<div class="detail-heading"><h1>${record.id}</h1><button type="button" class="copy-id-btn" data-copy="${escape(record.id)}" aria-label="Copy ${escape(record.id)}">Copy ID</button></div><p class="lede">Stored CVE Program record · ${state}</p>
<dl class="metrics detail-metrics">${metricsCard('Publisher date', time(record.published_at), '')}${metricsCard('Publisher revision', time(record.modified_at), '')}
${metricsCard('Received by OMG', time(record.fetched_at), '')}${metricsCard('Intake lag', duration(lagMinutes(record)), '')}</dl>
<div class="record-evidence">
<div><h2>Exploitation &amp; triage evidence</h2>
${evidence.zeroDay ? evidenceDetails(evidence.zeroDay) : ''}
<p>${kev ? `Listed by CISA KEV on <time datetime="${kev.dateAdded}">${kev.dateAdded}</time>.` : kevCurrent ? 'No listing in the current CISA KEV snapshot.' : 'CISA KEV listing status is unavailable.'} ${kev && !kevCurrent ? 'The CISA snapshot is partial or stale.' : ''} <a class="text-link" href="${kevCatalog}">CISA catalog ↗</a></p>
${kevCheckedAt ? `<p>Catalog checked ${time(kevCheckedAt, true)}</p>` : ''}
${ssvcSection}</div>
<div><h2>Stored revision SHA-256</h2><p><code>${record.payload_sha256}</code></p></div>
</div>
${publisherReports(evidence.vendor)}
<div class="detail-links"><a class="button" href="https://www.cve.org/CVERecord?id=${record.id}">Publisher record ↗</a>
<a class="button subtle" href="${advisoryOrigin}/v1/cves/${record.id}">OMG stored record JSON ↗</a>
<a class="button subtle" href="${advisoryOrigin}/v1/epss/${record.id}">EPSS JSON ↗</a></div>
<p class="record-note">Use the publisher record to check affected products and versions. OMG uses source and version evidence for each install decision.</p>${lookup()}</section>`,
    false,
    detailDescription
  );
}

export function packageView(data: PackageDetailResponse) {
  const statusPills = [
    `<span class="pill pill-muted">${escape(data.ecosystem)}</span>`,
    data.malware ? '<span class="pill pill-danger">Malware flagged</span>' : '',
    data.activelyExploited ? '<span class="pill pill-danger">Active exploitation</span>' : '',
    !data.malware && !data.advisories.length
      ? '<span class="pill pill-ok">No indexed advisories</span>'
      : '',
  ]
    .filter(Boolean)
    .join('');

  const packagePath = `/package?ecosystem=${encodeURIComponent(data.ecosystem)}&name=${encodeURIComponent(data.name)}`;
  const packageDescription = data.advisories.length
    ? `${number.format(data.advisories.length)} indexed ${data.advisories.length === 1 ? 'advisory' : 'advisories'} for ${data.ecosystem}/${data.name} in OMG Security Intelligence.`
    : `No indexed advisories for ${data.ecosystem}/${data.name} in OMG Security Intelligence.`;

  return layout(
    `${data.name} (${data.ecosystem})`,
    packagePath,
    `<section class="subpage">
<a class="text-link" href="/packages">← Packages &amp; Distros</a>
<div class="page-head">
<div><div class="row-title"><h1>${escape(data.name)}</h1><button type="button" class="copy-id-btn" data-copy="${escape(data.name)}" data-copy-label="Copy" aria-label="Copy ${escape(data.name)}">Copy</button>${statusPills}</div>
<p class="lede">${data.advisories.length ? `${number.format(data.advisories.length)} indexed ${data.advisories.length === 1 ? 'advisory' : 'advisories'} for ${escape(data.ecosystem)}/${escape(data.name)}.` : `No advisories indexed for ${escape(data.ecosystem)}/${escape(data.name)} across OMG’s local store.`}</p></div>
<div class="head-search">${lookup(true, data.name)}</div>
</div>
${
  data.advisories.length
    ? `<ul class="evidence-list">${data.advisories
        .map(item => {
          const href = item.cveId ? `/cves/${escape(item.cveId)}` : escape(item.url);
          const badges = [
            item.isMalware ? '<span class="pill pill-danger">Malware</span>' : '',
            item.inKev ? '<span class="pill pill-danger">KEV</span>' : '',
            item.inEuvd ? '<span class="pill pill-warn">EUVD</span>' : '',
            item.severity ? `<span class="pill pill-muted">${escape(item.severity)}</span>` : '',
            item.epss != null && item.epss >= 0.05
              ? `<span class="pill pill-muted">EPSS ${(item.epss * 100).toFixed(0)}%</span>`
              : '',
            item.fixedVersions.length
              ? `<span class="pill pill-ok">Fix ${escape(item.fixedVersions[0]!)}</span>`
              : '',
          ]
            .filter(Boolean)
            .join('');
          return `<li><div><div class="row-title"><a href="${href}">${escape(item.cveId ?? item.id)}</a>${badges}</div><span>${escape(item.summary || item.aliases.join(', ') || 'See advisory details')}</span></div><div><a class="text-link" href="${escape(item.url)}">${escape(item.id)} ↗</a>${item.modifiedAt ? time(item.modifiedAt, true) : ''}</div></li>`;
        })
        .join('')}</ul>`
    : '<p class="notice">No known vulnerabilities or malware records found for this package in OMG’s index.</p>'
}
</section>`,
    false,
    packageDescription
  );
}

export function searchResultsPage(results: SearchResponse) {
  const totalMatches = results.packages.length + results.advisories.length;
  return layout(
    `Search: ${results.query}`,
    '/lookup',
    `<section class="subpage">
<a class="text-link" href="/">← Threats</a>
<div class="page-head"><div><h1>Search results</h1><p class="lede">${totalMatches ? `${number.format(totalMatches)} ${totalMatches === 1 ? 'match' : 'matches'}` : 'No matches'} for <strong>${escape(results.query)}</strong> across packages, CVEs, and malware advisories.</p></div><div class="head-search">${lookup(true, results.query)}</div></div>
${
  results.packages.length
    ? `<section class="editorial-section"><h2>Packages</h2><ul class="evidence-list">${results.packages
        .map(
          pkg =>
            `<li><div><div class="row-title"><a href="/package?ecosystem=${encodeURIComponent(pkg.ecosystem)}&amp;name=${encodeURIComponent(pkg.name)}">${escape(pkg.name)}</a><span class="pill pill-muted">${escape(pkg.ecosystem)}</span>${pkg.malware ? '<span class="pill pill-danger">Malware</span>' : ''}${pkg.inKev ? '<span class="pill pill-danger">KEV</span>' : ''}</div></div><div><span class="mono-cell">${number.format(pkg.advisories)} ${pkg.advisories === 1 ? 'advisory' : 'advisories'}</span></div></li>`
        )
        .join('')}</ul></section>`
    : ''
}
${
  results.advisories.length
    ? `<section class="editorial-section"><h2>CVEs &amp; advisories</h2><ul class="evidence-list">${results.advisories
        .map(
          adv =>
            `<li><div><div class="row-title"><a href="${escape(adv.url)}">${escape(adv.label)}</a>${adv.kind === 'malware' ? '<span class="pill pill-danger">Malware</span>' : ''}${adv.inKev ? '<span class="pill pill-danger">KEV</span>' : ''}</div><span>${escape(adv.meta)}</span></div><div><a class="text-link" href="${escape(adv.url)}">Inspect →</a></div></li>`
        )
        .join('')}</ul></section>`
    : ''
}
${
  !results.packages.length && !results.advisories.length
    ? '<p class="notice">No matching packages or CVEs found. Try an exact CVE ID (CVE-2026-12345) or package name (lodash, curl, openssl).</p>'
    : ''
}
</section>`,
    false,
    `Search results for ${results.query} across packages, CVEs, and malware advisories.`,
    'noindex, follow'
  );
}

export function message(title: string, description: string) {
  return layout(
    title,
    '/',
    `<section class="subpage"><a class="text-link" href="/">← Threats</a><h1>${escape(title)}</h1><p class="lede">${escape(description)}</p>
<a class="button subtle" href="/archive">Browse the CVE archive</a>${lookup()}</section>`,
    false,
    description,
    'noindex, follow'
  );
}
