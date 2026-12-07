import { loadAccountAchievementsState } from '../../../lib/server/account-achievements.server';
import { requireAccountPageContext } from '../../../lib/server/admin-page.server';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async event => {
  const { env, identity } = await requireAccountPageContext(
    event,
    'Achievements service unavailable'
  );
  return {
    achievements: await loadAccountAchievementsState(identity.user, env),
  };
};
