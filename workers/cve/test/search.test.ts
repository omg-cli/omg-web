import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeSearchQuery } from '../src/search.ts';

test('normalizes whitespace without changing package identifiers or literal punctuation', () => {
  assert.equal(normalizeSearchQuery('  Acme\tWidget \nServer  '), 'Acme Widget Server');
  assert.equal(normalizeSearchQuery('@scope/pkg%_name'), '@scope/pkg%_name');
  assert.equal(normalizeSearchQuery("Acme's tools"), "Acme's tools");
});

test('bounds the normalized query and rejects invalid PostgreSQL text', () => {
  assert.equal(normalizeSearchQuery(' '), null);
  assert.equal(normalizeSearchQuery('x'), null);
  assert.equal(normalizeSearchQuery('xz'), 'xz');
  assert.equal(normalizeSearchQuery('q'.repeat(120)), 'q'.repeat(120));
  assert.equal(normalizeSearchQuery('q'.repeat(121)), null);
  assert.equal(normalizeSearchQuery('bad\x00text'), null);
  assert.equal(normalizeSearchQuery('bad\uD800text'), null);
});
