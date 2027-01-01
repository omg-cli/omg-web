import { requireAccountPageContext } from '../../lib/server/admin-page.server';
import { loadOrganizationWorkspaceState } from '../../lib/server/organization-workspace.server';
import type { LayoutServerLoad } from './$types';

export interface DashboardShellUser {
  readonly name: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly createdAt: string;
}

export interface DashboardShellData {
  readonly shellUser?: DashboardShellUser;
  readonly showOrganization?: boolean;
}

export const load: LayoutServerLoad = async (event): Promise<DashboardShellData> => {
  const { env, identity } = await requireAccountPageContext(event, 'Dashboard service unavailable');
  const organization = await loadOrganizationWorkspaceState(
    { ...identity.user, sessionToken: identity.sessionToken },
    env.DB
  );
  const showOrganization =
    organization.status === 'eligible' ||
    organization.status === 'active' ||
    organization.status === 'restricted';

  return {
    shellUser: {
      name: identity.user.name,
      email: identity.user.email,
      emailVerified: identity.user.emailVerified,
      createdAt: identity.user.createdAt,
    },
    showOrganization,
  };
};
