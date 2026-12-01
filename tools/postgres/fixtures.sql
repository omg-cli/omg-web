-- D1 baseline equivalent for the docs dashboard's optional performance samples.
CREATE TABLE docs_analytics_performance_daily (
  date text NOT NULL,
  path text NOT NULL,
  avg_load_time_ms bigint DEFAULT 0,
  p50_load_time_ms bigint DEFAULT 0,
  p95_load_time_ms bigint DEFAULT 0,
  p99_load_time_ms bigint DEFAULT 0,
  sample_count bigint DEFAULT 0,
  PRIMARY KEY (date, path)
);

-- PostgreSQL equivalent of the view in 027_scheduled_health_and_docs_source.sql.
CREATE VIEW docs_analytics_source_events AS
SELECT id, event_type, event_name, properties, timestamp, session_id, duration_ms
FROM docs_analytics_events
UNION ALL
SELECT id, CASE WHEN event_type = 'click' THEN 'interaction' ELSE event_type END, event_name,
       json_set(properties,
         '$.url', json_extract(properties, '$.path'),
         '$.referrer', COALESCE(json_extract(properties, '$.referrer_domain'), 'direct'),
         '$.country', COALESCE(country_code, 'XX'),
         '$.target', COALESCE(json_extract(properties, '$.target'),
           json_extract(properties, '$.cta_type'), event_name)),
       strftime('%Y-%m-%d %H:%M:%f', created_at / 1000.0, 'unixepoch'), session_id, duration_ms
FROM site_analytics_events
WHERE event_type IN ('pageview', 'click', 'performance')
  AND (json_extract(properties, '$.path') = '/docs'
       OR substr(json_extract(properties, '$.path'), 1, 6) = '/docs/');

INSERT INTO customers (id, email, admin)
VALUES ('fixture-admin', 'isolated@example.test', 1);
INSERT INTO licenses (id, customer_id, license_key, tier, max_machines, max_seats)
VALUES ('fixture-license', 'fixture-admin', 'fixture-key', 'team', 4, 5);
INSERT INTO sessions (id, customer_id, token, expires_at)
VALUES ('fixture-session', 'fixture-admin', 'fixture-bearer', datetime('now', '1 day'));
INSERT INTO usage_daily (id, license_id, date, commands_run, packages_installed)
VALUES ('fixture-usage', 'fixture-license', sqlite_date('now', '-1 day'), 12, 2);
INSERT INTO machines (id, license_id, machine_id, hostname, is_active, first_seen_at, last_seen_at)
VALUES ('fixture-device', 'fixture-license', 'fixture-machine', 'Fixture Machine', 1, datetime(), datetime());
INSERT INTO auth_user (id, name, email, email_verified)
VALUES ('fixture-admin', 'Fixture User', 'isolated@example.test', 1);
INSERT INTO auth_organization (id, name, slug, created_at, billing_customer_id)
VALUES ('fixture-org', 'Fixture Org', 'fixture-org', datetime(), 'fixture-admin');
INSERT INTO auth_member (id, organization_id, user_id, role, created_at)
VALUES ('fixture-member', 'fixture-org', 'fixture-admin', 'owner', datetime());
INSERT INTO analytics_events (id, event_type, event_name, properties, timestamp, session_id, machine_id, created_at)
VALUES ('fixture-duration', 'session_end', 'session_end', '{"duration_seconds":10}',
        datetime(), 'fixture-cli-session', 'fixture-machine', datetime());

INSERT INTO docs_analytics_events (id, event_type, event_name, properties, timestamp, session_id, created_at)
VALUES
  ('current-docs', 'pageview', 'page_read', '{"url":"/docs/installation/","country":"US"}',
   datetime(), 'fixture-docs-session', datetime()),
  ('expired-docs', 'pageview', 'page_read', '{"url":"/docs/old/"}',
   '2000-01-01 00:00:00', 'expired-session', '2000-01-01 00:00:00');
INSERT INTO site_analytics_events (id, event_type, event_name, properties, timestamp, session_id, visitor_id, created_at)
VALUES ('current-site-docs', 'pageview', 'page_read', '{"path":"/docs/installation/"}',
        floor(extract(epoch FROM now()) * 1000), 'fixture-site-session', 'fixture-visitor',
        floor(extract(epoch FROM now()) * 1000));
INSERT INTO audit_log (id, action, created_at)
VALUES ('expired-audit', 'fixture', '2000-01-01 00:00:00');
INSERT INTO stripe_events (id, stripe_event_id, event_type, processed, status, processed_at)
VALUES ('expired-stripe', 'fixture-event', 'fixture', 1, 'processed', '2000-01-01 00:00:00');
INSERT INTO marketing_offer_leads (id, email, status, created_at)
VALUES ('expired-lead', 'expired@example.test', 'failed', '2000-01-01 00:00:00');
