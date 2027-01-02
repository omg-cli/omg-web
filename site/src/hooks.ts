import type { Reroute } from '@sveltejs/kit/hooks';
import { detectLocaleFromPath, isLocalizablePath, stripLocalePrefix } from './lib/i18n/locales';

export const reroute: Reroute = ({ url }) => {
  if (detectLocaleFromPath(url.pathname) === null) {
    return undefined;
  }
  const stripped = stripLocalePrefix(url.pathname);
  return isLocalizablePath(stripped) ? stripped : undefined;
};
