import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import { createTestHarness, unstable_readConfig as readConfig } from 'wrangler';
import { createPgD1 } from '../../shared/pg-d1.ts';
import { countCveInventory } from '../../workers/cve/src/inventory.ts';
import { searchCveInventory } from '../../workers/cve/src/search.ts';

const port = Number(process.env.OMG_TEST_POSTGRES_PORT);
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535, 'Set OMG_TEST_POSTGRES_PORT');
const database = 'omg_web_ci';
const connectionString = `postgres://omg_web_ci:local-fixture@127.0.0.1:${port}/${database}`;
const pg = postgres(connectionString, { max: 1, connect_timeout: 5 });
const bffSecret = 'isolated-bff-fixture';
const workerConfig = readConfig({
  config: fileURLToPath(new URL('../../workers/api/wrangler.toml', import.meta.url)),
});
assert.equal(workerConfig.vars.DEPLOYMENT_STAGE, 'prod');
assert.equal(workerConfig.vars.DB_BACKEND, 'postgres');
assert.ok(workerConfig.hyperdrive.some(binding => binding.binding === 'HYPERDRIVE'));

const server = createTestHarness({
  root: fileURLToPath(new URL('./', import.meta.url)),
  workers: [
    {
      config: {
        name: 'omg-web-postgres-test',
        main: workerConfig.main,
        compatibility_date: workerConfig.compatibility_date,
        compatibility_flags: workerConfig.compatibility_flags,
        vars: {
          DEPLOYMENT_STAGE: workerConfig.vars.DEPLOYMENT_STAGE,
          DB_BACKEND: workerConfig.vars.DB_BACKEND,
          BILLING_ENABLED: 'false',
          SVELTE_BFF_SECRET: bffSecret,
          JWT_SECRET: 'isolated-signing-fixture',
        },
        hyperdrive: [
          {
            binding: 'HYPERDRIVE',
            id: '00000000000000000000000000000000',
            localConnectionString: connectionString,
          },
        ],
        ratelimits: workerConfig.ratelimits,
      },
    },
  ],
});

before(async () => {
  await pg.begin(async sql => {
    const [identity] = await sql`SELECT current_database() AS name, current_user AS username`;
    assert.deepEqual(identity, { name: database, username: database });
    const [publicSchema] = await sql`
      SELECT COUNT(*)::int AS objects
      FROM pg_catalog.pg_class AS relation
      JOIN pg_catalog.pg_namespace AS namespace ON namespace.oid = relation.relnamespace
      WHERE namespace.nspname = 'public'
    `;
    assert.equal(publicSchema.objects, 0, 'Start with an empty PostgreSQL fixture database');
    for (const file of ['compatibility.sql', 'schema.sql', 'fixtures.sql']) {
      await sql.unsafe(await readFile(new URL(file, import.meta.url), 'utf8')).simple();
    }
    await sql`
      INSERT INTO docs_analytics_utm_daily (date, utm_source, utm_medium, utm_campaign, sessions, pageviews)
      VALUES ('2000-01-01', 'legacy-utm', 'email', 'initial', 3, 7)
    `;
  });
  for (const file of [
    '001_docs_utm_nullable_index.sql',
    '002_docs_utm_nullable_cutover.sql',
    '003_sqlite_time_helpers_utc.sql',
  ]) {
    const migration = await readFile(new URL(`migrations/${file}`, import.meta.url), 'utf8');
    await pg.unsafe(migration).simple();
  }
  await server.listen();
});

after(async () => {
  try {
    await server.close();
  } finally {
    await pg.end({ timeout: 5 });
  }
});

const admin = { Authorization: 'Bearer fixture-bearer' };
const service = { 'X-Internal-Call': 'service-binding', 'X-Admin-Secret': bffSecret };

