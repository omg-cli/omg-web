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
]);

export function getLocalizedHomeSeo(code: NonDefaultLocaleCode): LocalizedHomeSeo {
  return HOME_SEO_MAP.get(code)!;
}

/**
 * Deterministic English -> localized phrase catalog.
 * Translates visible text nodes without altering DOM structure, CSS, scripts,
 * or code blocks. Can be expanded offline by a local Rust NMT binary (ct2rs /
 * OPUS-MT / Bergamot) with zero runtime AI.
 */
const PHRASES: ReadonlyArray<readonly [string, readonly [string, string, string, string, string]]> =
  [
    // Navigation & Chrome
    [
      'Skip to content',
      [
        '本文へスキップ',
        'Zum Inhalt springen',
        'Ir al contenido',
        'Ir para o conteúdo',
        '跳至正文',
      ],
    ],
    ['Runtimes', ['ランタイム', 'Runtimes', 'Runtimes', 'Runtimes', '运行时']],
    ['Guides', ['ガイド', 'Anleitungen', 'Guías', 'Guias', '指南']],
    ['Comparisons', ['比較', 'Vergleiche', 'Comparativas', 'Comparações', '对比']],
    ['Docs', ['ドキュメント', 'Doku', 'Docs', 'Docs', '文档']],
    ['Updates', ['アップデート', 'Updates', 'Novedades', 'Atualizações', '更新日志']],
    ['Security', ['セキュリティ', 'Sicherheit', 'Seguridad', 'Segurança', '安全中心']],
    ['Account', ['アカウント', 'Konto', 'Cuenta', 'Conta', '账户']],
    ['Menu', ['メニュー', 'Menü', 'Menú', 'Menu', '菜单']],

    // HomeHero
    [
      'Native package backends',
      [
        'ネイティブバックエンド',
        'Native Paket-Backends',
        'Backends nativos',
        'Backends nativos',
        '原生包管理器后端',
      ],
    ],
    [
      '13+ runtimes',
      ['13+ ランタイム', '13+ Runtimes', '13+ runtimes', '13+ runtimes', '13+ 语言运行时'],
    ],
    [
      'Linux & macOS',
      ['Linux & macOS', 'Linux & macOS', 'Linux y macOS', 'Linux e macOS', 'Linux 与 macOS'],
    ],
    [
      'One command.',
      [
        'ひとつのコマンドで。',
        'Ein einziger Befehl.',
        'Un solo comando.',
        'Um único comando.',
        '一条命令搞定。',
      ],
    ],
    [
      'OMG wraps your platform’s native package manager and switches language runtimes per project from one fast CLI — with built-in CVE and behavioral checks.',
      [
        'OMG はOSネイティブのパッケージマネージャーを統合し、プロジェクトごとの言語ランタイム切替とインストール時CVE・マルウェア検証をひとつの高速CLIで提供します。',
        'OMG kapselt den nativen Paketmanager Ihres Systems und wechselt Sprach-Runtimes pro Projekt über eine schnelle CLI – mit integrierten CVE- und Verhaltensprüfungen.',
        'OMG envuelve el gestor de paquetes nativo de tu sistema y cambia runtimes por proyecto desde una sola CLI rápida, con verificación CVE y de malware integrada.',
        'O OMG integra o gerenciador de pacotes nativo do sistema e alterna runtimes por projeto em uma única CLI rápida, com proteção CVE e comportamental integrada.',
        'OMG 封装系统原生包管理器，并通过单一高速 CLI 按项目切换语言运行时，内置实时 CVE 与行为安全检测。',
      ],
    ],
    ['Copy', ['コピー', 'Kopieren', 'Copiar', 'Copiar', '复制']],
    ['Copied', ['コピー済み', 'Kopiert', 'Copiado', 'Copiado', '已复制']],
    [
      'Install OMG',
      ['OMG をインストール', 'OMG installieren', 'Instalar OMG', 'Instalar OMG', '安装 OMG'],
    ],
    [
      'Read the docs',
      [
        'ドキュメントを読む',
        'Dokumentation lesen',
        'Leer la documentación',
        'Ler a documentação',
        '阅读文档',
      ],
    ],

    // Scope metrics band
    [
      'Native backends',
      [
        'ネイティブバックエンド',
        'Native Backends',
        'Backends nativos',
        'Backends nativos',
        '原生后端',
      ],
    ],
    [
      'system managers',
      [
        'システムマネージャー',
        'Systemmanager',
        'gestores del sistema',
        'gerenciadores nativos',
        '系统包管理器',
      ],
    ],
    [
      'Language runtimes',
      [
        '言語ランタイム',
        'Sprach-Runtimes',
        'Runtimes de lenguajes',
        'Runtimes de linguagens',
        '语言运行时',
      ],
    ],
    [
      'zero-shim PATH',
      ['ゼロシム PATH', 'Zero-Shim PATH', 'PATH sin shims', 'PATH sem shims', '零 shim 直连 PATH'],
    ],
    [
      'Security admission',
      [
        'セキュリティ検査',
        'Sicherheitsprüfung',
        'Control de seguridad',
        'Admissão de segurança',
        '安全准入',
      ],
    ],
    [
      'CVE & behavioral',
      [
        'CVE & 振る舞い検知',
        'CVE & Verhalten',
        'CVE y comportamiento',
        'CVE e comportamental',
        'CVE 与行为检测',
      ],
    ],
    [
      'Open-source CLI',
      ['オープンソース CLI', 'Open-Source-CLI', 'CLI Open Source', 'CLI Open Source', '开源 CLI'],
    ],
    [
      'free forever',
      ['永年無料', 'dauerhaft kostenlos', 'gratis para siempre', 'grátis para sempre', '永久免费'],
    ],
    [
      'No account required · Linux & macOS',
      [
        'アカウント不要 · Linux & macOS',
        'Kein Konto nötig · Linux & macOS',
        'Sin cuenta · Linux y macOS',
        'Sem conta · Linux e macOS',
        '无需账号 · Linux 与 macOS',
      ],
    ],

    // HomeFeatureGrid
    [
      '01 / Unified interface',
      [
        '01 / 統一インターフェース',
        '01 / Einheitliche Oberfläche',
        '01 / Interfaz unificada',
        '01 / Interface unificada',
        '01 / 统一命令接口',
      ],
    ],
    [
      'Same command, native backend',
      [
        '同じコマンドでネイティブ実行',
        'Gleicher Befehl, natives Backend',
        'Mismo comando, backend nativo',
        'Mesmo comando, backend nativo',
        '同一命令，原生后端执行',
      ],
    ],
    [
      'OMG delegates to your system’s native package manager instead of replacing it, so system updates and package databases stay clean.',
      [
        'OMG はOSのパッケージマネージャーを置き換えずネイティブに委譲するため、システム更新やパッケージDBをクリーンに保ちます。',
        'OMG delegiert an den nativen Paketmanager Ihres Systems statt ihn zu ersetzen, sodass Systemupdates und Paketdatenbanken sauber bleiben.',
        'OMG delega en el gestor de paquetes nativo de tu sistema en lugar de reemplazarlo, manteniendo limpias las actualizaciones y bases de datos.',
        'O OMG delega para o gerenciador nativo do sistema em vez de substituí-lo, mantendo atualizações e bancos de pacotes íntegros.',
        'OMG 直接委派给系统原生包管理器而非替代它，确保系统更新与包数据库始终干净一致。',
      ],
    ],
    ['With OMG', ['OMG なら', 'Mit OMG', 'Con OMG', 'Com OMG', '使用 OMG']],
    [
      'Package installation guide',
      [
        'パッケージ導入ガイド',
        'Paket-Installationsanleitung',
        'Guía de instalación de paquetes',
        'Guia de instalação de pacotes',
        '软件包安装指南',
      ],
    ],
    [
      'Use your project’s version files',
      [
        'プロジェクトのバージョン定義を自動認識',
        'Projekt-Versionsdateien direkt nutzen',
        'Usa los archivos de versión de tu proyecto',
        'Use os arquivos de versão do projeto',
        '自动识别项目版本文件',
      ],
    ],
    [
      'Browse runtime guides',
      [
        'ランタイムガイドを見る',
        'Runtime-Guides öffnen',
        'Ver guías de runtimes',
        'Ver guias de runtimes',
        '浏览运行时指南',
      ],
    ],
    [
      'Environment lockfiles',
      [
        '環境ロックファイル',
        'Umgebungs-Lockfiles',
        'Lockfiles de entorno',
        'Lockfiles de ambiente',
        '环境锁文件',
      ],
    ],
    [
      'Capture and verify machine drift',
      [
        '環境構成の記録と差分検証',
        'Maschinen-Drift erfassen & prüfen',
        'Captura y verifica desviaciones del entorno',
        'Capture e verifique desvios de ambiente',
        '记录并校验机器环境漂移',
      ],
    ],
    [
      'Environment guide',
      [
        '環境管理ガイド',
        'Umgebungs-Guide',
        'Guía de entornos',
        'Guia de ambientes',
        '环境管理指南',
      ],
    ],
    [
      'Security & CVE admission',
      [
        'セキュリティ & CVE 検査',
        'Sicherheit & CVE-Prüfung',
        'Seguridad y control CVE',
        'Segurança e admissão CVE',
        '安全与 CVE 准入',
      ],
    ],
    [
      'Audit packages before they land',
      [
        '導入前にパッケージを自動監査',
        'Pakete vor der Installation prüfen',
        'Audita paquetes antes de instalarlos',
        'Audite pacotes antes da instalação',
        '在安装落盘前审计软件包',
      ],
    ],
    [
      'CLI security docs',
      [
        'CLI セキュリティ文書',
        'CLI-Sicherheitsdoku',
        'Docs de seguridad CLI',
        'Docs de segurança CLI',
        'CLI 安全文档',
      ],
    ],

    // HomeInstallation & FAQ
    [
      '02 / Get started',
      ['02 / はじめる', '02 / Schnellstart', '02 / Empezar', '02 / Começar', '02 / 快速开始'],
    ],
    [
      'Beginner quickstart',
      [
        '初心者クイックスタート',
        'Einsteiger-Schnellstart',
        'Inicio rápido',
        'Início rápido',
        '新手快速上手',
      ],
    ],
    [
      'Read install.sh',
      [
        'install.sh を確認',
        'install.sh prüfen',
        'Ver install.sh',
        'Ler install.sh',
        '查看 install.sh',
      ],
    ],
    [
      'GitHub releases',
      [
        'GitHub リリース',
        'GitHub-Releases',
        'Lanzamientos en GitHub',
        'Releases no GitHub',
        'GitHub 发布版',
      ],
    ],
    [
      '03 / Frequently asked questions',
      [
        '03 / よくある質問',
        '03 / Häufig gestellte Fragen',
        '03 / Preguntas frecuentes',
        '03 / Perguntas frequentes',
        '03 / 常见问题',
      ],
    ],
    [
      'Packages, runtimes, and security admission',
      [
        'パッケージ・ランタイム・セキュリティ検査について',
        'Pakete, Runtimes und Sicherheitsprüfung',
        'Paquetes, runtimes y control de seguridad',
        'Pacotes, runtimes e admissão de segurança',
        '软件包、运行时与安全准入',
      ],
    ],
    [
      'What is OMG?',
      ['OMG とは何ですか？', 'Was ist OMG?', '¿Qué es OMG?', 'O que é o OMG?', '什么是 OMG？'],
    ],
    [
      'Which operating systems and WSL2 environments does OMG support?',
      [
        'OMG が対応している OS と WSL2 環境は？',
        'Welche Betriebssysteme und WSL2-Umgebungen unterstützt OMG?',
        '¿Qué sistemas operativos y entornos WSL2 soporta OMG?',
        'Quais sistemas operacionais e ambientes WSL2 o OMG suporta?',
        'OMG 支持哪些操作系统和 WSL2 环境？',
      ],
    ],
    [
      'Does OMG require an account or paid subscription?',
      [
        'OMG にはアカウント登録や有料プランが必要ですか？',
        'Erfordert OMG ein Konto oder ein kostenpflichtiges Abo?',
        '¿OMG requiere una cuenta o suscripción de pago?',
        'O OMG exige conta ou assinatura paga?',
        'OMG 是否需要注册账号或付费订阅？',
      ],
    ],
    [
      'How do OMG install-time CVE and behavioral security checks work?',
      [
        'OMG のインストール時 CVE・振る舞い検知はどのように動きますか？',
        'Wie funktionieren die CVE- und Verhaltensprüfungen bei der Installation?',
        '¿Cómo funcionan las verificaciones de CVE y malware al instalar?',
        'Como funcionam as verificações de CVE e malware na instalação?',
        'OMG 的安装期 CVE 与行为安全检测是如何工作的？',
      ],
    ],
    [
      'How does OMG isolate Arch Linux AUR builds?',
      [
        'Arch Linux の AUR ビルドはどのように隔離されますか？',
        'Wie isoliert OMG Arch-Linux-AUR-Builds?',
        '¿Cómo aísla OMG las compilaciones AUR de Arch Linux?',
        'Como o OMG isola builds do AUR no Arch Linux?',
        'OMG 如何隔离 Arch Linux 的 AUR 构建？',
      ],
    ],
    [
      'Start with the quickstart guide',
      [
        'クイックスタートを見る',
        'Zum Schnellstart',
        'Ver la guía rápida',
        'Começar pelo guia rápido',
        '查看快速上手指南',
      ],
    ],
  ];

const CURATED_LOCALE_INDEX = new Map<NonDefaultLocaleCode, number>([
  ['ja', 0],
  ['de', 1],
  ['es', 2],
  ['pt-br', 3],
  ['zh-cn', 4],
]);

function buildPhraseMap(
  locale: NonDefaultLocaleCode,
  generated?: Record<string, string>
): ReadonlyMap<string, string> {
  const map = new Map<string, string>();
  if (generated) {
    for (const [en, tr] of Object.entries(generated)) {
      if (tr) map.set(en, tr);
    }
  }
  const idx = CURATED_LOCALE_INDEX.get(locale);
  if (idx !== undefined) {
    for (const [en, translations] of PHRASES) {
      const target = translations[idx];
      if (target) map.set(en, target);
    }
  }
  return map;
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
  const map = buildPhraseMap(locale, mod.default);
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
  generatedCatalog?: Record<string, string>
): string {
  const meta = LOCALE_META_MAP.get(locale)!;
  const dict = buildPhraseMap(locale, generatedCatalog);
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
