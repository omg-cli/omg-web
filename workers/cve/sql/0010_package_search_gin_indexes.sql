-- Run each CONCURRENTLY statement outside a transaction wrapper.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX CONCURRENTLY IF NOT EXISTS osv_package_advisory_name_trgm_gin
    ON public.osv_package_advisory USING GIN (lower(package_name) gin_trgm_ops);

CREATE INDEX CONCURRENTLY IF NOT EXISTS cve_osv_package_advisory_packages_gin
    ON public.cve_osv_package_advisory USING GIN (packages jsonb_path_ops)
    WHERE withdrawn_at IS NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS cve_package_advisory_packages_gin
    ON public.cve_package_advisory USING GIN (packages jsonb_path_ops)
    WHERE withdrawn_at IS NULL;
