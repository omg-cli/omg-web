BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '15s';

LOCK TABLE public.docs_analytics_utm_daily IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_publication_tables AS membership
    JOIN pg_catalog.pg_publication AS publication ON publication.pubname = membership.pubname
    WHERE membership.schemaname = 'public'
      AND membership.tablename = 'docs_analytics_utm_daily'
      AND (publication.pubupdate OR publication.pubdelete)
  ) THEN
    RAISE EXCEPTION 'docs_analytics_utm_daily requires a replica identity compatible with its publication before cutover';
  END IF;
END $$;

ALTER TABLE public.docs_analytics_utm_daily
  DROP CONSTRAINT docs_analytics_utm_daily_pkey,
  ALTER COLUMN utm_medium DROP NOT NULL,
  ALTER COLUMN utm_campaign DROP NOT NULL,
  ADD CONSTRAINT docs_analytics_utm_daily_group_key UNIQUE USING INDEX docs_analytics_utm_daily_group_uidx;

COMMIT;
