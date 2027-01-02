import {
  getLocaleMeta,
  isLocalizablePath,
  isProtectedCliText,
  localizePath,
  normalizeTextKey,
  SKIP_TRANSLATE_TAGS,
  type LocaleMeta,
  type NonDefaultLocaleCode,
} from './locales';

const HOME_TITLE_EN = 'OMG — Package & Runtime Manager for Linux and macOS';
const HOME_DESCRIPTION_EN =
  'Manage system packages and language versions with OMG. Supports JavaScript, Python, Go, Rust, Ruby, Java, Zig, Erlang, PHP, and Swift.';

interface LocalizedHomeSeo {
  readonly meta: LocaleMeta;
  readonly title: string;
  readonly description: string;
}

const HOME_SEO_MAP = new Map<NonDefaultLocaleCode, LocalizedHomeSeo>([
  [
    'ja',
    {
      meta: getLocaleMeta('ja'),
      title: 'OMG — Linux & macOS 向け統合パッケージ・ランタイムマネージャー',
      description:
        'pacman/AUR、APT、DNF、Homebrew と Node.js・Python・Go・Rust など13以上の言語ランタイムをゼロシム高速PATHとリアルタイムCVE防御で一元管理。MIT無料。',
    },
  ],
  [
    'de',
    {
      meta: getLocaleMeta('de'),
      title: 'OMG — Paket- & Runtime-Manager für Linux, WSL2 und macOS',
      description:
        'Verwalten Sie Systempakete (pacman/AUR, APT, DNF, Homebrew) und 13+ Sprach-Runtimes (Node.js, Python, Go, Rust) ohne Shims mit Live-CVE-Schutz. Kostenlos & MIT.',
    },
  ],
  [
    'es',
    {
      meta: getLocaleMeta('es'),
      title: 'OMG — Gestor de Paquetes y Runtimes para Linux, WSL2 y macOS',
      description:
        'Unifica pacman/AUR, APT, DNF y Homebrew con más de 13 runtimes (Node.js, Python, Go, Rust) sin shims y con protección CVE en tiempo real. Gratis bajo licencia MIT.',
    },
  ],
  [
    'fr',
    {
      meta: getLocaleMeta('fr'),
      title: 'OMG — Gestionnaire de paquets et runtimes pour Linux, WSL2 et macOS',
      description:
        'Unifiez pacman/AUR, APT, DNF et Homebrew avec plus de 13 runtimes (Node.js, Python, Go, Rust) sans shims et avec protection CVE en temps réel. Gratuit sous licence MIT.',
    },
  ],
  [
    'pt-br',
    {
      meta: getLocaleMeta('pt-br'),
      title: 'OMG — Gerenciador de Pacotes e Runtimes para Linux, WSL2 e macOS',
      description:
        'Unifique pacman/AUR, APT, DNF e Homebrew com mais de 13 runtimes (Node.js, Python, Go, Rust) sem shims e com proteção CVE en tiempo real. Grátis com licença MIT.',
    },
  ],
  [
    'zh-cn',
    {
      meta: getLocaleMeta('zh-cn'),
      title: 'OMG — 面向 Linux、WSL2 与 macOS 的统一包与运行时管理器',
      description:
        '统一管理 pacman/AUR、APT、DNF、Homebrew 与 13+ 语言运行时（Node.js、Python、Go、Rust），零 shim 直连 PATH 并内置实时 CVE 安全拦截。MIT 免费开源。',
    },
  ],
  [
    'ko',
    {
      meta: getLocaleMeta('ko'),
      title: 'OMG — Linux, WSL2 및 macOS용 통합 패키지 및 런타임 관리자',
      description:
        'pacman/AUR, APT, DNF, Homebrew와 13개 이상의 언어 런타임(Node.js, Python, Go, Rust)을 쉼 없는 직접 PATH와 실시간 CVE 보호로 관리하세요. MIT 무료 오픈소스.',
    },
  ],
  [
    'ru',
    {
      meta: getLocaleMeta('ru'),
      title: 'OMG — Менеджер пакетов и сред выполнения для Linux, WSL2 и macOS',
      description:
        'Объедините pacman/AUR, APT, DNF и Homebrew с 13+ языковыми средами (Node.js, Python, Go, Rust) без шимов и с проверкой CVE в реальном времени. Бесплатно под MIT.',
    },
  ],
  [
    'hi',
    {
      meta: getLocaleMeta('hi'),
      title: 'OMG — Linux, WSL2 और macOS के लिए पैकेज और रनटाइम मैनेजर',
      description:
        'pacman/AUR, APT, DNF, Homebrew और 13+ भाषा रनटाइम (Node.js, Python, Go, Rust) को बिना शिम डायरेक्ट PATH और रियल-टाइम CVE सुरक्षा के साथ प्रबंधित करें। MIT मुफ्त।',
    },
  ],
]);

