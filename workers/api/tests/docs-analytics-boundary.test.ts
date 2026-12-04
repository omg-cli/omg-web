import '../src/cloudflare-test.d.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  env,
  createExecutionContext,
  waitOnExecutionContext,
  createScheduledController,
} from 'cloudflare:test';
import worker from '../src/worker';
import {
  handleDocsAnalytics,
  handleDocsAnalyticsDashboard,
  refreshDocsAnalyticsAggregates,
} from '../src/handlers/docs-analytics';
import { fetchWorker } from './test-utils';

const tables = [
  'docs_analytics_events',
  'docs_analytics_sessions',
  'docs_analytics_pageviews_daily',
  'docs_analytics_referrers_daily',
  'docs_analytics_utm_daily',
  'docs_analytics_interactions_daily',
  'docs_analytics_geo_daily',
  'docs_analytics_performance_daily',
];
afterEach(async () => {
  for (const table of tables) await env.DB.prepare(`DELETE FROM ${table}`).run();
  await env.DB.prepare('DELETE FROM site_analytics_events').run();
});

function request(empty: boolean) {
  return new Request('https://example.test/api/docs/analytics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      events: empty
        ? []
        : [
            {
              event_type: 'pageview',
              event_name: 'view',
              properties: { url: '/docs' },
              session_id: 'reader',
              timestamp: '2000-01-01T00:00:00Z',
            },
          ],
    }),
  });
}

