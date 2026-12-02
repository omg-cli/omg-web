import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeSearchQuery } from '../src/search.ts';

test('normalizeSearchQuery trims valid queries and rejects too-short, too-long, or control chars', () => {
  assert.equal(normalizeSearchQuery('  curl  '), 'curl');
  assert.equal(normalizeSearchQuery('CVE-2026-12345'), 'CVE-2026-12345');
  assert.equal(normalizeSearchQuery(null), null);
  assert.equal(normalizeSearchQuery(' '), null);
  assert.equal(normalizeSearchQuery('a'), null);
  assert.equal(normalizeSearchQuery('a'.repeat(81)), null);
  assert.equal(normalizeSearchQuery('curl\nfoo'), null);
  assert.equal(normalizeSearchQuery('curl\u0000bar'), null);
  assert.equal(normalizeSearchQuery('curl\u007fbaz'), null);
});
