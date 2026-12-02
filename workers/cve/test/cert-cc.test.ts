import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCertCcAtom } from '../src/cert-cc.ts';

test('parses CERT/CC Atom entries, validates VU# URLs, and detects explicit exploitation', () => {
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <title>VU#123456: Critical gateway flaw (CVE-2026-77001)</title>
    <link href="https://www.kb.cert.org/vuls/id/123456" rel="alternate" />
    <published>2026-11-30T15:00:00Z</published>
    <updated>2026-11-30T16:30:00Z</updated>
    <summary>CERT/CC is aware that CVE-2026-77001 is actively exploited in the wild.</summary>
  </entry>
  <entry>
    <title>Untrusted link should be skipped (CVE-2026-77002)</title>
    <link href="https://example.com/vuls/id/999999" rel="alternate" />
    <published>2026-11-30T15:00:00Z</published>
    <updated>2026-11-30T15:00:00Z</updated>
  </entry>
</feed>`;

  const signals = parseCertCcAtom(xml);
  assert.deepEqual(signals, [
    {
      cve_id: 'CVE-2026-77001',
      advisory_url: 'https://www.kb.cert.org/vuls/id/123456',
      published: '2026-11-30T15:00:00.000Z',
      modified: '2026-11-30T16:30:00.000Z',
      exploited: true,
    },
  ]);
});
