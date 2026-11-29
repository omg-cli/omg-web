import { loadAccountAnalyticsState } from '../../../lib/server/account-analytics.server';
import { requireAccountPageContext } from '../../../lib/server/admin-page.server';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async event => {
  const { env, identity } = await requireAccountPageContext(event, 'Analytics service unavailable');
  return {
    analytics: await loadAccountAnalyticsState(identity.user, env),
  };
};
