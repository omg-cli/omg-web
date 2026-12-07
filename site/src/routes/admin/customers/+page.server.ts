import { error } from '@sveltejs/kit';
import { Effect } from 'effect';
import {
  changeAdminCustomerTagAction,
  createAdminCustomerNoteAction,
  createAdminCustomerTagAction,
  deleteAdminCustomerNoteAction,
  inspectAdminCustomer,
  openAdminCustomerBillingPortalAction,
  updateAdminCustomerLicenseAction,
} from '../../../lib/server/admin-customer-route-actions.server';
import {
  loadAdminCustomers,
  parseAdminCustomerDirectoryQuery,
} from '../../../lib/server/admin-customers.server';
import { adminPageValue, requireAdminPageContext } from '../../../lib/server/admin-page.server';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async event => {
  const { env, identity } = await requireAdminPageContext(event);
  const query = parseAdminCustomerDirectoryQuery(event.url);
  if (query === null) {
    error(400, 'Invalid customer directory query');
  }
  const exit = await Effect.runPromiseExit(
    loadAdminCustomers(identity, env, query.page, query.search)
  );
  return {
    directory: adminPageValue(exit, 'Customer directory unavailable'),
    operatorName: identity.name,
    search: query.search,
  };
};

export const actions = {
  inspect: inspectAdminCustomer,
  updateLicense: updateAdminCustomerLicenseAction,
  createNote: createAdminCustomerNoteAction,
  deleteNote: deleteAdminCustomerNoteAction,
  changeTag: changeAdminCustomerTagAction,
  createTag: createAdminCustomerTagAction,
  openBilling: openAdminCustomerBillingPortalAction,
} satisfies Actions;