async function request(path, { body, headers, status = 200 } = {}) {
  const response = await server.fetch(
    path,
    body === undefined
      ? { headers }
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify(body),
        }
  );
  const text = await response.text();
  assert.equal(response.status, status, `${path}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

test('SQLite-compatible dates use UTC in a non-UTC PostgreSQL session', async () => {
  await pg.begin(async sql => {
    await sql`SELECT set_config('TimeZone', 'America/Chicago', true)`;
    const [dates] = await sql`
      SELECT sqlite_date('2026-11-30 23:24:00') AS utc_wall_time,
             sqlite_date('2026-11-30T23:24:00-06:00') AS offset_instant,
             datetime('2026-03-07T12:00:00Z', '+1 day') AS across_dst,
             current_setting('TimeZone') AS session_timezone
    `;
    assert.deepEqual(dates, {
      utc_wall_time: '2026-11-30',
      offset_instant: '2026-12-01',
      across_dst: '2026-03-08 12:00:00',
      session_timezone: 'America/Chicago',
    });
  });
});

test('existing and new web accounts can reuse a Worker session and load their dashboard', async () => {
  for (const identity of [
    { email: 'isolated@example.test', role: 'admin', betterAuthUserId: 'fixture-admin' },
    { email: 'new-web-session@example.test', role: 'user', betterAuthUserId: 'new-fixture-user' },
  ]) {
    const options = { body: identity, headers: service };
    const first = await request('/api/internal/site-session', options);
    const second = await request('/api/internal/site-session', options);
    assert.equal(second.token, first.token);
    assert.equal(second.customerId, first.customerId);
    const dashboard = await request('/api/dashboard', {
      headers: { Authorization: `Bearer ${second.token}` },
    });
    assert.equal(dashboard.user.email, identity.email);
    assert.equal(dashboard.user.id, second.customerId);
    assert.equal(dashboard.is_admin, identity.role === 'admin');
    const [sessions] = await pg`
      SELECT COUNT(*)::int AS total FROM sessions
      WHERE customer_id = ${second.customerId} AND token_hash IS NOT NULL
    `;
    assert.equal(sessions.total, 1);
  }
  await request('/api/dashboard', { status: 401 });
  const dashboard = await request('/api/dashboard', { headers: admin });
  assert.equal(dashboard.license.id, 'fixture-license');
  assert.equal(dashboard.machines[0]?.hostname, 'Fixture Machine');
  assert.equal(dashboard.usage.total_commands, 12);
  await request('/api/get-license?email=isolated@example.test', { headers: admin });
});

test('site analytics accumulates repeat events for the same visitor', async () => {
  const event = {
    event_type: 'pageview',
    event_name: 'fixture_pageview',
    session_id: 'fixture-web-session',
    timestamp: Date.now(),
    properties: { path: '/dashboard/' },
  };
  for (const expectedCount of [1, 2]) {
    const result = await request('/api/site/analytics/track', { body: { events: [event] } });
    assert.equal(result.processed, 1);
    const [visitor] = await pg`
      SELECT page_count::int AS total FROM site_analytics_realtime WHERE session_id = ${event.session_id}
    `;
    assert.equal(visitor.total, expectedCount);
  }
});

test('admin analytics reads numeric durations and account metrics', async () => {
  const analytics = await request('/api/admin/analytics', { headers: admin });
  assert.equal(analytics.sessions.avg_duration_seconds, 10);
  assert.equal(analytics.sessions.total_30d, 1);
  await request('/api/admin/advanced-metrics', { headers: admin });
  await request('/api/admin/users?search=isolated', { headers: admin });
  await request('/api/admin/organizations', { headers: admin });
  await request('/api/admin/organizations/support?slug=fixture-org', { headers: admin });
  await request('/api/internal/organization-usage', {
    headers: service,
    body: { userId: 'fixture-admin', organizationId: 'fixture-org' },
  });
});

test('CLI usage retries preserve the highest counters and record the achievement once', async () => {
  for (const count of [30, 5]) {
    await request('/api/report-usage', {
      body: {
        license_key: 'fixture-key',
        commands_run: count,
        machine_id: 'fixture-machine',
        installed_packages: { curl: count },
        runtime_usage_counts: { node: count },
        achievements: ['first_command'],
      },
    });
  }
  const [counters] = await pg`
    SELECT usage.commands_run::int AS commands,
           packages.usage_count::int AS packages,
           runtimes.usage_count::int AS runtimes,
           (SELECT COUNT(*)::int FROM achievements WHERE achievement_id = 'first_command') AS achievements
    FROM usage_daily AS usage
    JOIN usage_package_daily AS packages USING (license_id, date)
    JOIN usage_runtime_daily AS runtimes USING (license_id, date)
    WHERE usage.license_id = 'fixture-license' AND packages.package_name = 'curl'
      AND runtimes.runtime = 'node'
    ORDER BY usage.date LIMIT 1
  `;
  assert.deepEqual(counters, { commands: 30, packages: 30, runtimes: 30, achievements: 1 });
});

test('both production schedules persist successful receipts, aggregate docs, and clean up stale data', async () => {
  const frequent = '*/5 * * * *';
  const daily = '0 2 * * *';
  assert.deepEqual(workerConfig.triggers.crons.toSorted(), [frequent, daily]);
  await request('/health/scheduled', { status: 503 });
  const worker = server.getWorker();
  const first = await worker.scheduled({ cron: frequent });
  assert.equal(first.outcome, 'ok');
  const frequentTasks = await pg`
    SELECT task FROM scheduled_task_health WHERE last_attempt_succeeded = 1 ORDER BY task
  `;
  assert.deepEqual(
    Array.from(frequentTasks, row => row.task),
    ['docs_analytics.aggregate', 'stripe_inbox.health']
  );
  const [docs] = await pg`
    SELECT SUM(views)::int AS views FROM docs_analytics_pageviews_daily
    WHERE path = '/docs/installation/'
  `;
  assert.equal(docs.views, 2);
  assert.equal(
    (await pg`SELECT id FROM docs_analytics_events WHERE id = 'expired-docs'`).length,
    1
  );

  const second = await worker.scheduled({ cron: daily });
  assert.equal(second.outcome, 'ok');
  const dailyTasks = await pg`
    SELECT task FROM scheduled_task_health WHERE last_attempt_succeeded = 1 ORDER BY task
  `;
  assert.deepEqual(
    Array.from(dailyTasks, row => row.task),
    [
      'analytics_retention.cleanup',
      'audit_log.cleanup',
      'docs_analytics.aggregate',
      'marketing_offer.cleanup',
      'stripe_events.cleanup',
      'stripe_inbox.health',
    ]
  );
  const [stale] = await pg`
    SELECT
      (SELECT COUNT(*)::int FROM docs_analytics_events WHERE id = 'expired-docs') AS docs,
      (SELECT COUNT(*)::int FROM audit_log WHERE id = 'expired-audit') AS audit,
      (SELECT COUNT(*)::int FROM stripe_events WHERE id = 'expired-stripe') AS stripe,
      (SELECT COUNT(*)::int FROM marketing_offer_leads WHERE id = 'expired-lead') AS leads
  `;
  assert.deepEqual(stale, { docs: 0, audit: 0, stripe: 0, leads: 0 });
  assert.deepEqual(await request('/health/scheduled'), { status: 'ok' });
});

test('the adapter reads table metadata and rolls back a failed batch', async () => {
  const connection = createPgD1(connectionString);
  try {
    const columns = await connection.db.prepare('PRAGMA table_info(auth_session)').all();
    assert.ok(columns.results.some(column => column.name === 'expires_at'));
    await connection.db.exec('CREATE TEMP TABLE rollback_proof (id integer PRIMARY KEY)');
    const insert = connection.db.prepare('INSERT INTO rollback_proof VALUES (?)').bind(1);
    await assert.rejects(connection.db.batch([insert, insert]), { code: '23505' });
    assert.equal(
      await connection.db.prepare('SELECT COUNT(*) AS count FROM rollback_proof').first('count'),
      0
    );
  } finally {
    await connection.close();
  }
});

test('counts live publications and searches current stored advisory evidence', async () => {
  await pg`CREATE TABLE public.source_record (
    id text PRIMARY KEY, source text NOT NULL, state text NOT NULL, published_at text,
    modified_at text NOT NULL DEFAULT '2026-11-30T16:15:00.000Z', payload_jsonb jsonb, payload_raw text
  )`;
  await pg`
    INSERT INTO public.source_record (id, source, state, published_at)
    SELECT 'recent-' || n, 'cve', 'PUBLISHED', '2026-11-30T16:24:59.999Z'
      FROM generate_series(1, 150) n
  `;
  await pg`INSERT INTO public.source_record (id, source, state, published_at) VALUES
    ('boundary', 'cve', 'PUBLISHED', '2026-11-29T16:25:00.000Z'),
    ('old', 'cve', 'PUBLISHED', '2026-11-29T16:24:59.999Z'),
    ('future', 'cve', 'PUBLISHED', '2026-11-30T16:25:00.001Z'),
    ('rejected', 'cve', 'REJECTED', '2026-11-30T16:15:00.000Z'),
    ('other-source', 'other', 'PUBLISHED', '2026-11-30T16:15:00.000Z')`;

  assert.deepEqual(await countCveInventory(pg, new Date('2026-11-30T16:25:00.000Z')), {
    asOf: '2026-11-30T16:25:00.000Z',
    windowStart: '2026-11-29T16:25:00.000Z',
    stored: 154,
    published: 151,
  });

  for (const migration of ['0003_package_advisories.sql', '0005_osv_packages.sql']) {
    const sql = await readFile(
      new URL(`../../workers/cve/sql/${migration}`, import.meta.url),
      'utf8'
    );
    await pg.unsafe(sql);
  }
  const payload = JSON.stringify({
    containers: { cna: { affected: [{ vendor: 'Example', product: 'vuln%_widget' }] } },
  });
  await pg`INSERT INTO public.source_record (id, source, state, published_at, payload_jsonb, payload_raw)
    VALUES
    ('CVE-2026-12345', 'cve', 'PUBLISHED', '2026-11-29T16:20:00.000Z', ${pg.json(payload)}, ${payload}),
    ('CVE-2026-12346', 'cve', 'PUBLISHED', '2026-11-29T16:20:00.000Z', NULL, 'malformed fixture'),
    ('CVE-2026-12347', 'cve', 'PUBLISHED', '2026-11-29T16:20:00.000Z', NULL, ${payload})`;
  await pg`INSERT INTO public.cve_package_advisory (
    id, cve_id, kind, advisory_url, published_at, updated_at, observed_at, packages
  ) VALUES (
    'GHSA-1234-abcd-5678', 'CVE-2026-12345', 'reviewed',
    'https://github.com/advisories/GHSA-1234-abcd-5678', '2026-11-29T16:20:00Z',
    '2026-11-30T16:15:00Z', '2026-11-30T16:15:00Z',
    ${pg.json([{ ecosystem: 'npm', name: 'vuln%_widget' }])}
  )`;
  const matches = await searchCveInventory(
    pg,
    'VULN%_WIDGET',
    new Date('2026-11-30T16:25:00.000Z')
  );
  assert.deepEqual(matches.cves, [
    { id: 'CVE-2026-12347', title: 'vuln%_widget', modifiedAt: '2026-11-30T16:15:00.000Z' },
    { id: 'CVE-2026-12345', title: 'vuln%_widget', modifiedAt: '2026-11-30T16:15:00.000Z' },
  ]);
  assert.deepEqual(
    matches.packages.map(row => [row.id, row.ecosystem, row.name]),
    [['GHSA-1234-abcd-5678', 'npm', 'vuln%_widget']]
  );
});

function rollupMetrics(rows) {
  return rows.map(({ group_type, total, sessions, duration }) => ({
    group_type,
    total,
    sessions,
    duration,
  }));
}

test('overlapping docs rollups wait for the reporting day lock before reading events', async () => {
  const scheduledTime = Date.now();
  const day = new Date(scheduledTime).toISOString().slice(0, 10);
  const path = '/docs/rollup-wait-proof/';
  let completion;
  try {
    await pg.begin(async sql => {
      await sql`SELECT pg_advisory_xact_lock(hashtext('omg-saas/docs-analytics'), hashtext(${day}))`;
      completion = server
        .getWorker()
        .scheduled({ cron: '*/5 * * * *', scheduledTime: new Date(scheduledTime) });

      const deadline = Date.now() + 5_000;
      for (;;) {
        const [{ blocked }] = await sql`
          SELECT EXISTS (
            SELECT 1
              FROM pg_locks
             WHERE locktype = 'advisory' AND NOT granted
               AND pg_backend_pid() = ANY(pg_blocking_pids(pid))
          ) AS blocked
        `;
        if (blocked) break;
        assert.ok(
          Date.now() < deadline,
          'The scheduled rollup did not wait on the reporting day lock'
        );
        await delay(25);
      }

      await sql`
        INSERT INTO docs_analytics_events (id, event_type, event_name, properties, timestamp, session_id)
        VALUES ('rollup-wait-proof', 'pageview', 'page_read', ${JSON.stringify({ url: path })},
                ${new Date(scheduledTime).toISOString()}, 'fixture-wait')
      `;
    });
  } finally {
    if (completion) assert.equal((await completion).outcome, 'ok');
  }

  const [rollup] = await pg`
    SELECT views FROM docs_analytics_pageviews_daily WHERE date = ${day} AND path = ${path}
  `;
  assert.equal(Number(rollup?.views), 1);
});

test('docs rollups preserve unchanged tuples and remove groups whose source was deleted', async () => {
  const properties = {
    url: '/docs/rollup-proof/',
    country: 'CA',
    referrer: 'fixture-referrer.test',
    utm: { source: 'fixture-news', medium: 'email', campaign: 'release' },
  };
  await pg`
    INSERT INTO docs_analytics_events (id, event_type, event_name, properties, timestamp, session_id, duration_ms)
    VALUES ('rollup-proof-one', 'pageview', 'page_read', ${JSON.stringify(properties)}, datetime(), 'fixture-a', 101),
           ('rollup-proof-two', 'pageview', 'page_read', ${JSON.stringify(properties)}, datetime(), 'fixture-a', 102),
           ('rollup-proof-cta', 'interaction', 'copy_example', '{"target":"rollup-proof"}', datetime(), 'fixture-a', NULL)
  `;
  async function refresh() {
    const result = await server.getWorker().scheduled({ cron: '*/5 * * * *' });
    assert.equal(result.outcome, 'ok');
  }
  async function rollups() {
    const rows = await pg`
      SELECT 'pageviews' AS group_type, xmin::text, xmax::text, ctid::text, views::int AS total,
             unique_sessions::int AS sessions, avg_time_on_page_ms::int AS duration
      FROM docs_analytics_pageviews_daily WHERE path = '/docs/rollup-proof/'
      UNION ALL
      SELECT 'referrers', xmin::text, xmax::text, ctid::text, pageviews::int, sessions::int, NULL
      FROM docs_analytics_referrers_daily WHERE referrer = 'fixture-referrer.test'
      UNION ALL
      SELECT 'utm', xmin::text, xmax::text, ctid::text, pageviews::int, sessions::int, NULL
      FROM docs_analytics_utm_daily WHERE utm_source = 'fixture-news'
      UNION ALL
      SELECT 'interactions', xmin::text, xmax::text, ctid::text, count::int, NULL, NULL
      FROM docs_analytics_interactions_daily WHERE target = 'rollup-proof'
      UNION ALL
      SELECT 'geo', xmin::text, xmax::text, ctid::text, pageviews::int, sessions::int, NULL
      FROM docs_analytics_geo_daily WHERE country_code = 'CA'
      ORDER BY group_type
    `;
    return Array.from(rows);
  }
  await Promise.all([refresh(), refresh()]);
  const initial = await rollups();
  assert.deepEqual(rollupMetrics(initial), [
    { group_type: 'geo', total: 2, sessions: 1, duration: null },
    { group_type: 'interactions', total: 1, sessions: null, duration: null },
    { group_type: 'pageviews', total: 2, sessions: 1, duration: 102 },
    { group_type: 'referrers', total: 2, sessions: 1, duration: null },
    { group_type: 'utm', total: 2, sessions: 1, duration: null },
  ]);

  await refresh();
  assert.deepEqual(await rollups(), initial);

  await pg`DELETE FROM docs_analytics_events WHERE id = 'rollup-proof-one'`;
  await refresh();
  const updated = await rollups();
  assert.deepEqual(
    rollupMetrics(updated),
    rollupMetrics(initial).map(group => ({ ...group, total: 1 }))
  );
  assert.deepEqual(updated[1], initial[1]);

  await pg`DELETE FROM docs_analytics_events WHERE id IN ('rollup-proof-two', 'rollup-proof-cta')`;
  await refresh();
  assert.deepEqual(await rollups(), []);
});

test('docs rollups preserve missing and blank UTM dimensions as distinct groups', async () => {
  const [legacy] = await pg`
    SELECT utm_medium AS medium, utm_campaign AS campaign, sessions::int, pageviews::int
    FROM docs_analytics_utm_daily WHERE date = '2000-01-01' AND utm_source = 'legacy-utm'
  `;
  assert.deepEqual(legacy, { medium: 'email', campaign: 'initial', sessions: 3, pageviews: 7 });
  const result = await request('/api/site/analytics/track', {
    body: {
      events: [
        { utm: {}, session: 'utm-missing-a' },
        { utm: {}, session: 'utm-missing-b' },
        { utm: { medium: '', campaign: '' }, session: 'utm-blank' },
        { utm: { medium: 'email' }, session: 'utm-email' },
        { utm: { campaign: 'launch' }, session: 'utm-launch' },
      ].map(({ utm, session }) => ({
        event_type: 'pageview',
        event_name: 'utm_pageview',
        session_id: session,
        properties: { path: '/docs/utm-proof/', utm: { source: 'utm-proof', ...utm } },
      })),
    },
  });
  assert.equal(result.processed, 5);

  async function refresh() {
    const scheduled = await server.getWorker().scheduled({ cron: '*/5 * * * *' });
    assert.equal(scheduled.outcome, 'ok');
    const rows = await pg`
      SELECT utm_medium AS medium, utm_campaign AS campaign, sessions::int, pageviews::int,
             xmin::text, xmax::text, ctid::text
      FROM docs_analytics_utm_daily
      WHERE utm_source = 'utm-proof'
      ORDER BY medium NULLS FIRST, campaign NULLS FIRST
    `;
    return Array.from(rows);
  }

  const initial = await refresh();
  assert.deepEqual(
    initial.map(({ medium, campaign, sessions, pageviews }) => ({
      medium,
      campaign,
      sessions,
      pageviews,
    })),
    [
      { medium: null, campaign: null, sessions: 2, pageviews: 2 },
      { medium: null, campaign: 'launch', sessions: 1, pageviews: 1 },
      { medium: '', campaign: '', sessions: 1, pageviews: 1 },
      { medium: 'email', campaign: null, sessions: 1, pageviews: 1 },
    ]
  );
  const dashboard = await request('/api/docs/analytics/dashboard?days=7', { headers: admin });
  assert.ok(
    dashboard.utm_campaigns.some(
      group =>
        group.utm_source === 'utm-proof' && group.utm_medium === null && group.utm_campaign === null
    )
  );
  assert.ok(
    dashboard.utm_campaigns.some(
      group =>
        group.utm_source === 'utm-proof' && group.utm_medium === '' && group.utm_campaign === ''
    )
  );
  assert.deepEqual(await refresh(), initial);

  await pg`DELETE FROM site_analytics_events WHERE session_id = 'utm-missing-a'`;
  const updated = await refresh();
  assert.deepEqual(updated.slice(1), initial.slice(1));
  assert.equal(updated[0].sessions, 1);
  assert.equal(updated[0].pageviews, 1);

  await pg`DELETE FROM site_analytics_events WHERE session_id = 'utm-missing-b'`;
  assert.deepEqual(await refresh(), initial.slice(1));
});

test('legacy docs events without required dimensions feed their other eligible rollups', async () => {
  const timestamp = new Date().toISOString();
  const properties = {
    referrer: 'incomplete-dimensions.test',
    utm: { source: 'incomplete-dimensions' },
  };
  const result = await request('/api/docs/analytics', {
    headers: { 'CF-IPCountry': 'NZ' },
    body: {
      events: [
        {
          event_type: 'pageview',
          event_name: 'pageview',
          properties,
          session_id: 'no-url',
          timestamp,
        },
        {
          event_type: 'interaction',
          event_name: 'no-target',
          properties: {},
          session_id: 'no-target',
          timestamp,
        },
      ],
    },
  });
  assert.equal(result.processed, 2);
  await pg`
    INSERT INTO docs_analytics_events (id, event_type, event_name, properties, timestamp, session_id)
    VALUES ('no-country', 'pageview', 'pageview',
            ${JSON.stringify({ ...properties, url: '/docs/no-country/' })}, datetime(), 'no-country')
  `;

  const scheduled = await server.getWorker().scheduled({ cron: '*/5 * * * *' });
  assert.equal(scheduled.outcome, 'ok');
  const [metrics] = await pg`
    SELECT
      (SELECT COUNT(*)::int FROM docs_analytics_events WHERE session_id IN ('no-url', 'no-target', 'no-country')) AS source,
      (SELECT SUM(views)::int FROM docs_analytics_pageviews_daily WHERE path = '/docs/no-country/') AS path,
      (SELECT SUM(pageviews)::int FROM docs_analytics_referrers_daily WHERE referrer = 'incomplete-dimensions.test') AS referrer,
      (SELECT SUM(pageviews)::int FROM docs_analytics_utm_daily WHERE utm_source = 'incomplete-dimensions') AS utm,
      (SELECT SUM(pageviews)::int FROM docs_analytics_geo_daily WHERE country_code = 'NZ') AS country,
      (SELECT COUNT(*)::int FROM docs_analytics_interactions_daily WHERE interaction_type = 'no-target') AS interactions
  `;
  assert.deepEqual(metrics, {
    source: 3,
    path: 1,
    referrer: 2,
    utm: 2,
    country: 1,
    interactions: 0,
  });
});
