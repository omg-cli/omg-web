import { error } from '@sveltejs/kit';
import { getLocalizedHomeSeo, isNonDefaultLocale } from '../../lib/i18n/locales';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ params }) => {
  if (!isNonDefaultLocale(params.locale)) {
    error(404, 'Not found');
  }
  return {
    locale: params.locale,
    seo: getLocalizedHomeSeo(params.locale),
  };
};
