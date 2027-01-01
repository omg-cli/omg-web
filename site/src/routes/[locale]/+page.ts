import { error } from '@sveltejs/kit';
import { getLocalizedHomeCopy, isNonDefaultLocale } from '../../lib/i18n/locales';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ params }) => {
  if (!isNonDefaultLocale(params.locale)) {
    error(404, 'Not found');
  }
  return {
    copy: getLocalizedHomeCopy(params.locale),
  };
};
