import { Effect } from 'effect';
import { adminPageValue, requireAdminPageContext } from '../../lib/server/admin-page.server';
import { loadAdminOverview } from '../../lib/server/licensing-service.server';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async event => {
  const { env, identity } = await requireAdminPageContext(event);
  const exit = await Effect.runPromiseExit(loadAdminOverview(identity, env));
  return {
    operatorName: identity.name,
    overview: adminPageValue(exit, 'Admin data unavailable'),
  };
};
