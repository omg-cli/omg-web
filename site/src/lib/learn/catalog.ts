type LearningCategory = 'runtimes' | 'guides' | 'compare';

export interface LearningPageMeta {
  readonly slug: string;
  readonly category: LearningCategory;
  readonly title: string;
  readonly navLabel?: string;
  readonly description: string;
  /** Date the authored page content changed, not the deployment date. */
  readonly modified: string;
}

export const LEARNING_CATEGORIES = {
  runtimes: {
    title: 'Language runtimes',
    description:
      'Install and switch language versions, JavaScript runtimes, and SDKs. Check project pins, shell behavior, provider verification, and host-specific limits.',
  },
  guides: {
    title: 'Developer workflow guides',
    description:
      'Run project tasks, move existing yay, nvm, or asdf projects to OMG, and capture supported development environments with practical guides.',
  },
  compare: {
    title: 'Compare developer tools',
    description:
      'Compare OMG with mise, asdf, nvm, fnm, pyenv, uv, Nix, Homebrew, yay, paru, Snyk, and Socket using verified behavior and tradeoffs.',
  },
} as const;

export const LEARNING_PAGES = [
  {
    category: 'runtimes',
    slug: 'node',
    navLabel: 'Node.js',
    title: 'Manage Node.js versions with OMG',
    description:
      'Install Node.js in pure Rust, verify official SHA-256 digests, switch versions with .node-version or .nvmrc, and resolve PATH conflicts.',
    modified: '2026-11-11',
  },
  {
    category: 'runtimes',
    slug: 'bun',
    navLabel: 'Bun',
    title: 'Install and switch Bun versions',
    description:
      'Manage Bun versions with OMG, use .bun-version for a project, verify GitHub release checksums, and separate runtime management from Bun package dependencies.',
    modified: '2026-09-22',
  },
  {
    category: 'runtimes',
    slug: 'python',
    navLabel: 'Python',
    title: 'Manage Python versions and virtual environments',
    description:
      'Download standalone CPython with SHA-256 checks, detect pyproject.toml and .python-version pins, and isolate packages in virtual environments.',
    modified: '2026-11-11',
  },
  {
    category: 'runtimes',
    slug: 'go',
    navLabel: 'Go runtime',
    title: 'Manage Go versions with OMG',
    description:
      'Install Go, switch project versions with go.mod or .go-version, understand GOROOT and GOPATH tools, and verify toolchains on Linux, macOS, and WSL.',
    modified: '2026-09-21',
  },
  {
    category: 'runtimes',
    slug: 'rust',
    navLabel: 'Rust',
    title: 'Manage Rust toolchains with OMG',
    description:
      'Install Rust, switch between stable and nightly toolchains, use rust-toolchain.toml, and manage Cargo binaries alongside system packages.',
    modified: '2026-09-21',
  },
  {
    category: 'guides',
    slug: 'task-runner',
    title: 'Run project tasks across ecosystems with OMG',
    description:
      'Discover and run named tasks from Cargo, JavaScript, Python, Go Task, Ruby, Java, PHP, mise, and Make project files with omg run.',
    modified: '2026-11-11',
  },
  {
    category: 'guides',
    slug: 'migrate-from-yay',
    title: 'Migrate from yay to OMG on Arch Linux',
    description:
      'Map yay commands to OMG, understand the Bubblewrap build sandbox and security approval rules, and migrate safely while keeping pacman and yay installed.',
    modified: '2026-09-22',
  },
  {
    category: 'guides',
    slug: 'node-npm-pnpm',
    title: 'Use Node.js, npm, and pnpm with OMG',
    description:
      'Separate runtime selection from dependency installs. Use OMG-managed Node.js with npm or pnpm and run project scripts with omg run.',
    modified: '2026-09-22',
  },
  {
    category: 'guides',
    slug: 'migrate-from-nvm',
    title: 'Move an nvm project to OMG',
    description:
      'Reuse existing .nvmrc files, compare the selected Node.js version and executable path, and test OMG without deleting your nvm setup.',
    modified: '2026-09-22',
  },
  {
    category: 'guides',
    slug: 'migrate-from-asdf',
    title: 'Move an asdf project to OMG',
    description:
      'Try OMG with your existing .tool-versions, compare the selected runtime and command path, and keep asdf until your project tests pass.',
    modified: '2026-09-22',
  },
  {
    category: 'guides',
    slug: 'reproducible-dev-environments',
    title: 'Capture and check development environments',
    description:
      'On Arch, Debian, or Ubuntu, record explicit package names and selected runtimes in omg.lock, then check for drift without installing software.',
    modified: '2026-11-11',
  },
  {
    category: 'compare',
    slug: 'omg-vs-yay',
    title: 'OMG vs yay: Arch packages and sandboxed AUR builds',
    description:
      'Compare OMG and yay on Arch Linux: direct libalpm bindings, pure-Rust PKGBUILD parsing, Bubblewrap AUR sandboxing, and managed runtimes.',
    modified: '2026-09-22',
  },
  {
    category: 'compare',
    slug: 'omg-vs-mise',
    title: 'OMG vs mise: why choose OMG for package work?',
    description:
      'See where OMG earns its place beside mise: package investigation, audit evidence, and a reviewed AUR build path. Compare limits and try the workflow.',
    modified: '2026-09-22',
  },
  {
    category: 'compare',
    slug: 'omg-vs-asdf',
    title: 'OMG vs asdf: packages, runtimes, and project pins',
    description:
      'Compare OMG and asdf by architecture (direct PATH vs shell shims), configuration files (.tool-versions), and platform support. Includes verified tradeoffs.',
    modified: '2026-09-21',
  },
  {
    category: 'compare',
    slug: 'omg-vs-nvm',
    title: 'OMG vs nvm: Node.js versions and shell integration',
    description:
      'Compare OMG and nvm for Node.js runtime management. Understand compiled binary shell integration, .nvmrc compatibility, and multi-language support.',
    modified: '2026-09-21',
  },
  {
    category: 'compare',
    slug: 'omg-vs-pyenv',
    title: 'OMG vs pyenv: Python version switching and environments',
    description:
      'Compare OMG and pyenv for Python version management, .python-version support, virtual environment isolation, and direct PATH execution.',
    modified: '2026-09-21',
  },
  {
    category: 'compare',
    slug: 'omg-vs-volta',
    title: 'OMG vs Volta: moving a JavaScript toolchain',
    description:
      'Compare Node.js pin compatibility, package-manager behavior, OS package commands, and platform support before moving a Volta project to OMG.',
    modified: '2026-11-11',
  },
  {
    category: 'compare',
    slug: 'omg-vs-fnm',
    title: 'OMG vs fnm: Rust Node.js managers compared',
    description:
      'Compare OMG and fnm for fast Rust Node.js version switching, .nvmrc and .node-version support, multi-language runtimes, and install-time security checks.',
    modified: '2027-01-01',
  },
  {
    category: 'compare',
    slug: 'omg-vs-paru',
    title: 'OMG vs paru: Arch AUR helpers and sandboxing',
    description:
      'Compare OMG and paru on Arch Linux: default Bubblewrap AUR sandboxing, attended security gates, libalpm integration, and managed language runtimes.',
    modified: '2027-01-01',
  },
  {
    category: 'compare',
    slug: 'omg-vs-homebrew',
    title: 'OMG vs Homebrew: macOS and Linux packages',
    description:
      'Compare OMG and Homebrew across macOS delegation, native Linux backends (pacman, APT, DNF), per-project runtime pins, and install-time CVE audits.',
    modified: '2027-01-01',
  },
  {
    category: 'compare',
    slug: 'omg-vs-nix',
    title: 'OMG vs Nix: reproducible dev environments',
    description:
      'Compare OMG and Nix for reproducible developer environments: omg.lock drift checks and native OS packages vs /nix/store closures and flakes.',
    modified: '2027-01-01',
  },
  {
    category: 'compare',
    slug: 'omg-vs-uv',
    title: 'OMG vs uv: Python and polyglot toolchains',
    description:
      'Compare OMG and Astral uv: fast Python dependency resolution with uv.lock alongside OMG polyglot runtimes, native OS packages, and CVE audits.',
    modified: '2027-01-01',
  },
  {
    category: 'compare',
    slug: 'omg-vs-sdkman',
    title: 'OMG vs SDKMAN: Java and polyglot runtimes',
    description:
      'Compare OMG and SDKMAN for JDK version switching, JAVA_HOME management, zero-shim shell startup speed, OS packages, and security auditing.',
    modified: '2027-01-01',
  },
  {
    category: 'compare',
    slug: 'omg-vs-rustup',
    title: 'OMG vs rustup: Rust toolchains and CLI tools',
    description:
      'Compare OMG and rustup for rust-toolchain.toml switching, precompiled Rust CLI tools, cross-compilation targets, and polyglot workspace audits.',
    modified: '2027-01-01',
  },
  {
    category: 'compare',
    slug: 'omg-vs-rbenv',
    title: 'OMG vs rbenv: zero-shim Ruby management',
    description:
      'Compare OMG and rbenv for Ruby version switching: zero-shim PATH activation, full-stack Rails Node.js support, OS packages, and CVE audits.',
    modified: '2027-01-01',
  },
  {
    category: 'compare',
    slug: 'omg-vs-conda',
    title: 'OMG vs Conda: standalone Python vs prefixes',
    description:
      'Compare OMG and Conda/Miniforge: lightweight standalone CPython with .venv and 13 other runtimes vs scientific C/CUDA binary environments.',
    modified: '2027-01-01',
  },
  {
    category: 'compare',
    slug: 'omg-vs-snyk',
    title: 'OMG Security vs Snyk: CLI & supply-chain audits',
    description:
      'Compare OMG and OMG Security with Snyk: MIT local CLI audits, install-time behavioral malware checks, zero-signup GitHub Actions, and 14-tool MCP.',
    modified: '2027-01-01',
  },
  {
    category: 'compare',
    slug: 'omg-vs-socket',
    title: 'OMG Security vs Socket: behavioral malware defense',
    description:
      'Compare OMG Security and Socket for install-time behavioral malware detection across 63 ecosystems, Bubblewrap AUR sandboxing, and AI agent MCP.',
    modified: '2027-01-01',
  },
] as const satisfies readonly LearningPageMeta[];

export const learningHref = (page: LearningPageMeta): string => `/${page.category}/${page.slug}/`;
