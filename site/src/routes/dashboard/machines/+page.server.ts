import { loadAccountMachinesState } from '../../../lib/server/account-machines.server';
import { requireAccountPageContext } from '../../../lib/server/admin-page.server';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async event => {
  const { env, identity } = await requireAccountPageContext(event, 'Machine service unavailable');
  return {
    machines: await loadAccountMachinesState(identity.user, env),
  };
};
