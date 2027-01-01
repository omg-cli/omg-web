import { SECURITY_ORIGIN, SITE_ORIGIN } from '../../../../shared/public-site';

type LocaleCode = 'en' | 'ja' | 'de' | 'es' | 'pt-br' | 'zh-cn';
type NonDefaultLocaleCode = Exclude<LocaleCode, 'en'>;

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
  { code: 'pt-br', hreflang: 'pt-BR', ogLocale: 'pt_BR', shortLabel: 'PT-BR', path: '/pt-br/' },
  { code: 'zh-cn', hreflang: 'zh-CN', ogLocale: 'zh_CN', shortLabel: '中文', path: '/zh-cn/' },
] as const;

const NON_DEFAULT_LOCALE_CODES: readonly NonDefaultLocaleCode[] = [
  'ja',
  'de',
  'es',
  'pt-br',
  'zh-cn',
] as const;

const NON_DEFAULT_SET = new Set<string>(NON_DEFAULT_LOCALE_CODES);

export function isNonDefaultLocale(value: string): value is NonDefaultLocaleCode {
  return NON_DEFAULT_SET.has(value);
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

interface LocalizedHomeCopy {
  readonly meta: LocaleMeta;
  readonly title: string;
  readonly description: string;
  readonly kicker: string;
  readonly h1: string;
  readonly lead: string;
  readonly installHeading: string;
  readonly installNote: string;
  readonly primaryCta: string;
  readonly secondaryCta: string;
  readonly securityCta: string;
  readonly securityHref: string;
  readonly cards: ReadonlyArray<{ readonly title: string; readonly body: string }>;
  readonly faqs: ReadonlyArray<{ readonly q: string; readonly a: string }>;
}

const LOCALE_META_MAP = new Map<LocaleCode, LocaleMeta>(SUPPORTED_LOCALES.map(m => [m.code, m]));

const COPY_MAP = new Map<NonDefaultLocaleCode, LocalizedHomeCopy>([
  [
    'ja',
    {
      meta: LOCALE_META_MAP.get('ja')!,
      title: 'OMG — Linux & macOS 向け統合パッケージ・ランタイムマネージャー',
      description:
        'pacman/AUR、APT、DNF、Homebrew と Node.js・Python・Go・Rust など13以上の言語ランタイムをゼロシム高速PATHとリアルタイムCVE防御で一元管理。MIT無料。',
      kicker: '無料オープンソース CLI · MIT ライセンス',
      h1: 'システムパッケージと13以上の言語ランタイムを、ひとつの安全なCLIで。',
      lead: 'Arch Linux (pacman/AUR)、Debian/Ubuntu (APT)、Fedora (DNF)、macOS (Homebrew)、WSL2 に対応。ネイティブDBを汚さず、.nvmrc や .tool-versions をシムなしで瞬時に切り替えます。',
      installHeading: '1コマンドでインストール',
      installNote: 'x86_64 Linux、WSL2、Apple Silicon macOS 対応。アカウント登録不要で永年無料。',
      primaryCta: 'クイックスタートを見る',
      secondaryCta: 'mise・nvm・yay・Homebrew と比較',
      securityCta: 'OMG Security (日本語) を開く',
      securityHref: `${SECURITY_ORIGIN}/ja/`,
      cards: [
        {
          title: 'ネイティブ4バックエンド統合',
          body: 'pacman + Bubblewrap サンドボックス AUR、APT、DNF、Homebrew に統一コマンド omg install で委譲します。',
        },
        {
          title: '13以上のゼロシム言語ランタイム',
          body: 'Node.js、Bun、Deno、Python、Rust、Go、Ruby、Java、Zig、.NET、PHP、Swift を直接 PATH 切替で高速起動。',
        },
        {
          title: 'インストール時 CVE & マルウェア防御',
          body: 'OMG Security と連携し、パッケージ導入前に既知CVEやpre-CVEマルウェアを検証。omg audit で SBOM 生成も対応。',
        },
      ],
      faqs: [
        {
          q: 'OMG は無料ですか？アカウントは必要ですか？',
          a: 'はい。MIT ライセンスの完全無料オープンソース CLI で、アカウント登録なしでローカル実行できます。',
        },
        {
          q: 'nvm、pyenv、mise、Homebrew の代わりになりますか？',
          a: 'はい。.nvmrc、.node-version、.python-version、.tool-versions を自動認識し、システムパッケージとランタイムを 1 つのツールで管理できます。',
        },
      ],
    },
  ],
  [
    'de',
    {
      meta: LOCALE_META_MAP.get('de')!,
      title: 'OMG — Paket- & Runtime-Manager für Linux, WSL2 und macOS',
      description:
        'Verwalten Sie Systempakete (pacman/AUR, APT, DNF, Homebrew) und 13+ Sprach-Runtimes (Node.js, Python, Go, Rust) ohne Shims mit Live-CVE-Schutz. Kostenlos & MIT.',
      kicker: 'Kostenlose Open-Source-CLI · MIT-Lizenz',
      h1: 'Systempakete und 13+ Sprach-Runtimes in einer einzigen schnellen CLI.',
      lead: 'Delegiert sauber an pacman/AUR, APT, DNF und Homebrew, erkennt .nvmrc, .python-version und .tool-versions automatisch ohne langsame Shims und prüft Pakete vor der Installation auf CVEs.',
      installHeading: 'In einem Befehl installieren',
      installNote: 'Für x86_64 Linux, WSL2 und Apple Silicon macOS. Kein Konto erforderlich.',
      primaryCta: 'Schnellstart öffnen',
      secondaryCta: 'Mit mise, nvm, yay & Homebrew vergleichen',
      securityCta: 'OMG Security (Deutsch) öffnen',
      securityHref: `${SECURITY_ORIGIN}/de/`,
      cards: [
        {
          title: '4 native System-Backends',
          body: 'Einheitliches omg install für pacman + Bubblewrap-AUR-Sandbox, APT, DNF und Homebrew.',
        },
        {
          title: '13+ Zero-Shim Runtimes',
          body: 'Direkte PATH-Aktivierung für Node.js, Bun, Deno, Python, Rust, Go, Ruby, Java, Zig, .NET, PHP und Swift.',
        },
        {
          title: 'Live-CVE & Malware-Prüfung',
          body: 'Integrierte Pre-Install-Prüfung über OMG Security sowie omg audit für CycloneDX-SBOMs und Secret-Scans.',
        },
      ],
      faqs: [
        {
          q: 'Ist die OMG CLI kostenlos?',
          a: 'Ja, OMG steht unter der MIT-Lizenz, ist dauerhaft kostenlos und funktioniert vollständig ohne Konto.',
        },
        {
          q: 'Ersetzt OMG nvm, pyenv und mise?',
          a: 'Ja. OMG liest bestehende .nvmrc-, .node-version-, .python-version- und .tool-versions-Dateien direkt ohne Shell-Verzögerung.',
        },
      ],
    },
  ],
  [
    'es',
    {
      meta: LOCALE_META_MAP.get('es')!,
      title: 'OMG — Gestor de Paquetes y Runtimes para Linux, WSL2 y macOS',
      description:
        'Unifica pacman/AUR, APT, DNF y Homebrew con más de 13 runtimes (Node.js, Python, Go, Rust) sin shims y con protección CVE en tiempo real. Gratis bajo licencia MIT.',
      kicker: 'CLI Open Source Gratuita · Licencia MIT',
      h1: 'Paquetes del sistema y más de 13 runtimes en una sola CLI segura.',
      lead: 'Delega en pacman/AUR, APT, DNF y Homebrew sin romper tu base de datos del sistema, cambia versiones desde .nvmrc y .tool-versions sin shims y bloquea paquetes maliciosos antes de instalar.',
      installHeading: 'Instala con un solo comando',
      installNote: 'Compatible con Linux x86_64, WSL2 y macOS Apple Silicon. Sin cuenta requerida.',
      primaryCta: 'Guía de inicio rápido',
      secondaryCta: 'Comparar con mise, nvm, yay y Homebrew',
      securityCta: 'Abrir OMG Security (Español)',
      securityHref: `${SECURITY_ORIGIN}/es/`,
      cards: [
        {
          title: '4 backends nativos unificados',
          body: 'Un solo omg install para pacman + AUR en sandbox Bubblewrap, APT, DNF y Homebrew.',
        },
        {
          title: '13+ runtimes sin shims',
          body: 'Activación directa en PATH para Node.js, Bun, Deno, Python, Rust, Go, Ruby, Java, Zig, .NET, PHP y Swift.',
        },
        {
          title: 'Protección CVE y malware al instalar',
          body: 'Conectado a OMG Security para bloquear malware pre-CVE y generar SBOMs CycloneDX con omg audit.',
        },
      ],
      faqs: [
        {
          q: '¿OMG requiere cuenta o suscripción?',
          a: 'No. La CLI de OMG es 100 % open source (MIT), gratuita para siempre y funciona localmente sin iniciar sesión.',
        },
        {
          q: '¿Puedo migrar desde nvm, pyenv o mise?',
          a: 'Sí. OMG detecta .nvmrc, .node-version, .python-version y .tool-versions automáticamente.',
        },
      ],
    },
  ],
  [
    'pt-br',
    {
      meta: LOCALE_META_MAP.get('pt-br')!,
      title: 'OMG — Gerenciador de Pacotes e Runtimes para Linux, WSL2 e macOS',
      description:
        'Unifique pacman/AUR, APT, DNF e Homebrew com 13+ runtimes (Node.js, Python, Go, Rust) sem shims e proteção CVE em tempo real. Grátis sob licença MIT.',
      kicker: 'CLI Open Source Gratuita · Licença MIT',
      h1: 'Pacotes do sistema e 13+ runtimes de linguagem em uma única CLI segura.',
      lead: 'Delega ao pacman/AUR, APT, DNF e Homebrew mantendo seu sistema limpo, troca versões via .nvmrc e .tool-versions sem shims e valida CVEs e malware antes de instalar.',
      installHeading: 'Instale com um comando',
      installNote: 'Compatível com Linux x86_64, WSL2 e macOS Apple Silicon. Sem conta necessária.',
      primaryCta: 'Abrir guia rápido',
      secondaryCta: 'Comparar com mise, nvm, yay e Homebrew',
      securityCta: 'Abrir OMG Security (Português)',
      securityHref: `${SECURITY_ORIGIN}/pt-br/`,
      cards: [
        {
          title: '4 backends nativos unificados',
          body: 'Use omg install no pacman + AUR com sandbox Bubblewrap, APT, DNF e Homebrew.',
        },
        {
          title: '13+ runtimes zero-shim',
          body: 'Ativação direta no PATH para Node.js, Bun, Deno, Python, Rust, Go, Ruby, Java, Zig, .NET, PHP e Swift.',
        },
        {
          title: 'Segurança CVE e malware na instalação',
          body: 'Integrado à OMG Security para bloquear pacotes maliciosos e gerar SBOMs CycloneDX com omg audit.',
        },
      ],
      faqs: [
        {
          q: 'O OMG CLI é gratuito?',
          a: 'Sim, tem licença MIT, é gratuito para sempre e roda localmente sem precisar de conta.',
        },
        {
          q: 'Funciona com arquivos .nvmrc e .tool-versions?',
          a: 'Sim. O OMG detecta automaticamente .nvmrc, .node-version, .python-version e .tool-versions.',
        },
      ],
    },
  ],
  [
    'zh-cn',
    {
      meta: LOCALE_META_MAP.get('zh-cn')!,
      title: 'OMG — 适用于 Linux、WSL2 和 macOS 的统一包与运行时管理器',
      description:
        '通过单一快速 CLI 统一管理 pacman/AUR、APT、DNF、Homebrew 与 13+ 语言运行时（Node.js、Python、Go、Rust），零 Shim 直接切换 PATH 并内置实时 CVE 防护。MIT 开源免费。',
      kicker: '免费开源 CLI · MIT 许可证',
      h1: '用一个安全快速的 CLI 统一管理系统软件包与 13+ 语言运行时。',
      lead: '原生委托给 pacman/AUR、APT、DNF 与 Homebrew，不污染系统数据库；自动识别 .nvmrc 与 .tool-versions 实现零 Shim 瞬时切换，并在安装前拦截 CVE 与恶意包。',
      installHeading: '一行命令安装',
      installNote: '支持 x86_64 Linux、WSL2 与 Apple Silicon macOS，无需注册账户，永久免费。',
      primaryCta: '查看快速入门',
      secondaryCta: '对比 mise、nvm、yay 与 Homebrew',
      securityCta: '访问 OMG Security (中文)',
      securityHref: `${SECURITY_ORIGIN}/zh-cn/`,
      cards: [
        {
          title: '统一 4 大原生系统包管理器',
          body: '一个 omg install 覆盖 pacman + Bubblewrap 沙箱 AUR、APT、DNF 与 Homebrew。',
        },
        {
          title: '13+ 零 Shim 语言运行时',
          body: '直接 PATH 激活 Node.js、Bun、Deno、Python、Rust、Go、Ruby、Java、Zig、.NET、PHP 与 Swift。',
        },
        {
          title: '安装时实时 CVE 与恶意包防护',
          body: '直连 OMG Security 在落地前检测漏洞与投毒包，并支持 omg audit 导出 CycloneDX SBOM。',
        },
      ],
      faqs: [
        {
          q: 'OMG 需要注册账户或付费吗？',
          a: '不需要。OMG CLI 采用 MIT 许可证，永久免费开源，本地运行无需登录。',
        },
        {
          q: '能否替代 nvm、pyenv 或 mise？',
          a: '可以。OMG 自动读取现有的 .nvmrc、.node-version、.python-version 与 .tool-versions，并同时管理系统软件包。',
        },
      ],
    },
  ],
]);

export function getLocalizedHomeCopy(code: NonDefaultLocaleCode): LocalizedHomeCopy {
  return COPY_MAP.get(code)!;
}
