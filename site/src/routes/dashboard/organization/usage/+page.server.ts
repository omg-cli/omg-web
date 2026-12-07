import { requireAccountPageContext } from '../../../../lib/server/admin-page.server';
import { loadOrganizationUsageState } from '../../../../lib/server/organization-usage.server';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async event => {
  const { env, identity } = await requireAccountPageContext(
    event,
    'Organization usage service unavailable'
  );
  return {
    organizationUsage: await loadOrganizationUsageState(
      { ...identity.user, sessionToken: identity.sessionToken },
      env
    ),
  };
};
