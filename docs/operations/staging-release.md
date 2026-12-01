# Staging release command

Use the authenticated local GitHub CLI and Wrangler installation. The command
does not read deployed secret values or require copying them into GitHub Actions.
Run it from a clean checkout whose exact commit passed all required CI jobs. The output
directory must be new and outside the repository, with an existing parent.

```bash
# Read-only readiness check; no deployment without --deploy.
npm run release:staging -- --ci-run RUN_ID --output /absolute/path/to/new-receipts

# After the readiness check passes, use a second new receipt directory.
npm run release:staging -- --ci-run RUN_ID --output /absolute/path/to/new-release --deploy
```

CI explicitly checks out and verifies the source commit in each required job. The release
command checks the run's repository, source SHA, workflow, completed status, and
successful `check`, `e2e-anonymous`, and `postgres-integration` jobs, each with a
successful source-verification step. Current `main` must be an
ancestor of the candidate; merge any newer changes and rerun CI before publishing.

The PostgreSQL job starts a fresh database on the GitHub runner with synthetic
fixtures. To rerun it locally, point `OMG_TEST_POSTGRES_PORT` at a loopback
PostgreSQL instance with an empty `omg_web_ci` database, user `omg_web_ci`, and
password `local-fixture`, then run `npm run test:postgres`. Each run needs a fresh
database. The fixture covers the schema used by these tests and local equivalents
of the SQL compatibility helpers.

### Docs analytics UTM migration

Apply the PostgreSQL migration in each target database before promoting the API
Worker that changes the docs rollups. PostgreSQL 15 or later is required. The
existing UTM primary key must be the one in the integration schema. Check for
foreign keys that reference it and logical publications that publish updates or
deletes from the rollup table. Resolve those dependencies before starting. The
cutover refuses to proceed for those publications, and PostgreSQL rejects a
primary-key drop with dependent foreign keys. Physical replicas need no schema
step of their own. Keep the same replica identity settings.

1. Run [001_docs_utm_nullable_index.sql](../../tools/postgres/migrations/001_docs_utm_nullable_index.sql)
   on the database primary in its own session outside any transaction wrapper.
   Confirm that `docs_analytics_utm_daily_group_uidx` is valid before proceeding.
   A failed concurrent build can leave an invalid index. Inspect it, remove the
   invalid index concurrently, and retry the build.
2. Run [002_docs_utm_nullable_cutover.sql](../../tools/postgres/migrations/002_docs_utm_nullable_cutover.sql)
   with error stopping enabled. It swaps the old primary key for the prepared
   unique index and allows `NULL` in the two optional dimensions. The cutover
   locks the table briefly and rolls back on a lock timeout. The date and source
   stay required. The index treats `NULL` keys as equal and keeps blank strings
   distinct.
3. Promote the API Worker and check `/health/scheduled` after the next aggregate.
   A Worker rollback can use the migrated schema. Restoring the old primary key
   is only possible when there are no rows with `NULL` in either dimension. Once
   such rows exist, restoring the old key requires an approved data recovery plan.

### SQLite-compatible PostgreSQL timestamps

[003_sqlite_time_helpers_utc.sql](../../tools/postgres/migrations/003_sqlite_time_helpers_utc.sql)
sets UTC on the timestamp parser and modifier functions. The migration is
independent of the UTM schema migration. Offset-free timestamps are interpreted
as UTC and date arithmetic stays in UTC even when the calling role uses a
different time zone. Explicit input offsets still identify their original
instant. The migration changes function settings without rewriting any rows.

Before publishing, the command verifies the two fixed staging Worker targets,
their remote D1/service/rate bindings, the production GitHub OAuth client ID, the
absence of a staging GitHub secret and email binding, required secret names, and
the complete migration ledger. Secret presence does not prove credential validity;
post-deploy health and the separate authenticated acceptance flow cover different
parts of readiness. Paid tiers are deferred for the current rollout. The candidate
config explicitly sets `BILLING_ENABLED=false`, so Stripe secrets are not required
and Stripe-consuming routes return 404 before touching providers or data. After
publication, the command requires both the disabled binding and API health's
`features.billing=disabled`. A 503 still fails release readiness. Existing remote
legacy configuration is only accepted as the recorded before state.

