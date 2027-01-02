import deCatalog from '../../../static/i18n/de.json';
import esCatalog from '../../../static/i18n/es.json';
import frCatalog from '../../../static/i18n/fr.json';
import hiCatalog from '../../../static/i18n/hi.json';
import jaCatalog from '../../../static/i18n/ja.json';
import koCatalog from '../../../static/i18n/ko.json';
import ptBrCatalog from '../../../static/i18n/pt-br.json';
import ruCatalog from '../../../static/i18n/ru.json';
import zhCnCatalog from '../../../static/i18n/zh-cn.json';
import type { NonDefaultLocaleCode } from './locales';

const SERVER_CATALOGS = new Map<NonDefaultLocaleCode, Record<string, string>>([
  ['ja', jaCatalog],
  ['de', deCatalog],
  ['es', esCatalog],
  ['fr', frCatalog],
  ['pt-br', ptBrCatalog],
  ['zh-cn', zhCnCatalog],
  ['ko', koCatalog],
  ['ru', ruCatalog],
  ['hi', hiCatalog],
]);

export function getServerCatalog(locale: NonDefaultLocaleCode): Record<string, string> {
  return SERVER_CATALOGS.get(locale) ?? {};
}
