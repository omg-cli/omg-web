import { Effect } from 'effect';
import * as Schema from 'effect/Schema';
import {
  loadUserPrivateWorkerPayload,
  runAccountFeatureState,
  type LicensingSummaryEnvironment,
  type LicensingSummaryError,
  type LicensingSummaryIdentity,
} from './licensing-service.server';
import { TimestampText } from './shared-schemas.server';

const ACHIEVEMENTS_RESPONSE_LIMIT = 128 * 1024;
const DisplayText = Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(256));
const Description = Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(1024));
const AchievementSchema = Schema.Struct({
  id: DisplayText,
  emoji: DisplayText,
  name: DisplayText,
  description: Description,
  unlocked: Schema.Boolean,
  unlocked_at: Schema.NullOr(TimestampText),
}).check(
  Schema.makeFilter(item => (item.unlocked ? item.unlocked_at !== null : item.unlocked_at === null))
);
const AccountAchievementsResponseSchema = Schema.Struct({
  achievements: Schema.Array(AchievementSchema),
});

interface AccountAchievements {
  readonly unlocked: number;
  readonly total: number;
  readonly achievements: ReadonlyArray<{
    readonly name: string;
    readonly description: string;
    readonly unlocked: boolean;
    readonly unlockedAt: string | null;
  }>;
}

type AccountAchievementsState =
  | { readonly status: 'available'; readonly achievements: AccountAchievements }
  | { readonly status: 'verification-required' }
  | { readonly status: 'unavailable' };

/** Load the catalog-derived achievement projection for one verified account. */
function loadAccountAchievements(
  identity: LicensingSummaryIdentity,
  env: LicensingSummaryEnvironment
): Effect.Effect<AccountAchievements, LicensingSummaryError> {
  return Effect.gen(function* () {
    const response = yield* loadUserPrivateWorkerPayload(
      identity,
      env,
      '/api/dashboard',
      'account-achievements',
      ACHIEVEMENTS_RESPONSE_LIMIT,
      AccountAchievementsResponseSchema
    );
    const achievements = response.achievements.map(item => ({
      name: item.name,
      description: item.description,
      unlocked: item.unlocked,
      unlockedAt: item.unlocked_at,
    }));
    return {
      unlocked: achievements.filter(item => item.unlocked).length,
      total: achievements.length,
      achievements,
    };
  });
}

/** Ground achievements into a browser-safe route state. */
export function loadAccountAchievementsState(
  identity: LicensingSummaryIdentity,
  env: LicensingSummaryEnvironment
): Promise<AccountAchievementsState> {
  return runAccountFeatureState(
    identity,
    loadAccountAchievements(identity, env),
    'account.achievements_unavailable',
    achievements => ({ status: 'available', achievements })
  );
}
