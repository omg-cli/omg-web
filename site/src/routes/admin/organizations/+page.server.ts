import { error } from '@sveltejs/kit';
import { Effect } from 'effect';
import { adminPageValue, requireAdminPageContext } from '../../../lib/server/admin-page.server';
import {
  loadAdminOrganizations,
  parseAdminOrganizationQuery,
} from '../../../lib/server/admin-organizations.server';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async event => {
  const { env, identity } = await requireAdminPageContext(event);
  const query = parseAdminOrganizationQuery(event.url);
  if (query === null) {
    error(400, 'Invalid organization directory query');
  }
  const exit = await Effect.runPromiseExit(
    loadAdminOrganizations(identity, env, query.page, query.search)
  );
  const directory = adminPageValue(exit, 'Organization directory unavailable');
  return { directory, operatorName: identity.name, search: query.search };
};
