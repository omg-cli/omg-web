import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Pick between OMG and Conda in plain English: use Conda or Miniforge for heavy scientific C/CUDA binary stacks, or OMG for fast standalone Python, standard .venv isolation, and 13 other runtimes.',
      focus: [
        'Why OMG avoids modifying your global shell prompt or base environment like Conda',
        'Using precompiled standalone CPython with standard virtual environments (.venv)',
        'When Conda/Miniforge conda-forge channels are still the right tool for native C++/CUDA libraries',
      ],
    },
    intermediate: {
      summary:
        'Compare lightweight standalone CPython + .venv workflows against Conda environments, disk footprint, polyglot repositories, and install-time CVE checks.',
      focus: [
        'Switching Python versions per folder via .python-version and pyproject.toml without conda activate',
        'Managing Python alongside Node.js, Rust, Go, and native OS packages in one CLI',
        'Running omg audit for CVEs, secrets, licenses, and CycloneDX SBOMs',
      ],
    },
    expert: {
      summary:
        'Evaluate standalone CPython archive verification and zero-shim PATH activation against Conda’s cross-language binary solver and prefix isolation.',
      focus: [
        'SHA-256 verified standalone CPython distributions vs conda-forge binary tarballs',
        'Keeping system libraries managed by native OS managers (pacman, APT, DNF, Homebrew)',
        'Supply-chain auditing with omg audit scan and omg audit sbom',
      ],
    },
  },
  sections: [
    {
      id: 'summary',
      heading: 'Fast developer runtimes vs scientific binary environments',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Conda (and its community-led distributions Miniforge and Mamba) is a cross-platform environment and binary package manager widely used in data science and scientific computing to bundle Python alongside native C, Fortran, and CUDA libraries.',
            'OMG is a lightweight compiled Rust CLI for software developers. For Python, OMG installs SHA-256 verified standalone CPython builds per project without touching your system Python, pairs cleanly with standard `.venv`, `pip`, or `uv`, and unifies Python with 13 other language runtimes, native OS packages, and install-time CVE and behavioral security checks.',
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
          title: 'OMG vs Conda across Python workflows, footprint, and security',
          columns: ['Dimension', 'OMG and Conda'],
          rows: [
            [
              'Python environment model',
              'OMG installs standalone CPython binaries and pairs with standard `.venv`, `pip`, or `uv`. Conda creates self-contained prefix directories containing both Python and compiled non-Python libraries.',
            ],
            [
              'Shell activation',
              'OMG activates the right Python automatically when you enter a project directory (`.python-version`, `pyproject.toml`). Conda typically injects a `(base)` environment into your shell and requires explicit `conda activate`.',
            ],
            [
              'Scientific C/CUDA stacks',
              'Conda and `conda-forge` remain unmatched when you need prebuilt native scientific binaries (GDAL, R, CUDA toolkits, custom BLAS) bundled per environment.',
            ],
            [
              'Polyglot & OS packages',
              'OMG natively manages 14 developer runtimes (Node.js, Bun, Rust, Go, Java, Python, and more) and delegates OS packages to `pacman`, `apt`, `dnf`, or Homebrew.',
            ],
            [
              'Security & SBOM auditing',
              'OMG includes built-in `omg audit` for CVEs, secret scans, license compliance, and CycloneDX SBOMs. Conda does not ship an integrated CVE admission gate.',
            ],
          ],
        },
      ],
    },
    {
      id: 'commands',
      heading: 'Set up a clean Python project with OMG',
      level: 'beginner',
      blocks: [
        {
          kind: 'commands',
          title: 'Standalone Python with standard virtual environment isolation',
          commands: [
            'omg use python 3.13',
            'python -m venv .venv',
            'source .venv/bin/activate',
            'omg audit',
          ],
        },
      ],
    },
    {
      id: 'choosing',
      heading: 'When to choose OMG or Conda',
      level: 'beginner',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Choose OMG if you build web backends, CLIs, automation, or AI apps using standard PyPI wheels and want fast automatic version switching plus Node.js, Rust, Go, OS packages, and security audits.',
            'Choose Conda or Miniforge if your data-science workflow depends on `conda-forge` native C/Fortran/CUDA stacks or R environments.',
          ],
        },
      ],
    },
  ],
  sources: [
    { title: 'OMG Python runtime guide', href: '/runtimes/python/' },
    { title: 'OMG vs pyenv comparison', href: '/compare/omg-vs-pyenv/' },
    { title: 'Conda documentation', href: 'https://docs.conda.io/' },
  ],
  related: [
    '/runtimes/python/',
    '/compare/omg-vs-uv/',
    '/compare/omg-vs-pyenv/',
    '/docs/security/',
  ],
};
