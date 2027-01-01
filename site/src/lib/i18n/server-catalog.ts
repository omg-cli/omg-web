import deCatalog from './catalog/de.json';
import esCatalog from './catalog/es.json';
import frCatalog from './catalog/fr.json';
import hiCatalog from './catalog/hi.json';
import jaCatalog from './catalog/ja.json';
import koCatalog from './catalog/ko.json';
import ptBrCatalog from './catalog/pt-br.json';
import ruCatalog from './catalog/ru.json';
import zhCnCatalog from './catalog/zh-cn.json';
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
