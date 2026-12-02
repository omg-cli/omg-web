import assert from 'node:assert/strict';
import test from 'node:test';
import { parseRedHatChanges, parseRedHatVex } from '../src/redhat-csaf.ts';

test('parses Red Hat CSAF VEX changes.csv and skips truncated trailing line', () => {
  const csv = [
    '"2026/cve-2026-44100.json","2026-11-30T18:00:00Z"',
    '"2026/cve-2026-44099.json","2026-11-30T15:30:00Z"',
    '"2026/cve-2026-44098.js',
  ].join('\n');

  const changes = parseRedHatChanges(csv, true);
  assert.deepEqual(changes, [
    { path: '2026/cve-2026-44100.json', modified: '2026-11-30T18:00:00.000Z' },
    { path: '2026/cve-2026-44099.json', modified: '2026-11-30T15:30:00.000Z' },
  ]);
});

test('extracts CVE signal and exploit status from Red Hat CSAF VEX document', () => {
  const doc = {
    document: {
      tracking: {
        id: 'CVE-2026-44100',
        initial_release_date: '2026-11-30T12:00:00Z',
        current_release_date: '2026-11-30T18:00:00Z',
      },
    },
    vulnerabilities: [
      {
        cve: 'CVE-2026-44100',
        threats: [
          { category: 'exploit_status', details: 'Actively exploited in the wild (CISA KEV)' },
        ],
      },
    ],
  };

  assert.deepEqual(
    parseRedHatVex(JSON.stringify(doc), {
      path: '2026/cve-2026-44100.json',
      modified: '2026-11-30T18:00:00.000Z',
    }),
    [
      {
        cve_id: 'CVE-2026-44100',
        advisory_url: 'https://access.redhat.com/security/cve/CVE-2026-44100',
        published: '2026-11-30T12:00:00.000Z',
        modified: '2026-11-30T18:00:00.000Z',
        exploited: true,
      },
    ]
  );
});