const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

const PROTECTED_ATTR_PATTERN =
  /\btranslate\s*=\s*["']no["']|\bclass\s*=\s*["'][^"']*\b(?:terminal|command-chip)\b[^"']*["']|\bdata-command(?:\s*=|\b)/iu;

const META_TITLE_PATTERN = /\b(?:property|name)\s*=\s*["'](?:og:title|twitter:title)["']/iu;
const META_DESC_PATTERN =
  /\b(?:property|name)\s*=\s*["'](?:description|og:description|twitter:description)["']/iu;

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
    .replaceAll('&times;', '×')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&#x27;', "'");
}

function escapeHtmlText(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function escapeHtmlAttr(text: string): string {
  return escapeHtmlText(text).replaceAll('"', '&quot;');
}

function translatePhrase(
  rawText: string,
  dict: ReadonlyMap<string, string>,
  homeSeo: LocalizedHomeSeo | undefined,
  kind: 'text' | 'title' | 'description'
): string | null {
  const key = normalizeTextKey(decodeEntities(rawText));
  if (!key || isProtectedCliText(key)) return null;
  if (kind === 'title' && key === HOME_TITLE_EN && homeSeo) {
    return homeSeo.title;
  }
  if (kind === 'description' && key === HOME_DESCRIPTION_EN && homeSeo) {
    return homeSeo.description;
  }
  const direct = dict.get(key);
  if (direct) return direct;
  if (kind === 'title') {
    const suffixMatch = /^(.+?)\s+([-—])\s+(OMG(?: Package Manager)?)$/u.exec(key);
    if (suffixMatch) {
      const translatedPrefix = dict.get(suffixMatch[1]!.trim());
      if (translatedPrefix) {
        return `${translatedPrefix} ${suffixMatch[2]} ${suffixMatch[3]}`;
      }
    }
  }
  return null;
}

function rewriteMetaTag(
  tagToken: string,
  dict: ReadonlyMap<string, string>,
  homeSeo: LocalizedHomeSeo | undefined
): string {
  const isTitle = META_TITLE_PATTERN.test(tagToken);
  const isDesc = !isTitle && META_DESC_PATTERN.test(tagToken);
  if (!isTitle && !isDesc) return tagToken;
  return tagToken.replace(
    /\bcontent=(["'])([^"']*)\1/iu,
    (match, quote: string, rawVal: string) => {
      const translated = translatePhrase(rawVal, dict, homeSeo, isTitle ? 'title' : 'description');
      if (!translated) return match;
      return `content=${quote}${escapeHtmlAttr(translated)}${quote}`;
    }
  );
}

function rewriteTranslatableAttrs(tagToken: string, dict: ReadonlyMap<string, string>): string {
  return tagToken.replace(
    /\b(placeholder|aria-label)=(["'])([^"']*)\2/giu,
    (match, attrName: string, quote: string, rawVal: string) => {
      const translated = translatePhrase(rawVal, dict, undefined, 'text');
      if (!translated) return match;
      return `${attrName}=${quote}${escapeHtmlAttr(translated)}${quote}`;
    }
  );
}

function rewriteLinkAttr(
  tagToken: string,
  attrName: 'href' | 'action',
  locale: NonDefaultLocaleCode
): string {
  const pattern = attrName === 'href' ? /\bhref=(["'])([^"']*)\1/iu : /\baction=(["'])([^"']*)\1/iu;
  return tagToken.replace(pattern, (match, quote: string, rawHref: string) => {
    const decoded = decodeEntities(rawHref);
    if (!decoded.startsWith('/') || decoded.startsWith('//')) return match;
    const suffixIdx = decoded.search(/[?#]/u);
    const pathPart = suffixIdx === -1 ? decoded : decoded.slice(0, suffixIdx);
    if (!isLocalizablePath(pathPart)) return match;
    const localized = localizePath(decoded, locale);
    if (localized === decoded) return match;
    return `${attrName}=${quote}${escapeHtmlAttr(localized)}${quote}`;
  });
}

function isProtectedOpeningTag(tag: string, token: string): boolean {
  return SKIP_TRANSLATE_TAGS.has(tag) || PROTECTED_ATTR_PATTERN.test(token);
}

/**
 * Server-only HTML localization transformer.
 * Translates `<html lang>`, SEO `<meta>` tags, `<title>`, visible text nodes,
 * `placeholder`/`aria-label` attributes, and localizable internal `<a href>` /
 * `<form action>` links while strictly preserving Svelte 5 hydration comments
 * (`<!--[-->`/`<!--]-->`), `<script>` CSP hashes, code blocks, and `<omg-terminal>`.
 */
export function localizeHtmlDocument(
  html: string,
  locale: NonDefaultLocaleCode,
  catalog: Record<string, string>
): string {
  const meta = getLocaleMeta(locale);
  const homeSeo = HOME_SEO_MAP.get(locale);
  const dict = new Map<string, string>(Object.entries(catalog));
  const withLang = html.replace(/<html\s+lang="en"/u, `<html lang="${meta.hreflang}"`);

  const parts = withLang.split(/(<!--[\s\S]*?-->|<[^>]+>)/gu);
  const openStack: Array<{ readonly tag: string; readonly protected: boolean }> = [];
  let protectedCount = 0;
  let inTitle = false;

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i] ?? '';
    if (!part) continue;

    if (part.startsWith('<!--')) {
      continue;
    }

    if (part.startsWith('<')) {
      const closeMatch = /^<\/([a-zA-Z0-9-]+)\s*>/u.exec(part);
      if (closeMatch) {
        const closeTag = closeMatch[1]!.toLowerCase();
        if (closeTag === 'title') inTitle = false;
        for (let idx = openStack.length - 1; idx >= 0; idx--) {
          if (openStack[idx]!.tag === closeTag) {
            while (openStack.length > idx) {
              const popped = openStack.pop();
              if (popped?.protected) protectedCount--;
            }
            break;
          }
        }
        continue;
      }

      const openMatch = /^<([a-zA-Z0-9-]+)(?=[\s>/])/u.exec(part);
      if (!openMatch) continue;
      const tag = openMatch[1]!.toLowerCase();
      const selfClosing = part.endsWith('/>') || VOID_TAGS.has(tag);
      const isProt = isProtectedOpeningTag(tag, part);

      let updatedTag = part;
      if (tag === 'meta') {
        updatedTag = rewriteMetaTag(updatedTag, dict, homeSeo);
      } else if (protectedCount === 0 && !isProt) {
        if (tag === 'a') {
          updatedTag = rewriteLinkAttr(updatedTag, 'href', locale);
        } else if (tag === 'form') {
          updatedTag = rewriteLinkAttr(updatedTag, 'action', locale);
        }
        if (tag !== 'link' && tag !== 'script' && tag !== 'style') {
          updatedTag = rewriteTranslatableAttrs(updatedTag, dict);
        }
      }
      parts[i] = updatedTag;

      if (!selfClosing) {
        openStack.push({ tag, protected: isProt });
        if (isProt) protectedCount++;
        if (tag === 'title') inTitle = true;
      }
      continue;
    }

    if (protectedCount > 0) continue;

    const translated = translatePhrase(part, dict, homeSeo, inTitle ? 'title' : 'text');
    if (!translated) continue;
    const leadMatch = /^(\s*)/u.exec(part);
    const trailMatch = /(\s*)$/u.exec(part);
    parts[i] =
      `${leadMatch ? leadMatch[1] : ''}${escapeHtmlText(translated)}${trailMatch ? trailMatch[1] : ''}`;
  }

  return parts.join('');
}
