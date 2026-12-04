# ADR 0002: Better Auth owns organization memberships

**Status:** accepted
**Date:** 2026-08-28

## Decision

Better Auth owns employees, invitations and active organization context. Licensing owns paid seats and machines. Keeping these domains separate lets an operator distinguish a verified person from a device label.

Bootstrap requires an atomic organization, Owner and session write. Seat enforcement belongs at the database write boundary because a membership count can change between authorization and insertion. See the [seat tests](../../workers/api/tests/better-auth-organization-seat.test.ts).

## Rejected alternative

A custom Worker organization domain was rejected because it would duplicate invitation lifecycle, verified-email matching, membership authorization, and session organization context without a present requirement that justifies the added security and maintenance surface.

## Implementation reference

See `docs/specs/organization-workspace.md` and `docs/tasks/organization-workspace.md`.
