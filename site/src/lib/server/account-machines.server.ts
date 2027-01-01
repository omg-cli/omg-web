import { Effect } from 'effect';
import * as Schema from 'effect/Schema';
import { MachineText, normalizedOptionalText, TimestampText } from './shared-schemas.server';
import {
  loadUserPrivateWorkerPayload,
  runAccountFeatureState,
  type LicensingSummaryEnvironment,
  type LicensingSummaryError,
  type LicensingSummaryIdentity,
} from './licensing-service.server';

const MACHINES_RESPONSE_LIMIT = 256 * 1024;

const AccountMachinesResponseSchema = Schema.Struct({
  license: Schema.Struct({
    max_machines: Schema.Natural.check(Schema.isGreaterThanOrEqualTo(1)),
  }),
  machines: Schema.Array(
    Schema.Struct({
      hostname: Schema.NullOr(MachineText),
      os: Schema.NullOr(MachineText),
      arch: Schema.NullOr(MachineText),
      omg_version: Schema.NullOr(MachineText),
      first_seen_at: TimestampText,
      last_seen_at: TimestampText,
      is_active: Schema.Literal(1),
    })
  ),
});

interface AccountMachines {
  readonly active: number;
  readonly allowance: number;
  readonly machines: ReadonlyArray<{
    readonly hostname: string | null;
    readonly operatingSystem: string | null;
    readonly architecture: string | null;
    readonly version: string | null;
    readonly firstSeenAt: string;
    readonly lastSeenAt: string;
  }>;
}

type AccountMachinesState =
  | { readonly status: 'available'; readonly machines: AccountMachines }
  | { readonly status: 'verification-required' }
  | { readonly status: 'unavailable' };

/** Load descriptive active-machine metadata without persistent machine identifiers. */
function loadAccountMachines(
  identity: LicensingSummaryIdentity,
  env: LicensingSummaryEnvironment
): Effect.Effect<AccountMachines, LicensingSummaryError> {
  return Effect.gen(function* () {
    const response = yield* loadUserPrivateWorkerPayload(
      identity,
      env,
      '/api/dashboard',
      'account-machines',
      MACHINES_RESPONSE_LIMIT,
      AccountMachinesResponseSchema
    );
    const machines = response.machines.map(machine => ({
      hostname: normalizedOptionalText(machine.hostname),
      operatingSystem: normalizedOptionalText(machine.os),
      architecture: normalizedOptionalText(machine.arch),
      version: normalizedOptionalText(machine.omg_version),
      firstSeenAt: machine.first_seen_at,
      lastSeenAt: machine.last_seen_at,
    }));
    return {
      active: machines.length,
      allowance: response.license.max_machines,
      machines,
    };
  });
}

/** Ground machines into a browser-safe route state with localized degradation. */
export function loadAccountMachinesState(
  identity: LicensingSummaryIdentity,
  env: LicensingSummaryEnvironment
): Promise<AccountMachinesState> {
  return runAccountFeatureState(
    identity,
    loadAccountMachines(identity, env),
    'account.machines_unavailable',
    machines => ({ status: 'available', machines })
  );
}
