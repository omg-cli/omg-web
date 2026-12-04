# ADR 0001: Server-first protected workspaces

**Status:** accepted
**Date:** 2026-08-28

## Decision

Use URL-addressable, server-first capability routes. Parity covers real workflows and grounded metrics. Reintroducing private fields or dead controls to reproduce a legacy screen would defeat the migration.

## Rejected alternatives

- **Aggregate server load:** rejected because it amplifies reads, payload size, coupling, and disclosure risk.
- **Recreated browser BFF/query layer:** rejected because it creates a temporary architecture with no permanent owner.
- **Literal sensitive-field parity:** rejected because it violates the approved security invariant.

The accepted design is implemented under `site/src/routes/dashboard/`, `site/src/routes/admin/`, and `site/src/lib/server/`.
