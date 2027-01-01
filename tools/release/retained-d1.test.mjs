import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import worker from '../../workers/retained-d1/worker.mjs';

test('retained D1 cleanup deletes only expired docs source rows and can be retried', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(
      'CREATE TABLE site_analytics_events (id INTEGER, event_type TEXT, properties TEXT, created_at INTEGER)'
    );
    const insert = db.prepare('INSERT INTO site_analytics_events VALUES (?, ?, ?, ?)');
    const cutoff = Date.UTC(2026, 8, 5);
    const scheduledTime = Date.UTC(2026, 11, 4);
    const fixtures = [
      ['pageview', '/docs', -1],
      ['click', '/docs/', -1],
      ['performance', '/docs/a', -1],
      ['pageview', '/docs/a', 0],
      ['pageview', '/docs/a', 1],
      ['pageview', '/docs-old', -1],
      ['error', '/docs/a', -1],
      ['form', '/docs', -1],
      ['pageview', null, -1],
      ['click', '/', -1],
    ];
    fixtures.forEach(([type, path, offset], id) => {
      insert.run(id, type, JSON.stringify({ path }), cutoff + offset);
    });
    const changes = [];
    const env = {
      RETAINED_DB: {
        prepare(sql) {
          const statement = db.prepare(sql);
          return {
            bind: value => ({
              run() {
                const meta = statement.run(value);
                changes.push(meta.changes);
                return { meta };
              },
            }),
          };
        },
      },
    };
    await worker.scheduled({ scheduledTime }, env);
    await worker.scheduled({ scheduledTime }, env);
    assert.deepEqual(changes, [3, 0]);
    assert.deepEqual(
      db
        .prepare('SELECT id FROM site_analytics_events ORDER BY id')
        .all()
        .map(row => row.id),
      [3, 4, 5, 6, 7, 8, 9]
    );
  } finally {
    db.close();
  }
});

test('retained cleanup runs daily against the production D1 binding only', () => {
  const config = JSON.parse(
    readFileSync(new URL('../../workers/retained-d1/wrangler.json', import.meta.url), 'utf8')
  );
  assert.deepEqual(config.triggers.crons, ['0 22 * * *']);
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.deepEqual(config.d1_databases, [
    {
      binding: 'RETAINED_DB',
      database_name: 'omg-platform',
      database_id: 'fee8ddab-fb4a-4be4-b8d2-8abb7c2db188',
    },
  ]);
});
