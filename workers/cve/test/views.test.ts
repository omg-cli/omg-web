import assert from 'node:assert/strict';
import test from 'node:test';
import { detail, home, packageView, searchResultsPage } from '../src/views.ts';

const NOW = Date.parse('2026-12-01T12:00:00.000Z');

test('threats tab (/) stays focused without feed-health or source-catalog clutter', () => {
  const html = home(null, NOW, 'threats');
  assert.ok(html.includes('Threats &amp; Zero-Days'));
  assert.ok(html.includes('telemetry-strip'));
  assert.ok(html.includes('href="/packages"'));
  assert.ok(html.includes('href="/sources"'));
  assert.ok(!html.includes('id="intake-chart"'));
  assert.ok(!html.includes('id="sources-catalog"'));
});

test('packages tab (/packages) renders ecosystem filter pills across runtimes and Linux distros', () => {
  const html = home(null, NOW, 'packages');
  assert.ok(html.includes('data-eco-filter="crates.io"'));
  assert.ok(html.includes('data-eco-filter="debian"'));
  assert.ok(html.includes('data-eco-filter="ubuntu"'));
  assert.ok(html.includes('data-eco-filter="alpine"'));
  assert.ok(html.includes('data-eco-filter="rpm"'));
  assert.ok(html.includes('data-eco-filter="suse"'));
  assert.ok(html.includes('data-eco-filter="wolfi"'));
  assert.ok(html.includes('data-eco-filter="linux"'));
});

test('protection tab (/protection) explains install-time enforcement, audit commands, and 13 runtimes', () => {
  const html = home(null, NOW, 'protection');
  assert.ok(html.includes('How OMG protects installs'));
  assert.ok(html.includes('Install-time enforcement flow'));
  assert.ok(html.includes('13 managed runtimes covered'));
  assert.ok(html.includes('v0.1.232'));
});

test('sources tab (/sources) renders feed health, intake chart, and full source attribution catalog', () => {
  const html = home(null, NOW, 'sources');
  assert.ok(html.includes('id="intake-chart"'));
  assert.ok(html.includes('id="feed-status"'));
  assert.ok(html.includes('NCSC-NL CSAF'));
  assert.ok(html.includes('CERT/CC Vulnerability Notes'));
  assert.ok(html.includes('CERT-FR (ANSSI) Alerts'));
  assert.ok(html.includes('Red Hat CSAF 2.0 VEX'));
  assert.ok(html.includes('RHEL, Rocky Linux &amp; AlmaLinux (OSV)'));
  assert.ok(html.includes('SUSE &amp; openSUSE (OSV)'));
  assert.ok(html.includes('Wolfi &amp; Chainguard (OSV)'));
  assert.ok(html.includes('Linux Kernel CNA (OSV)'));
  assert.ok(!html.includes('What OMG checks before installation'));
});

test('detail renders CISA Vulnrichment SSVC decision points from payload_json', () => {
  const payload = JSON.stringify({
    containers: {
      adp: [
        {
          providerMetadata: { shortName: 'CISA-ADP' },
          metrics: [
            {
              other: {
                type: 'ssvc',
                content: {
                  options: [
                    { Exploitation: 'active' },
                    { Automatable: 'yes' },
                    { 'Technical Impact': 'total' },
                  ],
                },
              },
            },
          ],
        },
      ],
    },
  });

  const html = detail(
    {
      schema_version: 1,
      provenance: {
        id: 'CVE-2026-55555',
        state: 'PUBLISHED',
        published_at: '2026-11-30T10:00:00.000Z',
        modified_at: '2026-11-30T12:00:00.000Z',
        fetched_at: '2026-11-30T12:03:00.000Z',
        payload_sha256: 'a'.repeat(64),
      },
      payload_json: payload,
      kev: null,
      kev_checked_at: '2026-12-01T11:55:00.000Z',
      kev_complete: true,
    },
    { zeroDay: null, vendor: [] },
    NOW
  );

  assert.ok(html.includes('CISA Vulnrichment SSVC'));
  assert.ok(html.includes('Exploitation: active'));
  assert.ok(html.includes('Automatable: yes'));
  assert.ok(html.includes('Impact: total'));
  assert.ok(html.includes('data-copy="CVE-2026-55555"'));
  assert.ok(html.includes('href="https://security.getomg.dev/cves/CVE-2026-55555"'));
  assert.ok(html.includes('property="og:title"'));
});

test('header and footer use security.getomg.dev canonical and link to security docs', () => {
  const html = home(null, NOW, 'threats');
  assert.ok(html.includes('<link rel="canonical" href="https://security.getomg.dev/">'));
  assert.ok(html.includes('href="https://getomg.dev/docs/security/">Security docs</a>'));
  assert.ok(html.includes('href="https://getomg.dev/security/">Security updates</a>'));
  assert.ok(html.includes('application/ld+json'));
  assert.ok(html.includes('SearchAction'));
  assert.ok(html.includes('data-quick-search="openssl"'));
  assert.ok(!html.includes('aria-current="false"'));
});

test('packageView renders canonical package URL, status badges, and fix versions', () => {
  const html = packageView({
    ecosystem: 'npm',
    name: 'lodash',
    malware: false,
    activelyExploited: true,
    advisories: [
      {
        id: 'GHSA-xxxx-yyyy-zzzz',
        cveId: 'CVE-2026-12345',
        isMalware: false,
        summary: 'Prototype pollution in merge helper',
        severity: 'HIGH',
        aliases: ['CVE-2026-12345'],
        fixedVersions: ['4.17.22'],
        modifiedAt: '2026-11-30T10:00:00.000Z',
        epss: 0.42,
        inKev: true,
        inEuvd: false,
        url: 'https://github.com/advisories/GHSA-xxxx-yyyy-zzzz',
      },
    ],
  });
  assert.ok(
    html.includes('href="https://security.getomg.dev/package?ecosystem=npm&amp;name=lodash"')
  );
  assert.ok(html.includes('Active exploitation'));
  assert.ok(html.includes('Fix 4.17.22'));
  assert.ok(html.includes('EPSS 42%'));
});

test('searchResultsPage sets noindex and shows match count across packages and advisories', () => {
  const html = searchResultsPage({
    query: 'curl',
    packages: [
      { ecosystem: 'Fedora:41', name: 'curl', advisories: 2, malware: false, inKev: true },
    ],
    advisories: [
      {
        id: 'CVE-2026-54321',
        kind: 'cve',
        label: 'CVE-2026-54321',
        meta: 'Published · 2026-12-01',
        url: '/cves/CVE-2026-54321',
        inKev: false,
      },
    ],
  });
  assert.ok(html.includes('<meta name="robots" content="noindex, follow">'));
  assert.ok(html.includes('2 matches for <strong>curl</strong>'));
  assert.ok(html.includes('href="/package?ecosystem=Fedora%3A41&amp;name=curl"'));
});
