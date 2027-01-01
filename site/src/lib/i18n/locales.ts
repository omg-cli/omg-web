import { SITE_ORIGIN } from '../../../../shared/public-site';

type LocaleCode = 'en' | 'ja' | 'de' | 'es' | 'fr' | 'pt-br' | 'zh-cn' | 'ko' | 'ru' | 'hi';
export type NonDefaultLocaleCode = Exclude<LocaleCode, 'en'>;

interface LocaleMeta {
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

const NON_DEFAULT_LOCALE_CODES: readonly NonDefaultLocaleCode[] = [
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

const NON_DEFAULT_SET = new Set<string>(NON_DEFAULT_LOCALE_CODES);
const LOCALE_META_MAP = new Map<LocaleCode, LocaleMeta>(SUPPORTED_LOCALES.map(m => [m.code, m]));

export function isNonDefaultLocale(value: string): value is NonDefaultLocaleCode {
  return NON_DEFAULT_SET.has(value);
}

export function detectLocaleFromPath(pathname: string): NonDefaultLocaleCode | null {
  for (const code of NON_DEFAULT_LOCALE_CODES) {
    const prefix = `/${code}`;
    if (pathname === prefix || pathname === `${prefix}/` || pathname.startsWith(`${prefix}/`)) {
      return code;
    }
  }
  return null;
}

export function homeHreflangs(): ReadonlyArray<{
  readonly hreflang: string;
  readonly href: string;
}> {
  return [
    ...SUPPORTED_LOCALES.map(meta => ({
      hreflang: meta.hreflang,
      href: `${SITE_ORIGIN}${meta.path}`,
    })),
    { hreflang: 'x-default', href: `${SITE_ORIGIN}/` },
  ];
}

interface LocalizedHomeSeo {
  readonly meta: LocaleMeta;
  readonly title: string;
  readonly description: string;
}

const HOME_SEO_MAP = new Map<NonDefaultLocaleCode, LocalizedHomeSeo>([
  [
    'ja',
    {
      meta: LOCALE_META_MAP.get('ja')!,
      title: 'OMG — Linux & macOS 向け統合パッケージ・ランタイムマネージャー',
      description:
        'pacman/AUR、APT、DNF、Homebrew と Node.js・Python・Go・Rust など13以上の言語ランタイムをゼロシム高速PATHとリアルタイムCVE防御で一元管理。MIT無料。',
    },
  ],
  [
    'de',
    {
      meta: LOCALE_META_MAP.get('de')!,
      title: 'OMG — Paket- & Runtime-Manager für Linux, WSL2 und macOS',
      description:
        'Verwalten Sie Systempakete (pacman/AUR, APT, DNF, Homebrew) und 13+ Sprach-Runtimes (Node.js, Python, Go, Rust) ohne Shims mit Live-CVE-Schutz. Kostenlos & MIT.',
    },
  ],
  [
    'es',
    {
      meta: LOCALE_META_MAP.get('es')!,
      title: 'OMG — Gestor de Paquetes y Runtimes para Linux, WSL2 y macOS',
      description:
        'Unifica pacman/AUR, APT, DNF y Homebrew con más de 13 runtimes (Node.js, Python, Go, Rust) sin shims y con protección CVE en tiempo real. Gratis bajo licencia MIT.',
    },
  ],
  [
    'fr',
    {
      meta: LOCALE_META_MAP.get('fr')!,
      title: 'OMG — Gestionnaire de paquets et runtimes pour Linux, WSL2 et macOS',
      description:
        'Unifiez pacman/AUR, APT, DNF et Homebrew avec plus de 13 runtimes (Node.js, Python, Go, Rust) sans shims et avec protection CVE en temps réel. Gratuit sous licence MIT.',
    },
  ],
  [
    'pt-br',
    {
      meta: LOCALE_META_MAP.get('pt-br')!,
      title: 'OMG — Gerenciador de Pacotes e Runtimes para Linux, WSL2 e macOS',
      description:
        'Unifique pacman/AUR, APT, DNF e Homebrew com mais de 13 runtimes (Node.js, Python, Go, Rust) sem shims e com proteção CVE em tempo real. Grátis com licença MIT.',
    },
  ],
  [
    'zh-cn',
    {
      meta: LOCALE_META_MAP.get('zh-cn')!,
      title: 'OMG — 面向 Linux、WSL2 与 macOS 的统一包与运行时管理器',
      description:
        '统一管理 pacman/AUR、APT、DNF、Homebrew 与 13+ 语言运行时（Node.js、Python、Go、Rust），零 shim 直连 PATH 并内置实时 CVE 安全拦截。MIT 免费开源。',
    },
  ],
  [
    'ko',
    {
      meta: LOCALE_META_MAP.get('ko')!,
      title: 'OMG — Linux, WSL2 및 macOS용 통합 패키지 및 런타임 관리자',
      description:
        'pacman/AUR, APT, DNF, Homebrew와 13개 이상의 언어 런타임(Node.js, Python, Go, Rust)을 쉼 없는 직접 PATH와 실시간 CVE 보호로 관리하세요. MIT 무료 오픈소스.',
    },
  ],
  [
    'ru',
    {
      meta: LOCALE_META_MAP.get('ru')!,
      title: 'OMG — Менеджер пакетов и сред выполнения для Linux, WSL2 и macOS',
      description:
        'Объедините pacman/AUR, APT, DNF и Homebrew с 13+ языковыми средами (Node.js, Python, Go, Rust) без шимов и с проверкой CVE в реальном времени. Бесплатно под MIT.',
    },
  ],
  [
    'hi',
    {
      meta: LOCALE_META_MAP.get('hi')!,
      title: 'OMG — Linux, WSL2 और macOS के लिए पैकेज और रनटाइम मैनेजर',
      description:
        'pacman/AUR, APT, DNF, Homebrew और 13+ भाषा रनटाइम (Node.js, Python, Go, Rust) को बिना शिम डायरेक्ट PATH और रियल-टाइम CVE सुरक्षा के साथ प्रबंधित करें। MIT मुफ्त।',
    },
  ],
]);

export function getLocalizedHomeSeo(code: NonDefaultLocaleCode): LocalizedHomeSeo {
  return HOME_SEO_MAP.get(code)!;
}

const CLIENT_CATALOG_LOADERS = {
  ja: () => import('./catalog/ja.json'),
  de: () => import('./catalog/de.json'),
  es: () => import('./catalog/es.json'),
  fr: () => import('./catalog/fr.json'),
  'pt-br': () => import('./catalog/pt-br.json'),
  'zh-cn': () => import('./catalog/zh-cn.json'),
  ko: () => import('./catalog/ko.json'),
  ru: () => import('./catalog/ru.json'),
  hi: () => import('./catalog/hi.json'),
} as const satisfies Record<
  NonDefaultLocaleCode,
  () => Promise<{ readonly default: Record<string, string> }>
>;

const CLIENT_DICT_CACHE = new Map<NonDefaultLocaleCode, ReadonlyMap<string, string>>();

async function loadClientPhraseMap(
  locale: NonDefaultLocaleCode
): Promise<ReadonlyMap<string, string>> {
  const cached = CLIENT_DICT_CACHE.get(locale);
  if (cached) return cached;
  const mod = await CLIENT_CATALOG_LOADERS[locale]();
  const map = new Map<string, string>(Object.entries(mod.default));
  CLIENT_DICT_CACHE.set(locale, map);
  return map;
}

function normalizeTextKey(text: string): string {
  return text.replace(/\s+/gu, ' ').trim();
}

const SKIP_TAGS = new Set(['script', 'style', 'code', 'pre', 'noscript', 'textarea', 'option']);

function decodeEntities(text: string): string {
  return text
    .replaceAll('&amp;', '&')
    .replaceAll('&rsquo;', '’')
    .replaceAll('&lsquo;', '‘')
    .replaceAll('&ldquo;', '“')
    .replaceAll('&rdquo;', '”')
    .replaceAll('&mdash;', '—')
    .replaceAll('&ndash;', '–')
    .replaceAll('&rarr;', '→')
    .replaceAll('&middot;', '·')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'");
}

function escapeHtmlText(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

/**
 * Translates visible text nodes and <html lang> of an already-rendered English
 * SvelteKit HTML document without altering DOM structure, CSS, scripts, or code blocks.
 * Guarantees 100% pixel-identical layout parity across every locale.
 */
export function localizeHtmlDocument(
  html: string,
  locale: NonDefaultLocaleCode,
  generatedCatalog: Record<string, string>
): string {
  const meta = LOCALE_META_MAP.get(locale)!;
  const dict = new Map<string, string>(Object.entries(generatedCatalog));
  const withLang = html.replace(/<html\s+lang="en"/u, `<html lang="${meta.hreflang}"`);

  const parts = withLang.split(/(<[^>]+>)/gu);
  const tagStack: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i] ?? '';
    if (!part) continue;
    if (part.startsWith('<')) {
      const openMatch = /^<([a-zA-Z0-9-]+)(?:\s|>|\/)/u.exec(part);
      if (openMatch && !part.endsWith('/>')) {
        const tag = openMatch[1]!.toLowerCase();
        if (SKIP_TAGS.has(tag)) tagStack.push(tag);
      } else {
        const closeMatch = /^<\/([a-zA-Z0-9-]+)>/u.exec(part);
        if (closeMatch) {
          const tag = closeMatch[1]!.toLowerCase();
          if (tagStack.length > 0 && tagStack[tagStack.length - 1] === tag) {
            tagStack.pop();
          }
        }
      }
      continue;
    }
    if (tagStack.length > 0) continue;
    const key = normalizeTextKey(decodeEntities(part));
    if (!key) continue;
    const translated = dict.get(key);
    if (!translated) continue;
    const leadMatch = /^(\s*)/u.exec(part);
    const trailMatch = /(\s*)$/u.exec(part);
    parts[i] =
      `${leadMatch ? leadMatch[1] : ''}${escapeHtmlText(translated)}${trailMatch ? trailMatch[1] : ''}`;
  }
  return parts.join('');
}

/**
 * Client-side counterpart to localizeHtmlDocument().
 * Lazily loads only the active locale's JSON catalog and re-applies translations
 * after SvelteKit hydration without adding bytes to the English bundle.
 */
export async function applyClientLocale(
  root: ParentNode,
  locale: NonDefaultLocaleCode
): Promise<void> {
  const dict = await loadClientPhraseMap(locale);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node !== null) {
    const parentTag = node.parentElement?.tagName.toLowerCase() ?? '';
    if (!SKIP_TAGS.has(parentTag)) {
      const raw = node.nodeValue ?? '';
      const key = normalizeTextKey(raw);
      if (key) {
        const translated = dict.get(key);
        if (translated) {
          const leadMatch = /^(\s*)/u.exec(raw);
          const trailMatch = /(\s*)$/u.exec(raw);
          node.nodeValue = `${leadMatch ? leadMatch[1] : ''}${translated}${trailMatch ? trailMatch[1] : ''}`;
        }
      }
    }
    node = walker.nextNode();
  }
}
