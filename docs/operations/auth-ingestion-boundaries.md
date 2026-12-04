# Authentication and docs ingestion boundaries

## Telemetry and privacy export migration

PR #101 intentionally changes the privacy export format marker from `2.0` to `3.0`. Existing top-level data fields remain, with `usage`, `usage_daily`, `analytics_events`, `install_stats`, `customer_notes`, and `excluded` added. Consumers that enforce the old format marker or a closed schema must accept format `3.0` before processing new exports. This version describes the JSON export contract, not a database schema migration.

See the [privacy export tests](../../workers/api/tests/privacy.test.ts) and [telemetry ingestion tests](../../workers/api/tests/telemetry.test.ts) for field limits and exclusions. Consumers must label exports as bounded history.

After a role change, other devices using the old sessions must sign in again.

## Existing authorization and ingestion behavior

Worker session and OTP authorization compares parsed Julian-day timestamps, so ISO strings and legacy SQLite timestamps obey the same expiration instant. Malformed expiration values fail authorization closed. OTP cleanup also removes malformed expiration rows. Site-session issuance retains ISO timestamps; Better Auth's numeric `auth_session` timestamps are a separate storage contract.

An exhausted OTP budget can delay a legitimate login. Allow for scheduler delays when interpreting dashboard freshness. See the [authorization](../../workers/api/tests/auth-and-guard.test.ts) and [aggregation](../../workers/api/tests/docs-analytics-boundary.test.ts) tests.

`site/static/install.sh` is copied byte-for-byte from OMG's canonical `install.sh`. `npm run check:installer` verifies the reviewed snapshot digest and runs isolated release/provenance/source-mode fixtures in Bash. During synchronization, additionally run `node tools/check-installer-sync.mjs --stdin < /path/to/omg/install.sh` for direct cross-repository equality. The digest gate does not discover future upstream changes: updating the canonical installer requires copying and reviewing the website copy and its digest together.
