import { requireAccountPageContext } from '../../lib/server/admin-page.server';
import { loadLicensingSummaryState } from '../../lib/server/licensing-service.server';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async event => {
  const { env, identity } = await requireAccountPageContext(event, 'Dashboard service unavailable');
  return {
    user: {
      name: identity.user.name,
      email: identity.user.email,
      emailVerified: identity.user.emailVerified,
      createdAt: identity.user.createdAt,
    },
    licensing: await loadLicensingSummaryState(identity.user, env),
  };
};
