import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCertFrFeed } from '../src/cert-fr.ts';

test('parses CERT-FR RSS alerts, validates official URLs, and detects active exploitation', () => {
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0"><channel>
  <item>
    <title><![CDATA[CERTFR-2026-ALE-019 : Vulnérabilité critique (CVE-2026-88123)]]></title>
    <link>https://www.cert.ssi.gouv.fr/alerte/CERTFR-2026-ALE-019/</link>
    <pubDate>Mon, 30 Nov 2026 14:00:00 +0000</pubDate>
    <description>Cette vulnérabilité CVE-2026-88123 est activement exploitée.</description>
  </item>
  <item>
    <title>Untrusted (CVE-2026-88124)</title>
    <link>https://evil.example/alerte/CERTFR-2026-ALE-020/</link>
    <pubDate>Mon, 30 Nov 2026 14:00:00 +0000</pubDate>
  </item>
</channel></rss>`;

  assert.deepEqual(parseCertFrFeed(xml), [
    {
      cve_id: 'CVE-2026-88123',
      advisory_url: 'https://www.cert.ssi.gouv.fr/alerte/CERTFR-2026-ALE-019/',
      published: '2026-11-30T14:00:00.000Z',
      modified: '2026-11-30T14:00:00.000Z',
      exploited: true,
    },
  ]);
});
