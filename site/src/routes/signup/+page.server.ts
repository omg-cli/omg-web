import { loadAuthEntry } from '../../lib/server/auth.server';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async event => {
  event.setHeaders({ 'Cache-Control': 'private, no-store' });
  return loadAuthEntry(event);
};
