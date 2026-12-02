BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '12s';

ALTER TABLE public.cve_osv_package_source
    ADD COLUMN IF NOT EXISTS backfill_offset bigint NOT NULL DEFAULT 32768 CHECK (backfill_offset >= 0),
    ADD COLUMN IF NOT EXISTS backfill_complete boolean NOT NULL DEFAULT false;

COMMIT;
