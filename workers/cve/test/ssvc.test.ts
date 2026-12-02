import assert from 'node:assert/strict';
import test from 'node:test';
import { extractCisaSsvc } from '../src/ssvc.ts';

test('extracts CISA Vulnrichment SSVC decision points from CVE JSON v5 ADP container', () => {
  const payload = JSON.stringify({
    containers: {
      cna: { title: 'Example' },
      adp: [
        {
          title: 'CISA ADP Vulnrichment',
          providerMetadata: { shortName: 'CISA-ADP' },
          metrics: [
            {
              other: {
                type: 'ssvc',
                content: {
                  timestamp: '2026-11-30T10:00:00Z',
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

  assert.deepEqual(extractCisaSsvc(payload), {
    provider: 'CISA-ADP',
    exploitation: 'active',
    automatable: 'yes',
    technicalImpact: 'total',
    timestamp: '2026-11-30T10:00:00Z',
  });
});

test('returns null when CVE record has no SSVC ADP container', () => {
  assert.equal(extractCisaSsvc('{"containers":{"cna":{}}}'), null);
  assert.equal(extractCisaSsvc('not json'), null);
});
