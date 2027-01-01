import * as Schema from 'effect/Schema';
import { DayText, MachineText, NormalizedEmail, TimestampText } from '../shared-schemas.server';

export const NonEmptyString = Schema.String.check(Schema.isMinLength(1));
const ShortText = NonEmptyString.check(Schema.isMaxLength(64));
const DimensionText = NonEmptyString.check(Schema.isMaxLength(256));
const NullableNonEmptyString = Schema.NullOr(NonEmptyString);

export type LicensingBoundaryInput = Schema.Top['Encoded'];

export const IdentitySchema = Schema.Struct({
  id: NonEmptyString,
  email: NormalizedEmail,
  name: NonEmptyString,
  emailVerified: Schema.Literal(true),
  sessionId: Schema.optional(NonEmptyString),
});

export const RoleRowSchema = Schema.Struct({ role: Schema.Literals(['user', 'admin']) });

export const SessionResponseSchema = Schema.Struct({
  token: NonEmptyString,
  expiresAt: NonEmptyString,
  customerId: NonEmptyString,
});

export const AdminOverviewResponseSchema = Schema.Struct({
  overview: Schema.Struct({
    total_users: Schema.Natural,
    active_licenses: Schema.Natural,
    active_machines: Schema.Natural,
    total_installs: Schema.Natural,
    command_health: Schema.Struct({
      success: Schema.Natural,
      failure: Schema.Natural,
    }),
  }),
  fleet: Schema.Struct({
    versions: Schema.Array(
      Schema.Struct({ omg_version: Schema.NullOr(MachineText), count: Schema.Natural })
    ),
  }),
  tiers: Schema.Array(Schema.Struct({ tier: MachineText, count: Schema.Natural })),
  usage: Schema.Struct({
    total_commands: Schema.Natural,
    total_packages_installed: Schema.Natural,
    total_searches: Schema.Natural,
    total_time_saved_ms: Schema.Natural,
  }),
  daily_active_users: Schema.Array(
    Schema.Struct({ date: DayText, active_users: Schema.Natural, commands: Schema.Natural })
  ),
  recent_signups: Schema.Array(Schema.Struct({ date: DayText, count: Schema.Natural })),
  installs_by_platform: Schema.Array(
    Schema.Struct({ platform: Schema.NullOr(MachineText), count: Schema.Natural })
  ),
  subscriptions: Schema.Array(Schema.Struct({ status: MachineText, count: Schema.Natural })),
});

export const AdminActivityResponseSchema = Schema.Struct({
  activity: Schema.Array(
    Schema.Struct({
      action: MachineText,
      resource_type: Schema.NullOr(MachineText),
      created_at: TimestampText,
    })
  ),
});

export const DashboardResponseSchema = Schema.Struct({
  license: Schema.Struct({
    tier: ShortText,
    status: ShortText,
    max_machines: Schema.Natural.check(Schema.isGreaterThanOrEqualTo(1)),
    expires_at: NullableNonEmptyString,
  }),
  machines: Schema.Array(
    Schema.Struct({
      hostname: Schema.NullOr(MachineText),
      os: Schema.NullOr(MachineText),
      arch: Schema.NullOr(MachineText),
      omg_version: Schema.NullOr(MachineText),
      last_seen_at: TimestampText,
      first_seen_at: TimestampText,
    })
  ),
  usage: Schema.Struct({
    total_commands: Schema.Natural,
    total_packages_installed: Schema.Natural,
    total_runtimes_switched: Schema.Natural,
    total_time_saved_ms: Schema.Natural,
    current_streak: Schema.Natural,
  }),
  global_stats: Schema.Struct({
    top_package: Schema.NullOr(DimensionText),
    top_runtime: Schema.NullOr(DimensionText),
  }),
  is_admin: Schema.Boolean,
  subscription: Schema.NullOr(
    Schema.Struct({
      status: ShortText,
      current_period_end: NullableNonEmptyString,
      cancel_at_period_end: Schema.Literals([0, 1]),
    })
  ),
});
