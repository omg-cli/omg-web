# Team and Enterprise organization workspace

**Status:** approved historical design; not a current commercial offering or production-verification receipt.

The tier language below records the original entitlement model. Public pricing/subscription UI was subsequently removed; this spec does not authorize restoring it or grant paid capabilities. Retained authorization rules must be checked against current code and tests. Deployment, authenticated characterization, and invitation delivery remain separate gates in [production cutover](../operations/svelte-production-cutover.md).
**Date:** 2026-08-28
**Decision:** Better Auth organizations with Owner / Admin / Member roles

The original design deferred SCIM, SAML, custom roles, domain claiming and directory sync until a concrete enterprise requirement justified them. Operators have read-only organization support access. New support mutations require a product decision.

Current role and invitation behavior is exercised by the [member action tests](../../site/src/lib/server/organization-member-route-actions.server.test.ts) and [invitation tests](../../site/src/lib/server/organization-invitation.server.test.ts). The [database tests](../../workers/api/tests/better-auth-organization-seat.test.ts) exercise seat enforcement. See the [design decision](../adr/0002-better-auth-organization-memberships.md) for ownership and the [acceptance record](../tasks/organization-workspace.md) for live verification.
