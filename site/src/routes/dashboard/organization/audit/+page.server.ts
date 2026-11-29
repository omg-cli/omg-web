import { error } from '@sveltejs/kit';
import { requireAccountPageContext } from '../../../../lib/server/admin-page.server';
import {
  loadOrganizationAuditState,
  readOrganizationAuditQuery,
} from '../../../../lib/server/organization-audit.server';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async event => {
  const { env, identity } = await requireAccountPageContext(
    event,
    'Organization audit service unavailable'
  );
  const query = readOrganizationAuditQuery(event.url.searchParams);
  if (query === null) {
    error(400, 'Organization audit query is invalid');
  }
  return {
    organizationAudit: await loadOrganizationAuditState(
      { ...identity.user, sessionToken: identity.sessionToken },
      query,
      env
    ),
  };
};
