BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '12s';

ALTER TABLE public.cve_osv_package_advisory
    DROP CONSTRAINT IF EXISTS cve_osv_package_advisory_check;

ALTER TABLE public.cve_osv_package_advisory
    ADD CONSTRAINT cve_osv_package_advisory_check
    CHECK (
        advisory_url = 'https://osv.dev/vulnerability/' || id
        OR advisory_url = 'https://bodhi.fedoraproject.org/updates/' || id
    );

ALTER TABLE public.cve_osv_package_source
    DROP CONSTRAINT IF EXISTS cve_osv_package_source_ecosystem_check;

ALTER TABLE public.cve_osv_package_source
    ADD CONSTRAINT cve_osv_package_source_ecosystem_check
    CHECK (ecosystem IN (
        'npm', 'PyPI', 'crates.io', 'Go', 'RubyGems', 'Packagist',
        'NuGet', 'Maven', 'Hex', 'SwiftURL',
        'Debian', 'Ubuntu', 'Alpine', 'Fedora', 'Red Hat', 'Rocky Linux',
        'AlmaLinux', 'SUSE', 'openSUSE', 'Wolfi', 'Chainguard', 'Linux',
        '[EMPTY]'
    ));

COMMIT;
