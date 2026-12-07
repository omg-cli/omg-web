import { Effect } from 'effect';
import * as Schema from 'effect/Schema';
import { D1Number } from '../../../shared/d1-rows';
import { isTeamOrEnterpriseTier } from './contracts/d1-extras';
import { DisplayText, PrivateReference, Role, Tier } from './contracts/primitives';

export const ORGANIZATION_FLEET_QUERY = `SELECT
  COUNT(*) AS "activeMachines",
  COALESCE(SUM(CASE WHEN last_seen_at >= datetime('now', '-7 days') THEN 1 ELSE 0 END), 0)
    AS "seenWithinSevenDays",
  COALESCE(SUM(CASE WHEN last_seen_at < datetime('now', '-7 days') THEN 1 ELSE 0 END), 0)
    AS "notSeenWithinSevenDays"
FROM machines
WHERE license_id = ? AND is_active = 1`;

export const ORGANIZATION_VERSION_QUERY = `SELECT
  NULLIF(trim(omg_version), '') AS version,
  COUNT(*) AS machines
FROM machines
WHERE license_id = ? AND is_active = 1
GROUP BY NULLIF(trim(omg_version), '')
ORDER BY NULLIF(trim(omg_version), '') IS NOT NULL, version
LIMIT ?`;

export const ORGANIZATION_AUDIT_BASE_QUERY = `SELECT
  action,
  metadata,
  created_at AS "occurredAt"
FROM audit_log
WHERE customer_id = ?
  AND resource_type = 'organization'
  AND action LIKE 'organization.%'`;

const ORGANIZATION_CONTEXT_QUERY = `SELECT
  organization.id AS "organizationId",
  organization.billing_customer_id AS "billingCustomerId",
  organization.name,
  actor.role,
  license.id AS "licenseId",
  license.tier,
  license.status AS "licenseStatus",
  license.max_seats AS "maxSeats",
  (SELECT COUNT(*) FROM auth_member AS seat WHERE seat.organization_id = organization.id) AS "usedSeats"
FROM auth_member AS actor
JOIN auth_user AS identity
  ON identity.id = actor.user_id
  AND identity.email_verified = 1
JOIN auth_organization AS organization
  ON organization.id = actor.organization_id
JOIN licenses AS license
  ON license.customer_id = organization.billing_customer_id
WHERE actor.user_id = ? AND organization.id = ?
LIMIT 2`;

const OrganizationMemberContextRowSchema = Schema.Struct({
  organizationId: PrivateReference,
  billingCustomerId: PrivateReference,
  licenseId: PrivateReference,
  name: DisplayText,
  role: Role,
  tier: Tier,
  licenseStatus: Schema.NullOr(Schema.String.pipe(Schema.maxLength(64))),
  maxSeats: Schema.NullOr(Schema.Number),
  usedSeats: D1Number,
});

type OrganizationMemberContext = Schema.Schema.Type<typeof OrganizationMemberContextRowSchema>;

/** The verified member could not see the requested organization. */
export class OrganizationNotFound extends Error {
  readonly _tag = 'OrganizationNotFound';

  constructor() {
    super('Organization not found');
  }
}

/** D1 failed or returned malformed/non-unique context rows for the organization. */
export class OrganizationContextStoreUnavailable extends Error {
  readonly _tag = 'OrganizationContextStoreUnavailable';

  constructor(
    readonly operation: string,
    override readonly cause?: unknown
  ) {
    super(`Organization context unavailable during ${operation}`);
  }
}

interface OrganizationEntitlementInput {
  readonly tier: string | null;
  readonly licenseStatus: string | null;
  readonly maxSeats: number | null;
  readonly usedSeats: number;
}

/** Normalize positive integer seat limits, preserving null for unlimited/unset tiers. */
export function normalizeSeatLimit(maxSeats: number | null): number | null {
  return maxSeats !== null && Number.isSafeInteger(maxSeats) && maxSeats >= 1 ? maxSeats : null;
}

/** Compute normalized seat limit and workspace entitlement status for an organization. */
export function resolveOrganizationEntitlement(input: OrganizationEntitlementInput) {
  const seatLimit = normalizeSeatLimit(input.maxSeats);
  const status: 'active' | 'restricted' =
    input.licenseStatus === 'active' &&
    isTeamOrEnterpriseTier(input.tier) &&
    seatLimit !== null &&
    Number.isInteger(input.usedSeats) &&
    input.usedSeats <= seatLimit
      ? 'active'
      : 'restricted';
  return { seatLimit, status };
}

/** Load and verify a single organization membership + billing license context. */
export function loadOrganizationMemberContext(
  database: D1Database,
  userId: string,
  organizationId: string
): Effect.Effect<
  OrganizationMemberContext,
  OrganizationNotFound | OrganizationContextStoreUnavailable
> {
  return Effect.gen(function* () {
    const result = yield* Effect.tryPromise({
      try: () => database.prepare(ORGANIZATION_CONTEXT_QUERY).bind(userId, organizationId).all(),
      catch: cause => new OrganizationContextStoreUnavailable('context', cause),
    });
    const rawRows = result.results;
    if (!Array.isArray(rawRows)) {
      return yield* Effect.fail(new OrganizationContextStoreUnavailable('contextShape'));
    }
    const contexts = yield* Effect.forEach(rawRows, row =>
      Schema.decodeUnknown(OrganizationMemberContextRowSchema)(row).pipe(
        Effect.mapError(cause => new OrganizationContextStoreUnavailable('contextShape', cause))
      )
    );
    if (contexts.length === 0) {
      return yield* Effect.fail(new OrganizationNotFound());
    }
    if (contexts.length !== 1) {
      return yield* Effect.fail(new OrganizationContextStoreUnavailable('contextCardinality'));
    }
    const context = contexts[0];
    if (context === undefined) {
      return yield* Effect.fail(new OrganizationContextStoreUnavailable('contextCardinality'));
    }
    return context;
  });
}
