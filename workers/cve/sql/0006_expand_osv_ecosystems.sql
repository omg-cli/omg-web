BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '12s';

ALTER TABLE public.cve_osv_package_source
    DROP CONSTRAINT IF EXISTS cve_osv_package_source_ecosystem_check;

ALTER TABLE public.cve_osv_package_source
    ADD CONSTRAINT cve_osv_package_source_ecosystem_check
    CHECK (ecosystem IN ('npm', 'PyPI', 'crates.io', 'Go', 'Debian', 'Ubuntu', 'Alpine', '[EMPTY]'));

COMMIT;
