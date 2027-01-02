import { Effect } from 'effect';
import { SITE_ORIGIN } from '../../../../shared/public-site';

export type LocaleCode = 'en' | 'ja' | 'de' | 'es' | 'fr' | 'pt-br' | 'zh-cn' | 'ko' | 'ru' | 'hi';

export type NonDefaultLocaleCode = Exclude<LocaleCode, 'en'>;

export interface LocaleMeta {
  readonly code: LocaleCode;
  readonly hreflang: string;
  readonly ogLocale: string;
  readonly shortLabel: string;
  readonly path: string;
}

export const SUPPORTED_LOCALES: readonly LocaleMeta[] = [
  { code: 'en', hreflang: 'en', ogLocale: 'en_US', shortLabel: 'EN', path: '/' },
  { code: 'ja', hreflang: 'ja', ogLocale: 'ja_JP', shortLabel: '日本語', path: '/ja/' },
  { code: 'de', hreflang: 'de', ogLocale: 'de_DE', shortLabel: 'DE', path: '/de/' },
  { code: 'es', hreflang: 'es', ogLocale: 'es_ES', shortLabel: 'ES', path: '/es/' },
  { code: 'fr', hreflang: 'fr', ogLocale: 'fr_FR', shortLabel: 'FR', path: '/fr/' },
  { code: 'pt-br', hreflang: 'pt-BR', ogLocale: 'pt_BR', shortLabel: 'PT-BR', path: '/pt-br/' },
  { code: 'zh-cn', hreflang: 'zh-CN', ogLocale: 'zh_CN', shortLabel: '中文', path: '/zh-cn/' },
  { code: 'ko', hreflang: 'ko', ogLocale: 'ko_KR', shortLabel: '한국어', path: '/ko/' },
  { code: 'ru', hreflang: 'ru', ogLocale: 'ru_RU', shortLabel: 'RU', path: '/ru/' },
  { code: 'hi', hreflang: 'hi', ogLocale: 'hi_IN', shortLabel: 'हिन्दी', path: '/hi/' },
] as const;

export const NON_DEFAULT_LOCALE_CODES: readonly NonDefaultLocaleCode[] = [
  'ja',
  'de',
  'es',
  'fr',
  'pt-br',
  'zh-cn',
  'ko',
  'ru',
  'hi',
] as const;

const DEFAULT_LOCALE_META = SUPPORTED_LOCALES[0]!;
const LOCALE_META_MAP = new Map<LocaleCode, LocaleMeta>(
  SUPPORTED_LOCALES.map(meta => [meta.code, meta])
);

const NON_LOCALIZABLE_PREFIX =
  /^\/(?:admin|dashboard|api|login|signup|markdown|health|mcp|i18n|terminal|icons|og|_app|\.well-known)(?:\/|$)/u;
const STATIC_FILE_EXTENSION = /\.[a-z0-9]{1,8}$/iu;

export const SKIP_TRANSLATE_TAGS: ReadonlySet<string> = new Set([
  'script',
  'style',
  'code',
  'pre',
  'noscript',
  'textarea',
  'option',
  'omg-terminal',
]);

const CLI_COMMAND_KEY_PATTERN =
  /^(?:\$\s*)?(?:omg|rg|curl|npm|npx|pnpm|yarn|brew|pacman|apt|dnf|yay|paru|mise|asdf|nvm|pyenv|sudo|cat|ls|clear|help|reset)\b/u;

const PROTECTED_SELECTOR =
  'script, style, code, pre, noscript, textarea, option, omg-terminal, [translate="no"], .terminal, .command-chip, [data-command]';

const TRANSLATABLE_ATTRS = ['placeholder', 'aria-label'] as const;
const RESTORABLE_ATTRS = ['placeholder', 'aria-label', 'title'] as const;

export function getLocaleMeta(code: LocaleCode): LocaleMeta {
  return LOCALE_META_MAP.get(code) ?? DEFAULT_LOCALE_META;
}

export function detectLocaleFromPath(pathname: string): NonDefaultLocaleCode | null {
  for (const code of NON_DEFAULT_LOCALE_CODES) {
    const prefix = `/${code}`;
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return code;
    }
  }
  return null;
}

