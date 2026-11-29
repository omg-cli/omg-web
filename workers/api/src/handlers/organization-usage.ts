import { Effect } from 'effect';
import * as Schema from 'effect/Schema';
import type { OrganizationUsageResponse } from '../../../../shared/organization-usage';
import { type Env, errorResponse, respondFromEffect } from '../api';
import { decodeJsonBody, InvalidJsonBodyError } from '../body';
import {
  enforceInternalPrincipalRateLimit,
  InternalRateLimitError,
  requireInternalRequest,
} from '../internal-rate-limit';
import {
  decodeOrganizationUsageRow,
  decodeOrganizationUsageRows,
  OrganizationFleetRowSchema,
  OrganizationUnattributedRowSchema,
  OrganizationUsageRequestSchema,
  OrganizationUsageResponseSchema,
  OrganizationUsageMemberRowSchema,
  OrganizationUsageParseError,
  OrganizationVersionRowSchema,
} from '../contracts/organization-usage';
import {
  loadOrganizationMemberContext,
  ORGANIZATION_FLEET_QUERY,
  ORGANIZATION_VERSION_QUERY,
  OrganizationContextStoreUnavailable,
  OrganizationNotFound,
  resolveOrganizationEntitlement,
} from '../organization-context';
import { casesHandled } from '../prelude';

const PRIVATE_BODY_LIMIT = 8 * 1024;
const MAX_MEMBER_ROWS = 100;
const MAX_VERSION_ROWS = 50;
const ORGANIZATION_MEMBER_USAGE_QUERY = `SELECT
  member_user.name,
  lower(member_user.email) AS email,
  member.role,
  COUNT(DISTINCT CASE WHEN machine.is_active = 1 THEN machine.machine_id END) AS "attributedMachines",
  COALESCE(SUM(member_usage.commands_run), 0) AS commands,
  COALESCE(SUM(member_usage.packages_installed), 0) AS "packagesInstalled",
  COALESCE(SUM(member_usage.runtimes_switched), 0) AS "runtimeSwitches",
  COALESCE(SUM(member_usage.time_saved_ms), 0) AS "timeSavedMs"
FROM auth_member AS member
JOIN auth_user AS member_user ON member_user.id = member.user_id
LEFT JOIN machines AS machine
  ON machine.license_id = ?
  AND member_user.email_verified = 1
  AND lower(machine.user_email) = lower(member_user.email)
LEFT JOIN usage_member_daily AS member_usage
  ON member_usage.license_id = machine.license_id
  AND member_usage.machine_id = machine.machine_id
  AND member_usage.date >= date('now', '-29 days')
WHERE member.organization_id = ?
GROUP BY member.id, member_user.name, member_user.email, member.role, member.created_at
ORDER BY CASE member.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END,
  member.created_at,
  member_user.email
LIMIT 101`;
const ORGANIZATION_UNATTRIBUTED_QUERY = `SELECT
  COUNT(DISTINCT CASE WHEN machine.id IS NOT NULL AND machine.is_active = 1 THEN machine.machine_id END) AS machines,
  COALESCE(SUM(member_usage.commands_run), 0) AS commands,
  COALESCE(SUM(member_usage.packages_installed), 0) AS "packagesInstalled",
  COALESCE(SUM(member_usage.runtimes_switched), 0) AS "runtimeSwitches",
  COALESCE(SUM(member_usage.time_saved_ms), 0) AS "timeSavedMs"
FROM usage_member_daily AS member_usage
LEFT JOIN machines AS machine
  ON machine.license_id = member_usage.license_id
  AND machine.machine_id = member_usage.machine_id
LEFT JOIN auth_user AS attributed_user
  ON attributed_user.email_verified = 1
  AND lower(attributed_user.email) = lower(machine.user_email)
LEFT JOIN auth_member AS attributed_member
  ON attributed_member.organization_id = ?
  AND attributed_member.user_id = attributed_user.id
WHERE member_usage.license_id = ?
  AND member_usage.date >= date('now', '-29 days')
  AND attributed_member.id IS NULL`;

class OrganizationUsageStoreUnavailable extends Error {
  readonly _tag = 'OrganizationUsageStoreUnavailable';

  constructor(
    readonly operation: string,
    override readonly cause?: unknown
  ) {
    super(`Organization usage unavailable during ${operation}`);
  }
}

type OrganizationUsageError =
  | InternalRateLimitError
  | InvalidJsonBodyError
  | OrganizationNotFound
  | OrganizationContextStoreUnavailable
  | OrganizationUsageParseError
  | OrganizationUsageStoreUnavailable;

function queryAll(
  database: D1Database,
  sql: string,
  params: ReadonlyArray<string | number>,
  operation: string
) {
  return Effect.tryPromise({
    try: () =>
      database
        .prepare(sql)
        .bind(...params)
        .all(),
    catch: cause => new OrganizationUsageStoreUnavailable(operation, cause),
  });
}

