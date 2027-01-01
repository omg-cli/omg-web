import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Understand OMG and uv in plain English: uv is a dedicated Python package and project manager, while OMG manages Python plus 13 other runtimes, OS packages, and security audits.',
      focus: [
        'Why OMG and uv work great together instead of fighting over Python dependencies',
        'How OMG downloads verified standalone CPython builds and activates them per directory',
        'Keeping uv in charge of pyproject.toml, uv.lock, and fast Python wheel installs',
      ],
    },
    intermediate: {
      summary:
        'Compare Python version switching, virtual environment workflows, polyglot monorepos, and install-time CVE and behavioral security checks.',
      focus: [
        'Using OMG for Node, Go, Rust, Python, and system packages while uv handles Python dependencies',
        'SHA-256 verification against Astral standalone CPython release catalogs',
        'Running omg audit for SBOMs, secret scanning, and CVE checks across Python and JS repos',
      ],
    },
    expert: {
      summary:
        'Inspect OMG’s standalone CPython download verification, zero-shim PATH hook precedence, and multi-ecosystem security admission alongside uv.',
      focus: [
        'Validated Astral uv standalone CPython catalog resolution with SHA-256 verification',
        'Pin precedence across .python-version, pyproject.toml, and .tool-versions',
        'Combining uv lockfiles with omg audit scan and omg.lock drift checks',
      ],
    },
  },
  sections: [
    {
      id: 'summary',
      heading: 'Complementary Rust tools for Python and polyglot teams',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'uv (by Astral) is a fast Python package installer, resolver, virtual environment manager, and Python version manager written in Rust. It replaces `pip`, `pip-tools`, `virtualenv`, and `poetry` for Python projects.',
            'OMG is a polyglot package and runtime manager written in Rust. For Python, OMG downloads verified precompiled standalone CPython distributions with zero-shim PATH switching, while also managing 13 other runtimes (Node.js, Bun, Deno, Go, Rust, Ruby, Java, Zig, and more), native OS packages (`pacman`, `apt`, `dnf`, Homebrew), and install-time CVE and behavioral security checks.',
          ],
        },
      ],
    },
    {
      id: 'comparison',
      heading: 'Direct technical comparison',
      level: 'intermediate',
      blocks: [
        {
          kind: 'table',
          title: 'OMG vs uv across Python dependencies, polyglot runtimes, and security',
          columns: ['Dimension', 'OMG and uv'],
          rows: [
            [
              'Python dependency resolution',
              'uv is purpose-built for `pyproject.toml`, `uv.lock`, and blazing-fast PyPI wheel resolution. OMG intentionally leaves Python package installation to `uv` or `pip` inside virtual environments.',
            ],
            [
              'Python interpreter installs',
              'Both install precompiled standalone CPython binaries without compiling from source. OMG verifies SHA-256 digests and activates versions automatically via zero-shim PATH hooks.',
            ],
            [
              'Polyglot & OS scope',
              'OMG manages 14 language runtimes, 54 CLI tools, and native OS packages (`pacman`, `apt`, `dnf`, Homebrew) in one CLI. uv focuses exclusively on the Python ecosystem.',
            ],
            [
              'Security & SBOM auditing',
              'OMG provides `omg audit` for CVEs, secret scans, license checks, CycloneDX SBOMs, and live behavioral malware admission. uv does not include a multi-ecosystem CVE or SBOM gate.',
            ],
            [
              'Platform support',
              'OMG supports x86_64 Linux, WSL2, and Apple Silicon macOS. uv supports Linux, macOS, and native Windows.',
            ],
          ],
        },
      ],
    },
    {
      id: 'together',
      heading: 'Use OMG and uv together',
      level: 'beginner',
      blocks: [
        {
          kind: 'commands',
          title: 'Polyglot runtime switching with uv for Python dependencies',
          commands: ['omg use python 3.13', 'omg use node 22', 'uv sync', 'omg audit'],
        },
      ],
    },
    {
      id: 'choosing',
      heading: 'When to choose OMG, uv, or both',
      level: 'beginner',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Use both if your Python repositories also depend on Node.js, Go, Rust, or system packages: let OMG manage runtimes, OS packages, and security audits while uv manages `uv.lock` and wheels.',
            'Use uv alone if your work is strictly Python-only or requires native Windows outside WSL2.',
            'Use OMG when you want one consistent CLI across every language runtime, native OS backend, and supply-chain security audit.',
          ],
        },
      ],
    },
  ],
  sources: [
    { title: 'OMG Python runtime guide', href: '/runtimes/python/' },
    { title: 'OMG security and audit docs', href: '/docs/security/' },
    { title: 'Astral uv documentation', href: 'https://docs.astral.sh/uv/' },
  ],
  related: [
    '/runtimes/python/',
    '/compare/omg-vs-pyenv/',
    '/compare/omg-vs-conda/',
    '/docs/security/',
  ],
};
