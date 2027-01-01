# Public security updates

## Publishing an update

Use `security: ...` or `fix(security): ...` for security commits. Put the
user-facing explanation in the commit body: what changed and why it helps.

Hardening PR #399 merged on September 14, 2026; its retained branch is no longer
polled or presented as an open review. All 16 committed fallback entries were
verified as ancestors of OMG main before their status changed to On main.
No site rebuild is needed for matching commits on main. On main means merged,
not necessarily released. Adding a future review feed requires verifying the PR
lifecycle rather than inferring review status from a branch name.
Reserve Released for verified inclusion in an installable tagged build; the current
commit feed does not infer release inclusion.

## Refresh and availability

Use the [feed tests](../../site/src/lib/server/security-updates.server.test.ts) and [cache tests](../../site/src/lib/server/security-feed-cache.server.test.ts) to diagnose filtering, retries and stale responses. Edge entries can be evicted. Update `security-snapshot.ts` when retaining older history across deployments is useful.

Activity counts describe entries in this bounded feed, not vulnerabilities,
independent audits or every security change in repository history.
