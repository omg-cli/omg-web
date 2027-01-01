import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Use one simple command — omg run <task> — to build, test, or start almost any project without memorizing npm, cargo, poetry, or make syntax.',
      focus: [
        'Running common tasks with omg run build, omg run test, and omg run dev',
        'Letting OMG detect the project runner automatically instead of guessing commands',
        'Passing extra flags safely with -- when you need a custom port or option',
      ],
    },
    intermediate: {
      summary:
        'Forward arguments cleanly to underlying compilers and test frameworks, and work fluidly across polyglot repositories with npm, Cargo, Python, Go Task, and Make.',
      focus: [
        'Forwarding tool-specific flags after -- without shell quoting surprises',
        'Choosing an explicit runner with --using <ecosystem> when a repo has multiple tools',
        'Understanding mutually exclusive flags (--watch, --parallel, --using, --all)',
      ],
    },
    expert: {
      summary:
        'Control deterministic monorepo resolution via OMG’s compiled priority hierarchy, .omg.toml [scripts] tie-breakers, CI non-interactive behavior, and native mise.toml task execution.',
      focus: [
        'Compiled ecosystem priority order (Rust 100 down to Make 40) and non-interactive tie failures',
        'Disambiguating multi-ecosystem tasks with .omg.toml [scripts] or --using',
        'Running supported mise.toml [tasks.*] natively in Rust and auditing shell-executed scripts',
      ],
    },
  },
  sections: [
    {
      id: 'overview',
      heading: 'Run project tasks through one command',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'In multi-language projects and polyglot teams, developers constantly switch between different task runners: `cargo` in Rust, `npm`/`pnpm`/`bun` in JavaScript, `poetry` in Python, `go task` in Go, and `make` for legacy tooling. Remembering the specific runner syntax and configuration file for every project slows down daily development.',
            'OMG’s task runner in `src/core/task_runner.rs` discovers supported project tasks and runs them with `omg run <task>`. It can select a runtime required by a supported task before executing the underlying command.',
          ],
        },
        {
          kind: 'commands',
          title: 'Run project tasks with OMG',
          commands: ['omg run build', 'omg run test', 'omg run dev -- --port 8080'],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'Name a task when running this command. The CLI requires the task argument; if multiple ecosystems define the same task at equal priority, an attended shell prompts you to choose one. In a non-interactive shell, an unresolved tie fails. Use --using <ecosystem> to select a known ecosystem explicitly. --watch, --parallel, --using, and --all are mutually exclusive modes.',
          ],
        },
      ],
    },
    {
      id: 'argument-forwarding',
      heading: 'Argument forwarding and environment passthrough',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'OMG passes arguments directly to the underlying tool using the standard `--` separator. All flags following `--` are forwarded untouched to the underlying compiler, test framework, or script.',
          ],
        },
        {
          kind: 'commands',
          title: 'Forwarding arguments to underlying tasks',
          commands: [
            'omg run test -- --nocapture',
            'omg run build -- --release',
            'omg run lint -- --fix',
          ],
        },
      ],
    },
    {
      id: 'priority-hierarchy',
      heading: 'Ecosystem detection priority',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'When a repository contains multiple project files (for example, a monorepo with a `Makefile`, a `Cargo.toml`, and a `package.json`), OMG avoids ambiguity by evaluating tasks according to an explicit, compiled priority hierarchy in `src/core/task_runner.rs`:',
          ],
        },
        {
          kind: 'table',
          title: 'Task runner ecosystem priority order',
          columns: ['Ecosystem and priority', 'Manifest files and detection logic'],
          rows: [
            [
              '1. Rust (Priority 100)',
              'Cargo.toml enables the built-in Cargo tasks build, test, check, run, clippy, and fmt.',
            ],
            [
              '2. Node / Bun / Deno (Priority 90)',
              'package.json scripts and deno.json tasks. The packageManager field or recognized lockfiles select npm, pnpm, Yarn, or Bun for package.json scripts; current bun.lock is not recognized without packageManager.',
            ],
            [
              '3. Python (Priority 80)',
              'pyproject.toml [tool.poetry.scripts] and Pipfile [scripts].',
            ],
            [
              '4. Go Task (Priority 75)',
              'Taskfile.yml or Taskfile.yaml enables task --list and fallback execution through task.',
            ],
            [
              '5. Ruby (Priority 70)',
              'Rakefile enables task listing and fallback execution through rake.',
            ],
            [
              '6. Java (Priority 60)',
              'pom.xml (Apache Maven) or build.gradle / build.gradle.kts (Gradle).',
            ],
            ['7. PHP (Priority 50)', 'composer.json (`scripts`) executed via composer.'],
            [
              '8. mise (Priority 45)',
              'mise.toml or .mise.toml [tasks.*] declarations, parsed and planned without spawning the mise CLI; task scripts run through a shell.',
            ],
            ['9. Make (Priority 40)', 'Makefile targets executed via make.'],
            [
              'OMG Project Config',
              '.omg.toml [scripts] selects a preferred ecosystem when an existing task name is ambiguous; it does not define executable tasks.',
            ],
          ],
        },
      ],
    },
    {
      id: 'mise-parity',
      heading: 'Native execution of mise.toml tasks',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'If you are migrating a repository from mise or working in a repository that uses `mise.toml` for task definitions (`[tasks.build]`, `[tasks.test]`), OMG runs these tasks natively in pure Rust. You do not need to install the mise binary for the supported task subset. Review project task definitions before executing them: task scripts run through a shell. Compatibility does not imply that every mise task, plugin, template, or environment feature is implemented.',
          ],
        },
      ],
    },
  ],
  sources: [
    {
      title: 'OMG task runner implementation (src/core/task_runner.rs)',
      href: 'https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/core/task_runner.rs',
    },
    { title: 'OMG CLI reference for omg run', href: '/docs/cli/' },
    { title: 'OMG daily workflows guide', href: '/docs/workflows/' },
  ],
  related: ['/compare/omg-vs-mise/', '/guides/reproducible-dev-environments/', '/docs/runtimes/'],
};