describe('docs ingestion resource boundary', () => {
  it.each([
    [50, 200, 50],
    [51, 400, 0],
  ])('bounds a %i-event request before writing records', async (count, status, stored) => {
    const batch = new Request('https://example.test/api/docs/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: Array.from({ length: count }, () => ({
          event_type: 'pageview',
          event_name: 'view',
          session_id: 'reader',
          timestamp: '2000-01-01T00:00:00Z',
          properties: { url: '/docs' },
        })),
      }),
    });
    const response = await fetchWorker(batch);
    expect(response.status).toBe(status);
    const total = await env.DB.prepare('SELECT COUNT(*) AS total FROM docs_analytics_events').first(
      'total'
    );
    expect(total).toBe(stored);
  });

  it('applies the public ingestion budget per connecting IP before touching D1', async () => {
    const keys: string[] = [];
    for (const ip of ['192.0.2.1', '192.0.2.2', '192.0.2.1']) {
      const event = request(false);
      event.headers.set('CF-Connecting-IP', ip);
      const response = await fetchWorker(event, {
        ...env,
        API_RATE_LIMITER: {
          limit: async ({ key }: RateLimitOptions) => {
            keys.push(key);
            return { success: false };
          },
        },
        get DB() {
          throw new Error('Database opened before budget check');
        },
      });
      expect(response.status).toBe(429);
    }
    expect(keys).toEqual([
      'docs_analytics:192.0.2.1',
      'docs_analytics:192.0.2.2',
      'docs_analytics:192.0.2.1',
    ]);
  });

  it('stores delayed events under their server receipt time', async () => {
    const start = await env.DB.prepare('SELECT CURRENT_TIMESTAMP AS instant').first('instant');
    expect((await fetchWorker(request(false))).status).toBe(200);
    const row = await env.DB.prepare(
      'SELECT timestamp = created_at AND timestamp BETWEEN ? AND CURRENT_TIMESTAMP AS valid FROM docs_analytics_events'
    )
      .bind(start)
      .first('valid');
    expect(row).toBe(1);
  });

  it('applies seven-day event and thirty-day session retention only to raw records', async () => {
    for (const [session, age] of [
      ['older', '-1 minute'],
      ['newer', '+1 minute'],
    ]) {
      await env.DB.prepare(
        `INSERT INTO docs_analytics_sessions (session_id, first_seen_at, last_seen_at)
         VALUES (?, datetime('now','-30 days',?), CURRENT_TIMESTAMP)`
      )
        .bind(session, age)
        .run();
      await env.DB.prepare(
        `INSERT INTO docs_analytics_events (id,event_type,event_name,properties,timestamp,session_id,created_at)
         VALUES (?, 'pageview','view','{}',CURRENT_TIMESTAMP,?,datetime('now','-7 days',?))`
      )
        .bind(session, session, age)
        .run();
    }
    const groups = [
      ['docs_analytics_pageviews_daily', 'path', "'/docs'"],
      ['docs_analytics_performance_daily', 'path', "'/docs'"],
      ['docs_analytics_referrers_daily', 'referrer', "'direct'"],
      ['docs_analytics_geo_daily', 'country_code', "'US'"],
      ['docs_analytics_utm_daily', 'utm_source,utm_medium,utm_campaign', "'email','',''"],
      ['docs_analytics_interactions_daily', 'interaction_type,target', "'copy','example'"],
    ] as const;
    for (const [table, columns, values] of groups) {
      await env.DB.prepare(
        `INSERT INTO ${table} (date,${columns}) VALUES ('2000-01-01',${values})`
      ).run();
    }
    const ctx = createExecutionContext();
    await worker.scheduled(
      createScheduledController({ cron: '0 2 * * *', scheduledTime: Date.now() }),
      env,
      ctx
    );
    await waitOnExecutionContext(ctx);
    expect(
      await env.DB.prepare(
        "SELECT COUNT(*) FROM docs_analytics_pageviews_daily WHERE date = date('now')"
      ).first('COUNT(*)')
    ).toBe(0);
    expect(
      await env.DB.prepare(
        "SELECT pageviews FROM docs_analytics_referrers_daily WHERE referrer = 'direct' AND date = date('now')"
      ).first('pageviews')
    ).toBeGreaterThan(0);
    for (const table of ['docs_analytics_events', 'docs_analytics_sessions']) {
      expect((await env.DB.prepare(`SELECT session_id FROM ${table}`).all()).results).toEqual([
        { session_id: 'newer' },
      ]);
    }
    for (const [table] of groups) {
      expect(
        await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE date='2000-01-01'`).first(
          'n'
        )
      ).toBe(1);
    }
  });

  it('aggregates documentation CTA clicks without a legacy target property', async () => {
    const response = await fetchWorker(
      new Request('https://example.test/api/site/analytics/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          events: [
            {
              event_type: 'cta_click',
              event_name: 'cta_interaction',
              session_id: 'docs-reader',
              properties: {
                path: '/docs/install/',
                cta_type: 'install_command_copied',
                cta_label: 'Install command',
              },
            },
          ],
        }),
      })
    );
    expect(response.status).toBe(200);
    await refreshDocsAnalyticsAggregates(env.DB, Date.now());
    const dashboard = await handleDocsAnalyticsDashboard(
      new Request('https://example.test/api/docs/analytics/dashboard'),
      env
    );
    expect(dashboard.status).toBe(200);
    expect(await dashboard.json()).toMatchObject({
      top_interactions: [
        { interaction_type: 'cta_interaction', target: 'install_command_copied', count: 1 },
      ],
    });
  });
  it('includes collected site documentation traffic and excludes other paths', async () => {
    await expect(env.DB.prepare('DELETE FROM docs_analytics_source_events').run()).rejects.toThrow(
      /view/iu
    );
    const response = await fetchWorker(
      new Request('https://example.test/api/site/analytics/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-IPCountry': 'US' },
        body: JSON.stringify({
          events: ['/docs', '/docs/install/', '/docs-lookalike', '/pricing'].map(path => ({
            event_type: 'pageview',
            event_name: 'page_view',
            session_id: 'docs-reader',
            properties: {
              path,
              referrer: 'https://github.com/private-path?unused=value',
              utm: { source: 'newsletter' },
            },
          })),
        }),
      })
    );
    expect(response.status).toBe(200);
    await refreshDocsAnalyticsAggregates(env.DB, Date.now());
    await refreshDocsAnalyticsAggregates(env.DB, Date.now());
    const dashboard = await handleDocsAnalyticsDashboard(
      new Request('https://example.test/api/docs/analytics/dashboard?days=7'),
      env
    );
    expect(dashboard.status).toBe(200);
    expect(await dashboard.json()).toMatchObject({
      summary: { total_pageviews: 2 },
      top_pages: expect.arrayContaining([
        expect.objectContaining({ path: '/docs', views: 1 }),
        expect.objectContaining({ path: '/docs/install/', views: 1 }),
      ]),
      top_referrers: [expect.objectContaining({ referrer: 'github.com', pageviews: 2 })],
      utm_campaigns: [expect.objectContaining({ utm_source: 'newsletter', pageviews: 2 })],
      geographic: [expect.objectContaining({ country_code: 'US', pageviews: 2 })],
    });
    expect(
      await env.DB.prepare('SELECT COUNT(*) AS count FROM site_analytics_events').first('count')
    ).toBe(4);
    expect(
      await env.DB.prepare('SELECT COUNT(*) AS count FROM docs_analytics_events').first('count')
    ).toBe(0);
  });
  it.each([true, false])('does not schedule aggregates for empty=%s', async empty => {
    const ctx = createExecutionContext();
    const queries: string[] = [];
    const batch = vi.spyOn(env.DB, 'batch');
    const prepare = env.DB.prepare;
    env.DB.prepare = function (sql: string) {
      queries.push(sql);
      return prepare.call(env.DB, sql);
    };
    try {
      const response = await handleDocsAnalytics(request(empty), env, ctx);
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(200);
      expect(queries.some(query => /GROUP BY/i.test(query))).toBe(false);
      expect(batch).toHaveBeenCalledTimes(empty ? 0 : 1);
      if (empty) expect(queries).toHaveLength(0);
    } finally {
      batch.mockRestore();
      env.DB.prepare = prepare;
    }
  });

  it('refreshes today and yesterday idempotently including late writes', async () => {
    const now = Date.UTC(2026, 8, 13, 0, 5);
    for (const [id, date, session, duration] of [
      ['one', '2026-09-12 23:59:00', 'a', 100],
      ['two', '2026-09-12 23:59:30', 'a', 300],
      ['three', '2026-09-13 00:01:00', 'b', 200],
    ] as const) {
      await env.DB.prepare(
        `INSERT INTO docs_analytics_events (id, event_type, event_name, properties, timestamp, session_id, duration_ms) VALUES (?, 'pageview', 'view', ?, ?, ?, ?)`
      )
        .bind(
          id,
          JSON.stringify({ url: '/docs', country: 'US', utm: { source: 'newsletter' } }),
          date,
          session,
          duration
        )
        .run();
    }
    await refreshDocsAnalyticsAggregates(env.DB, now);
    await env.DB.prepare(
      `INSERT INTO docs_analytics_events (id, event_type, event_name, properties, timestamp, session_id, duration_ms) VALUES ('late', 'pageview', 'view', ?, '2026-09-12 23:59:59', 'c', 200)`
    )
      .bind(JSON.stringify({ url: '/docs', country: 'US', utm: { source: 'newsletter' } }))
      .run();
    await refreshDocsAnalyticsAggregates(env.DB, now);
    const ctx = createExecutionContext();
    await worker.scheduled(
      createScheduledController({ scheduledTime: now, cron: '*/5 * * * *' }),
      env,
      ctx
    );
    await waitOnExecutionContext(ctx);
    const rows = await env.DB.prepare(
      'SELECT date, views, unique_sessions, avg_time_on_page_ms FROM docs_analytics_pageviews_daily ORDER BY date'
    ).all();
    expect(rows.results).toEqual([
      { date: '2026-09-12', views: 3, unique_sessions: 2, avg_time_on_page_ms: 200 },
      { date: '2026-09-13', views: 1, unique_sessions: 1, avg_time_on_page_ms: 200 },
    ]);
    expect(
      (
        await env.DB.prepare('SELECT COUNT(*) AS count FROM docs_analytics_utm_daily').first<{
          count: number;
        }>()
      )?.count
    ).toBe(2);
  });
});