With `--deploy`, it installs all three dependency trees from their lockfiles using
the pinned npm version, rebuilds the site, runs all four deployment dry-runs, and
rechecks source and remote state. It then deploys the API followed by the site,
tags both with the full source SHA, and verifies each live health response against
the newly active version. It records previous deployment/version IDs before any
upload and writes new IDs as each Worker is published. A split-traffic deployment
is rejected and requires separate review.

Health verification allows up to 60 seconds for the newly published version to
become visible, checking every five seconds while the endpoint still reports the
recorded previous source and version with HTTP 200. Every response's status,
version and billing feature are retained in `healthObservations`. An unexpected
version, an unhealthy response, malformed JSON or a network error fails immediately;
the new API version must still report disabled billing. A timeout fails the release
without publishing again or rolling back automatically. This handles the observed
case where a successful upload was briefly followed by the previous healthy version.

`receipt.json` distinguishes `preflight-passed`, `publishing`, `deployed`, and
`failed`. The readiness-only result never claims a deployment. A failure after
publishing the API can leave a partial release; inspect `failedDuring` and the
per-Worker `before`/`after` records. No automatic rollback is attempted because
Worker rollback does not restore database writes. Remote-state checks detect
observed drift but are not a distributed deployment lock. Keep one operator
responsible for the release window.

## Production promotion

After staging acceptance, use the CI run ID for the commit at the tip of `main`
when dispatching [Production release](https://github.com/omg-cli/omg-web/actions/workflows/production.yml).
The workflow verifies the checkout SHA, current CI attempt, and successful
PostgreSQL integration step before starting the job with access to the
`production` environment. The release builds from a temporary export of that commit
and checks CI again before upload and promotion.

```bash
# Verify CI only, or add --dry-run to build and package the verified source.
npm run release:production -- --target api --ci-run RUN_ID
npm run release:production -- --target site --ci-run RUN_ID --dry-run

# Check the production credential and Worker bindings without promoting a version.
gh workflow run production.yml --repo omg-cli/omg-web --ref main -f target=api -f ci_run=RUN_ID

# Promote a single Worker after the production release is approved.
gh workflow run production.yml --repo omg-cli/omg-web --ref main -f target=api -f ci_run=RUN_ID -f publish=true
gh workflow run production.yml --repo omg-cli/omg-web --ref main -f target=site -f ci_run=RUN_ID -f publish=true
```

Keep the account-owned Cloudflare Editor token in the GitHub `production`
environment as `CLOUDFLARE_API_TOKEN`, scoped to the two existing production Workers.
The environment admits only the `main` branch. The release command tags the uploaded
Worker version with the full Git SHA, verifies its PostgreSQL bindings, and routes
traffic to that version ID. Keep the run output with the new and previous version IDs.

### Emergency rollback

The Cloudflare account owner uses direct access for incidents. In the affected
Worker's Deployments page, select the previously healthy version from the
release output and roll it back. Verify that `/health` reports that version ID,
check `/health/scheduled` for the API, and record the incident, reason, operator,
versions, and verification result. Cloudflare grants rollback and deploy through
the same Editor role, so owner access remains an emergency privilege. Worker
rollback restores the version and its bindings. Data recovery is a separate procedure.

Production promotion requires GitHub sign-in, authenticated account behavior,
session isolation and operational acceptance in staging. Paid purchase/webhook
and CLI license activation are deferred to the future paid-tier launch.
That launch requires
explicitly enabling billing, verified Stripe test configuration, and separate
purchase/webhook/license acceptance before promotion. Run database migrations
through their separate release procedure. See the
[current staging state](./cloudflare-staging.md) and
[D1 recovery drill](./d1-recovery-drill.md).

References: [GitHub checkout behavior for pull requests](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request),
[GitHub CI attempt jobs](https://docs.github.com/en/rest/actions/workflow-jobs#list-jobs-for-a-workflow-run-attempt),
[Cloudflare Workers roles](https://developers.cloudflare.com/workers/authorization/workers/),
[Cloudflare versions and deployments](https://developers.cloudflare.com/workers/versions-and-deployments/),
and [rollback limitations](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/).
