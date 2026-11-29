import { requireAccountPageContext } from '../../../lib/server/admin-page.server';
import { createOrganizationAction } from '../../../lib/server/organization-route-actions.server';
import { loadOrganizationWorkspaceState } from '../../../lib/server/organization-workspace.server';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async event => {
  const { env, identity } = await requireAccountPageContext(
    event,
    'Organization service unavailable'
  );
  return {
    organization: await loadOrganizationWorkspaceState(
      { ...identity.user, sessionToken: identity.sessionToken },
      env.DB
    ),
  };
};

export const actions = {
  createOrganization: createOrganizationAction,
} satisfies Actions;