function queryFirst(
  database: D1Database,
  sql: string,
  params: ReadonlyArray<string>,
  operation: string
) {
  return Effect.tryPromise({
    try: () =>
      database
        .prepare(sql)
        .bind(...params)
        .first(),
    catch: cause => new OrganizationUsageStoreUnavailable(operation, cause),
  });
}

function loadOrganizationUsage(
  request: Request,
  env: Env
): Effect.Effect<OrganizationUsageResponse, OrganizationUsageError> {
  return Effect.gen(function* () {
    const input = yield* decodeJsonBody(
      request,
      OrganizationUsageRequestSchema,
      PRIVATE_BODY_LIMIT
    );
    yield* enforceInternalPrincipalRateLimit(
      env,
      'internal_organization_usage:principal',
      JSON.stringify([input.organizationId, input.userId])
    );

    const context = yield* loadOrganizationMemberContext(
      env.DB,
      input.userId,
      input.organizationId
    );

    const [memberResult, unattributedValue, fleetValue, versionResult] = yield* Effect.all(
      [
        queryAll(
          env.DB,
          ORGANIZATION_MEMBER_USAGE_QUERY,
          [context.licenseId, context.organizationId],
          'members'
        ),
        queryFirst(
          env.DB,
          ORGANIZATION_UNATTRIBUTED_QUERY,
          [context.organizationId, context.licenseId],
          'unattributed'
        ),
        queryFirst(env.DB, ORGANIZATION_FLEET_QUERY, [context.licenseId], 'fleet'),
        queryAll(
          env.DB,
          ORGANIZATION_VERSION_QUERY,
          [context.licenseId, MAX_VERSION_ROWS + 1],
          'versions'
        ),
      ],
      { concurrency: 'unbounded' }
    );

    const memberRows = yield* decodeOrganizationUsageRows(
      OrganizationUsageMemberRowSchema,
      'Organization member usage rows have an invalid shape',
      memberResult.results
    );
    const unattributed = yield* decodeOrganizationUsageRow(
      OrganizationUnattributedRowSchema,
      'Organization unattributed usage row has an invalid shape',
      unattributedValue
    );
    const fleet = yield* decodeOrganizationUsageRow(
      OrganizationFleetRowSchema,
      'Organization fleet row has an invalid shape',
      fleetValue
    );
    const versionRows = yield* decodeOrganizationUsageRows(
      OrganizationVersionRowSchema,
      'Organization version rows have an invalid shape',
      versionResult.results
    );

    const { seatLimit: maxSeats, status } = resolveOrganizationEntitlement(context);
    const payload = {
      organization: {
        name: context.name.trim(),
        role: context.role,
        status,
        tier: context.tier,
      },
      seats: { used: context.usedSeats, limit: maxSeats },
      windowDays: 30 as const,
      members: memberRows.slice(0, MAX_MEMBER_ROWS).map(member => ({
        email: member.email.trim().toLowerCase(),
        name: member.name.trim() || member.email.trim().toLowerCase(),
        role: member.role,
        attributedMachines: member.attributedMachines,
        usage: {
          commands: member.commands,
          packagesInstalled: member.packagesInstalled,
          runtimeSwitches: member.runtimeSwitches,
          timeSavedMs: member.timeSavedMs,
        },
      })),
      hasMoreMembers: memberRows.length > MAX_MEMBER_ROWS,
      unattributed: {
        machines: unattributed.machines,
        usage: {
          commands: unattributed.commands,
          packagesInstalled: unattributed.packagesInstalled,
          runtimeSwitches: unattributed.runtimeSwitches,
          timeSavedMs: unattributed.timeSavedMs,
        },
      },
      fleet: {
        activeMachines: fleet.activeMachines,
        seenWithinSevenDays: fleet.seenWithinSevenDays,
        notSeenWithinSevenDays: fleet.notSeenWithinSevenDays,
        versions: versionRows.slice(0, MAX_VERSION_ROWS),
        hasMoreVersions: versionRows.length > MAX_VERSION_ROWS,
      },
    };
    return yield* Schema.decodeUnknown(OrganizationUsageResponseSchema)(payload).pipe(
      Effect.mapError(
        cause => new OrganizationUsageParseError('Organization usage response is invalid', cause)
      )
    );
  });
}

/** Return one bounded organization usage projection through the private service binding. */
export async function handleOrganizationUsage(request: Request, env: Env): Promise<Response> {
  const denied = await requireInternalRequest(request, env, {
    scope: 'internal_organization_usage',
    mode: 'secret-first',
    secrets: () => [env.SVELTE_BFF_SECRET],
  });
  if (denied !== null) {
    return denied;
  }

  return respondFromEffect(loadOrganizationUsage(request, env), error => {
    switch (error._tag) {
      case 'InternalRateLimitError':
        return error.response;
      case 'InvalidJsonBodyError':
        return errorResponse('Organization usage request is invalid', 400);
      case 'OrganizationNotFound':
        return errorResponse(error.message, 404);
      case 'OrganizationContextStoreUnavailable':
      case 'OrganizationUsageParseError':
      case 'OrganizationUsageStoreUnavailable':
        return errorResponse('Organization usage unavailable', 503);
      default:
        return casesHandled(error);
    }
  });
}