export function stripLocalePrefix(pathname: string): string {
  const locale = detectLocaleFromPath(pathname);
  if (!locale) return pathname || '/';
  const rest = pathname.slice(locale.length + 1);
  return rest.length === 0 ? '/' : rest;
}

export function isLocalizablePath(basePath: string): boolean {
  if (!basePath.startsWith('/') || basePath.startsWith('//')) return false;
  const suffixIndex = basePath.search(/[?#]/u);
  const clean = suffixIndex === -1 ? basePath : basePath.slice(0, suffixIndex);
  if (detectLocaleFromPath(clean) !== null) return false;
  if (NON_LOCALIZABLE_PREFIX.test(clean)) return false;
  if (STATIC_FILE_EXTENSION.test(clean)) return false;
  return true;
}

export function localizePath(href: string, locale: LocaleCode | null): string {
  if (!locale || locale === 'en') return href;
  if (!href.startsWith('/') || href.startsWith('//')) return href;
  const suffixIndex = href.search(/[?#]/u);
  const pathPart = suffixIndex === -1 ? href : href.slice(0, suffixIndex);
  const suffix = suffixIndex === -1 ? '' : href.slice(suffixIndex);
  if (detectLocaleFromPath(pathPart) !== null) return href;
  if (!isLocalizablePath(pathPart)) return href;
  return pathPart === '/' ? `/${locale}/${suffix}` : `/${locale}${pathPart}${suffix}`;
}

export function switchLocalePath(currentPathname: string, targetLocale: LocaleCode): string {
  const basePath = stripLocalePrefix(currentPathname);
  if (!isLocalizablePath(basePath)) {
    return targetLocale === 'en' ? '/' : `/${targetLocale}/`;
  }
  return targetLocale === 'en' ? basePath : localizePath(basePath, targetLocale);
}

export function buildHreflangs(
  basePath: string
): ReadonlyArray<{ readonly hreflang: string; readonly href: string }> {
  const cleanBase = stripLocalePrefix(basePath);
  return [
    ...SUPPORTED_LOCALES.map(meta => ({
      hreflang: meta.hreflang,
      href: `${SITE_ORIGIN}${meta.code === 'en' ? cleanBase : localizePath(cleanBase, meta.code)}`,
    })),
    { hreflang: 'x-default', href: `${SITE_ORIGIN}${cleanBase}` },
  ];
}

export function normalizeTextKey(text: string): string {
  return text.replace(/\s+/gu, ' ').trim();
}

export function isProtectedCliText(key: string): boolean {
  return CLI_COMMAND_KEY_PATTERN.test(key);
}

interface ClientCatalogEntry {
  readonly forward: ReadonlyMap<string, string>;
  readonly reverse: ReadonlyMap<string, string>;
}

const CLIENT_DICT_CACHE = new Map<NonDefaultLocaleCode, ClientCatalogEntry>();
const ORIGINAL_TEXT = new WeakMap<Text, string>();
const ORIGINAL_ATTRS = new WeakMap<Element, Map<string, string>>();
const ORIGINAL_LINKS = new WeakMap<
  Element,
  { readonly attr: 'href' | 'action'; readonly value: string }
>();

let activeObserver: MutationObserver | null = null;
let activeLocale: NonDefaultLocaleCode | null = null;
let applyGeneration = 0;
let isMutating = false;

class LocaleCatalogFetchError {
  readonly _tag = 'LocaleCatalogFetchError';
  constructor(readonly cause: unknown) {}
}

function fetchClientCatalogEffect(
  locale: NonDefaultLocaleCode
): Effect.Effect<Record<string, string>, LocaleCatalogFetchError> {
  return Effect.gen(function* () {
    const response = yield* Effect.tryPromise({
      try: () => fetch(`/i18n/${locale}.json`, { headers: { Accept: 'application/json' } }),
      catch: cause => new LocaleCatalogFetchError(cause),
    });
    if (!response.ok) {
      return {};
    }
    return yield* Effect.tryPromise({
      try: (): Promise<Record<string, string>> => response.json(),
      catch: cause => new LocaleCatalogFetchError(cause),
    });
  });
}

const EMPTY_CATALOG: Record<string, string> = {};

async function loadClientCatalog(locale: NonDefaultLocaleCode): Promise<ClientCatalogEntry> {
  const cached = CLIENT_DICT_CACHE.get(locale);
  if (cached) return cached;
  const raw = await Effect.runPromise(
    fetchClientCatalogEffect(locale).pipe(
      Effect.match({
        onFailure: () => EMPTY_CATALOG,
        onSuccess: payload => payload,
      })
    )
  );
  const forward = new Map<string, string>();
  const reverse = new Map<string, string>();
  for (const [key, value] of Object.entries(raw)) {
    if (!key || !value || isProtectedCliText(key)) continue;
    forward.set(key, value);
    const normalizedValue = normalizeTextKey(value);
    if (normalizedValue && !reverse.has(normalizedValue)) {
      reverse.set(normalizedValue, key);
    }
  }
  const entry: ClientCatalogEntry = { forward, reverse };
  CLIENT_DICT_CACHE.set(locale, entry);
  return entry;
}

function isProtectedElement(element: Element | null): boolean {
  return element !== null && element.closest(PROTECTED_SELECTOR) !== null;
}

function preserveWhitespace(source: string, replacement: string): string {
  const leadMatch = /^(\s*)/u.exec(source);
  const trailMatch = /(\s*)$/u.exec(source);
  return `${leadMatch ? leadMatch[1] : ''}${replacement}${trailMatch ? trailMatch[1] : ''}`;
}

function translateTextNode(node: Text, catalog: ClientCatalogEntry): void {
  if (isProtectedElement(node.parentElement)) return;
  const current = node.nodeValue ?? '';
  const storedOriginal = ORIGINAL_TEXT.get(node);
  const source = storedOriginal ?? current;
  const key = normalizeTextKey(source);
  if (!key || isProtectedCliText(key)) return;

  const translated = catalog.forward.get(key);
  if (translated) {
    if (storedOriginal === undefined) {
      ORIGINAL_TEXT.set(node, current);
    }
    const nextValue = preserveWhitespace(source, translated);
    if (current !== nextValue) {
      node.nodeValue = nextValue;
    }
    return;
  }

  if (storedOriginal === undefined) {
    const recoveredEnglish = catalog.reverse.get(key);
    if (recoveredEnglish) {
      ORIGINAL_TEXT.set(node, preserveWhitespace(current, recoveredEnglish));
    }
  } else if (current !== storedOriginal) {
    node.nodeValue = storedOriginal;
  }
}

function translateElementAttrs(element: Element, catalog: ClientCatalogEntry): void {
  if (isProtectedElement(element)) return;
  let originals = ORIGINAL_ATTRS.get(element);
  for (const attr of TRANSLATABLE_ATTRS) {
    const current = element.getAttribute(attr);
    if (current === null) continue;
    const storedOriginal = originals?.get(attr);
    const source = storedOriginal ?? current;
    const key = normalizeTextKey(source);
    if (!key || isProtectedCliText(key)) continue;

    const translated = catalog.forward.get(key);
    if (translated) {
      if (!originals) {
        originals = new Map<string, string>();
        ORIGINAL_ATTRS.set(element, originals);
      }
      if (!originals.has(attr)) {
        originals.set(attr, current);
      }
      if (current !== translated) {
        element.setAttribute(attr, translated);
      }
    } else if (storedOriginal === undefined) {
      const recoveredEnglish = catalog.reverse.get(key);
      if (recoveredEnglish) {
        if (!originals) {
          originals = new Map<string, string>();
          ORIGINAL_ATTRS.set(element, originals);
        }
        originals.set(attr, recoveredEnglish);
      }
    } else if (current !== storedOriginal) {
      element.setAttribute(attr, storedOriginal);
    }
  }
}

function localizeElementLink(element: Element, locale: NonDefaultLocaleCode): void {
  const tag = element.tagName.toLowerCase();
  const attr: 'href' | 'action' | null = tag === 'a' ? 'href' : tag === 'form' ? 'action' : null;
  if (!attr) return;
  const current = element.getAttribute(attr);
  if (!current || !current.startsWith('/') || current.startsWith('//')) return;

  const existing = ORIGINAL_LINKS.get(element);
  const baseHref = existing?.value ?? stripLocalePrefix(current);
  const localized = localizePath(baseHref, locale);
  if (localized !== current) {
    if (!existing) {
      ORIGINAL_LINKS.set(element, { attr, value: baseHref });
    }
    element.setAttribute(attr, localized);
  }
}

function translateSubtree(
  root: ParentNode,
  locale: NonDefaultLocaleCode,
  catalog: ClientCatalogEntry
): void {
  if (!('document' in globalThis)) return;
  const doc = globalThis.document;

  const textWalker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let textNode = textWalker.nextNode();
  while (textNode !== null) {
    if (textNode instanceof Text) {
      translateTextNode(textNode, catalog);
    }
    textNode = textWalker.nextNode();
  }

  if (root instanceof Element) {
    translateElementAttrs(root, catalog);
    localizeElementLink(root, locale);
  }
  const elements = root.querySelectorAll(
    '[placeholder], [aria-label], a[href^="/"], form[action^="/"]'
  );
  for (const element of elements) {
    translateElementAttrs(element, catalog);
    localizeElementLink(element, locale);
  }
}

function restoreEnglishSubtree(root: ParentNode): void {
  if (!('document' in globalThis)) return;
  const doc = globalThis.document;

  const textWalker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let textNode = textWalker.nextNode();
  while (textNode !== null) {
    if (textNode instanceof Text) {
      const original = ORIGINAL_TEXT.get(textNode);
      if (original !== undefined && textNode.nodeValue !== original) {
        textNode.nodeValue = original;
      }
    }
    textNode = textWalker.nextNode();
  }

  const restoreElement = (element: Element) => {
    const originalAttrs = ORIGINAL_ATTRS.get(element);
    if (originalAttrs) {
      for (const attr of RESTORABLE_ATTRS) {
        const originalValue = originalAttrs.get(attr);
        if (originalValue !== undefined && element.getAttribute(attr) !== originalValue) {
          element.setAttribute(attr, originalValue);
        }
      }
    }
    const originalLink = ORIGINAL_LINKS.get(element);
    if (originalLink && element.getAttribute(originalLink.attr) !== originalLink.value) {
      element.setAttribute(originalLink.attr, originalLink.value);
    }
  };

  if (root instanceof Element) {
    restoreElement(root);
  }
  const elements = root.querySelectorAll(
    '[placeholder], [aria-label], [title], a[href^="/"], form[action^="/"]'
  );
  for (const element of elements) {
    restoreElement(element);
  }
}

/**
 * Client-side counterpart to localizeHtmlDocument().
 * Fetches `/i18n/<locale>.json` on demand (zero Vite JS bundle cost), translates
 * dynamic DOM updates via a guarded MutationObserver, and restores original English
 * text/attributes cleanly when navigating back to English (`locale === null`).
 */
export async function applyClientLocale(
  root: ParentNode,
  locale: NonDefaultLocaleCode | null
): Promise<void> {
  const generation = ++applyGeneration;
  activeLocale = locale;

  if (activeObserver) {
    activeObserver.disconnect();
    activeObserver = null;
  }

  if (locale === null) {
    isMutating = true;
    try {
      restoreEnglishSubtree(root);
    } finally {
      isMutating = false;
    }
    return;
  }

  const catalog = await loadClientCatalog(locale);
  if (generation !== applyGeneration || activeLocale !== locale) {
    return;
  }

  isMutating = true;
  try {
    translateSubtree(root, locale, catalog);
  } finally {
    isMutating = false;
  }

  if ('MutationObserver' in globalThis && root instanceof Node) {
    const observer = new MutationObserver(mutations => {
      if (isMutating || activeLocale !== locale) return;
      isMutating = true;
      try {
        for (const mutation of mutations) {
          if (mutation.type === 'characterData' && mutation.target instanceof Text) {
            translateTextNode(mutation.target, catalog);
          } else if (mutation.type === 'childList') {
            for (const added of mutation.addedNodes) {
              if (added instanceof Text) {
                translateTextNode(added, catalog);
              } else if (added instanceof Element) {
                translateSubtree(added, locale, catalog);
              }
            }
          }
        }
      } finally {
        isMutating = false;
      }
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    activeObserver = observer;
  }
}
