import * as Schema from 'effect/Schema';
import { NormalizedEmail } from './shared-schemas.server';
import type {
  OrganizationUsageRequest,
  OrganizationUsageResponse,
} from '../../../../shared/organization-usage';
import type { AuthEnvironment } from './auth.server';
import {
  loadOrganizationInternalState,
  type OrganizationWorkspaceIdentity,
} from './organization-workspace.server';

const ORGANIZATION_USAGE_RESPONSE_LIMIT = 256 * 1024;
const DisplayText = Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(256));

const Role = Schema.Literals(['owner', 'admin', 'member']);
const UsageTotalsSchema = Schema.Struct({
  commands: Schema.Natural,
  packagesInstalled: Schema.Natural,
  runtimeSwitches: Schema.Natural,
  timeSavedMs: Schema.Natural,
});
const OrganizationUsageResponseSchema = Schema.Struct({
  organization: Schema.Struct({
    name: DisplayText,
    role: Role,
    status: Schema.Literals(['active', 'restricted']),
    tier: Schema.NullOr(Schema.Literals(['free', 'pro', 'team', 'enterprise'])),
  }),
  seats: Schema.Struct({
    used: Schema.Natural,
    limit: Schema.NullOr(Schema.Natural.check(Schema.isGreaterThanOrEqualTo(1))),
  }),
  windowDays: Schema.Literal(30),
  members: Schema.Array(
    Schema.Struct({
      email: NormalizedEmail,
      name: DisplayText,
      role: Role,
      attributedMachines: Schema.Natural,
      usage: UsageTotalsSchema,
    })
  ),
  hasMoreMembers: Schema.Boolean,
  unattributed: Schema.Struct({
    machines: Schema.Natural,
    usage: UsageTotalsSchema,
  }),
  fleet: Schema.Struct({
    activeMachines: Schema.Natural,
    seenWithinSevenDays: Schema.Natural,
    notSeenWithinSevenDays: Schema.Natural,
    versions: Schema.Array(
      Schema.Struct({
        version: Schema.NullOr(DisplayText),
        machines: Schema.Natural,
      })
    ),
    hasMoreVersions: Schema.Boolean,
  }),
});

type OrganizationUsageState =
  | { readonly status: 'available'; readonly usage: OrganizationUsageResponse }
  | { readonly status: 'verification-required' }
  | { readonly status: 'no-organization' }
  | { readonly status: 'unavailable' };

/** Ground organization usage into explicit route states with localized degradation. */
export function loadOrganizationUsageState(
  identity: OrganizationWorkspaceIdentity,
  env: Pick<AuthEnvironment, 'DB' | 'LICENSING_API' | 'SVELTE_BFF_SECRET'>
): Promise<OrganizationUsageState> {
  return loadOrganizationInternalState(
    identity,
    env,
    '/api/internal/organization-usage',
    'organization-usage',
    ORGANIZATION_USAGE_RESPONSE_LIMIT,
    OrganizationUsageResponseSchema,
    organizationId => ({ organizationId, userId: identity.id }) satisfies OrganizationUsageRequest,
    'organization.usage_unavailable',
    usage => ({ status: 'available', usage })
  );
}
