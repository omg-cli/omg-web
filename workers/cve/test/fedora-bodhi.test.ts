import assert from 'node:assert/strict';
import test from 'node:test';
import { parseFedoraBodhi, splitRpmNvr } from '../src/fedora-bodhi.ts';

test('splits RPM NVR strings with multi-hyphen package names', () => {
  assert.deepEqual(splitRpmNvr('python3-urllib3-2.2.3-1.fc41'), {
    name: 'python3-urllib3',
    version: '2.2.3-1.fc41',
  });
  assert.deepEqual(splitRpmNvr('curl-8.9.1-3.fc41'), {
    name: 'curl',
    version: '8.9.1-3.fc41',
  });
  assert.equal(splitRpmNvr('invalid'), null);
});

test('parses Fedora Bodhi stable security updates with CVE IDs and exact RPM fixed versions', () => {
  const records = parseFedoraBodhi(
    JSON.stringify({
      updates: [
        {
          updateid: 'FEDORA-2026-ab12cd34ef',
          date_pushed: '2026-12-01 10:15:00',
          date_modified: '2026-12-01 10:20:00',
          release: { name: 'F41' },
          builds: [{ nvr: 'curl-8.9.1-3.fc41' }],
          bugs: [{ title: 'CVE-2026-54321 curl: buffer over-read in HTTP/2' }],
        },
      ],
    })
  );

  assert.deepEqual(records, [
    {
      id: 'FEDORA-2026-ab12cd34ef',
      cveId: 'CVE-2026-54321',
      kind: 'reviewed',
      advisoryUrl: 'https://bodhi.fedoraproject.org/updates/FEDORA-2026-ab12cd34ef',
      published: '2026-12-01T10:15:00.000Z',
      modified: '2026-12-01T10:20:00.000Z',
      packages: [
        {
          ecosystem: 'Fedora:41',
          name: 'curl',
          range: '< 8.9.1-3.fc41',
          fixed: '8.9.1-3.fc41',
        },
      ],
    },
  ]);
});
