import assert from 'node:assert/strict';
import test from 'node:test';
import { parseNcscAdvisory, parseNcscChanges } from '../src/ncsc-nl.ts';

test('parses NCSC-NL CSAF changes manifest and ignores truncated trailing line', () => {
  const csv = [
    '"2026/ncsc-2026-0142.json","2026-11-30T14:22:00Z"',
    '"2026/ncsc-2026-0141.json","2026-11-30T11:10:00Z"',
    '"2026/ncsc-2026-0140.js',
  ].join('\n');

  const changes = parseNcscChanges(csv, true);
  assert.deepEqual(changes, [
    { path: '2026/ncsc-2026-0142.json', modified: '2026-11-30T14:22:00.000Z' },
    { path: '2026/ncsc-2026-0141.json', modified: '2026-11-30T11:10:00.000Z' },
  ]);
});

test('extracts CVE signals and explicit active exploitation from NCSC-NL CSAF document', () => {
  const doc = {
    document: {
      tracking: {
        id: 'NCSC-2026-0142',
        initial_release_date: '2026-11-30T12:00:00Z',
        current_release_date: '2026-11-30T14:22:00Z',
      },
    },
    vulnerabilities: [
      {
        cve: 'CVE-2026-99100',
        threats: [{ category: 'exploit_status', details: 'Actively exploited in the wild' }],
      },
      {
        cve: 'CVE-2026-99101',
        threats: [{ category: 'exploit_status', details: 'No known exploit' }],
      },
    ],
  };

  const signals = parseNcscAdvisory(JSON.stringify(doc), {
    path: '2026/ncsc-2026-0142.json',
    modified: '2026-11-30T14:22:00.000Z',
  });

  assert.deepEqual(signals, [
    {
      cve_id: 'CVE-2026-99100',
      advisory_url: 'https://advisories.ncsc.nl/advisory?id=NCSC-2026-0142',
      published: '2026-11-30T12:00:00.000Z',
      modified: '2026-11-30T14:22:00.000Z',
      exploited: true,
    },
    {
      cve_id: 'CVE-2026-99101',
      advisory_url: 'https://advisories.ncsc.nl/advisory?id=NCSC-2026-0142',
      published: '2026-11-30T12:00:00.000Z',
      modified: '2026-11-30T14:22:00.000Z',
      exploited: false,
    },
  ]);
});
