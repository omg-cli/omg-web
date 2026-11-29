import { requireAccountPageContext } from '../../../../lib/server/admin-page.server';
import {
  inviteOrganizationMemberAction,
  resendOrganizationInvitationAction,
  revokeOrganizationInvitationAction,
} from '../../../../lib/server/organization-route-actions.server';
import {
  changeOrganizationMemberRoleAction,
  removeOrganizationMemberAction,
  transferOrganizationOwnershipAction,
} from '../../../../lib/server/organization-member-route-actions.server';
import { loadOrganizationMembersState } from '../../../../lib/server/organization-workspace.server';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async event => {
  const { env, identity } = await requireAccountPageContext(
    event,
    'Organization service unavailable'
  );
  return {
    organization: await loadOrganizationMembersState(
      { ...identity.user, sessionToken: identity.sessionToken },
      env.DB
    ),
  };
};

export const actions = {
  invite: inviteOrganizationMemberAction,
  resend: resendOrganizationInvitationAction,
  revoke: revokeOrganizationInvitationAction,
  role: changeOrganizationMemberRoleAction,
  remove: removeOrganizationMemberAction,
  transferOwner: transferOrganizationOwnershipAction,
} satisfies Actions;
