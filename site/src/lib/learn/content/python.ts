import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Python powers automation scripts, web backends, and data or AI projects. Install a ready-to-use Python version in one command—no C compilers required and without touching your operating system’s Python.',
      focus: [
        'One-command setup with omg use python 3.12 (precompiled, no build tools needed)',
        'Checking your active interpreter with python3 --version and omg which python',
        'Creating a project virtual environment (.venv) to keep libraries tidy',
      ],
    },
    intermediate: {
      summary:
        'Auto-switch Python versions per project using .python-version, pyproject.toml, and .tool-versions while keeping project packages isolated inside standard virtual environments.',
      focus: [
        'Version-file precedence across .python-version, pyproject.toml requires-python, and .tool-versions',
        'Isolating project dependencies in .venv while OMG manages the interpreter',
        'Discovering Poetry and Pipfile scripts via OMG’s task runner',
      ],
    },
    expert: {
      summary:
        'Inspect OMG’s standalone CPython distribution pipeline: validated Astral uv download catalog and GitHub fallback, SHA-256 verification, zero-shim PATH mechanics, CI pinning, and system Python isolation.',
      focus: [
        'Precompiled python-build-standalone catalog lookup, SHA-256 verification, and staged publishing',
        'Zero-shim PATH isolation from /usr/bin/python3 and explicit .venv/bin/python usage with shell hooks',
        'Pinning exact Python versions for reproducible local and CI environments',
      ],
    },
  },
  sections: [
    {
      id: 'quick-start',
      heading: 'Quick start: install Python in one command',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Python is widely used for scripting, web APIs, automation, and data science. Unlike managers that compile Python from source—which often fail when system C libraries are missing—OMG downloads ready-to-run Python builds straight into your user folder.',
            'Your operating system’s built-in Python stays completely untouched, so you can safely switch between Python 3.11, 3.12, and newer releases across projects.',
          ],
        },
        {
          kind: 'steps',
          steps: [
            {
              text: 'Install and activate Python 3.12.',
              command: 'omg use python 3.12',
            },
            {
              text: 'Confirm the active interpreter in your shell.',
              command: 'python3 --version && omg which python',
            },
            {
              text: 'Pin the version in your project folder so OMG switches to it automatically when you cd in.',
              command: 'echo "3.12" > .python-version',
            },
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'For installing third-party Python libraries like requests or fastapi, create a virtual environment inside your project (python3 -m venv .venv) rather than installing packages globally.',
        },
      ],
    },
    {
      id: 'install',
      heading: 'Precompiled CPython from standalone builds',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Compiling Python from source on every new machine requires C build toolchains, header files, and system development packages (like zlib, openssl, and libffi). OMG avoids this overhead by downloading validated, precompiled CPython distributions from the `python-build-standalone` project (`src/runtimes/python.rs` and `src/runtimes/python/catalog.rs`).',
            'OMG selects standard CPython builds from a validated Astral uv download catalog, including the host target, archive URL, and SHA-256 digest. Exact historical versions absent from that catalog can use a python-build-standalone GitHub release fallback. OMG verifies the archive and stages extraction before publishing the interpreter to its versions tree. On Linux the default path is `~/.local/share/omg/versions/python/<version>`; macOS uses `~/Library/Application Support/omg/versions/python/<version>`.',
          ],
        },
        {
          kind: 'commands',
          title: 'Install and switch Python versions',
          commands: [
            'omg use python 3.12',
            'omg use python 3.11',
            'omg list python',
            'omg which python',
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Published OMG releases target Linux x86_64 and Apple Silicon macOS. On Windows, run OMG inside WSL; Intel macOS and Linux ARM64 are not published release targets.',
          ],
        },
      ],
    },
    {
      id: 'version-files',
      heading: 'Project version detection and pyproject.toml support',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'OMG’s shell hook (`src/hooks/mod.rs`) searches the current directory and then its ancestors. The nearest directory with a Python requirement wins. Within one directory, the sources are checked in this order:',
          ],
        },
        {
          kind: 'steps',
          steps: [
            {
              text: 'Project `.python-version` file: first priority within the same directory.',
            },
            {
              text: '`pyproject.toml`: OMG reads the `[project] requires-python` specification if no `.python-version` is present.',
            },
            {
              text: '`.tool-versions`: multi-runtime configuration file for asdf and mise compatibility.',
            },
          ],
        },
        {
          kind: 'commands',
          title: 'Verify Python version selection',
          commands: ['python3 --version', 'omg which python', 'which -a python3'],
        },
      ],
    },
    {
      id: 'venv',
      heading: 'Virtual environments and dependency boundaries',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'OMG provides the selected Python interpreter. Project libraries should be isolated in a standard virtual environment created by that interpreter. This maintains a clean boundary between runtime management and package dependencies.',
          ],
        },
        {
          kind: 'commands',
          title: 'Create and use an isolated virtual environment',
          commands: [
            'python3 -m venv .venv',
            '.venv/bin/python --version',
            '.venv/bin/python -m pip install -r requirements.txt',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'OMG’s task runner discovers [tool.poetry.scripts] entries in pyproject.toml and [scripts] entries in Pipfile, with Python task priority 80. It does not currently discover PDM, Rye, or [project.scripts] entries.',
        },
      ],
    },
    {
      id: 'diagnose',
      heading: 'Diagnosing system Python conflicts',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Most Linux distributions and macOS ship a system-managed Python for operating-system utilities. OMG does not overwrite or mutate system Python packages in `/usr/bin/python3`. Instead, OMG manages user-space versions in its data directory. With shell integration enabled, a project pin selects the concrete installed version directory on PATH. Verify python3 at a fresh prompt before creating a virtual environment; Bash and Zsh directory hooks can override virtual-environment PATH activation on directory changes, so explicit `.venv/bin/python` invocations remain the most reliable option.',
          ],
        },
        {
          kind: 'commands',
          title: 'Check interpreter locations across your PATH',
          commands: ['omg which python', 'which -a python3', 'python3 --version'],
        },
      ],
    },
  ],
  sources: [
    {
      title: 'OMG Python manager implementation (src/runtimes/python.rs)',
      href: 'https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/runtimes/python.rs',
    },
    {
      title: 'python-build-standalone GitHub releases',
      href: 'https://github.com/indygreg/python-build-standalone/releases',
    },
    { title: 'Python venv documentation', href: 'https://docs.python.org/3/library/venv.html' },
  ],
  related: [
    '/compare/omg-vs-pyenv/',
    '/guides/reproducible-dev-environments/',
    '/docs/troubleshooting/',
  ],
};
