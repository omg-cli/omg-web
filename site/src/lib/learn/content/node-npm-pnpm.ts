import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Understand the clean separation of jobs: OMG manages which version of Node.js is active, while npm or pnpm installs your project’s JavaScript packages.',
      focus: [
        'What OMG handles (Node.js runtime + PATH) vs what npm and pnpm handle (node_modules)',
        'Avoiding lockfile mix-ups by keeping runtime and dependency tools distinct',
        'Running project scripts with omg run without guessing npm run vs pnpm run',
      ],
    },
    intermediate: {
      summary:
        'Pair OMG’s automatic Node.js version switching with repeatable npm ci and pnpm frozen-lockfile installs and unified omg run script execution.',
      focus: [
        'Verifying the active Node.js runtime with omg which node before installing dependencies',
        'Repeatable installs with npm ci and pnpm install --frozen-lockfile',
        'Executing package.json scripts and forwarding flags through omg run',
      ],
    },
    expert: {
      summary:
        'Keep CI pipelines deterministic across mixed JS/TS monorepos by understanding lockfile detection, packageManager precedence, bun.lock edge cases, and non-interactive runner ties.',
      focus: [
        'How OMG’s task runner resolves npm, pnpm, Yarn, Bun, and Deno from manifests and lockfiles',
        'Setting packageManager explicitly for bun.lock repositories',
        'Eliminating non-interactive CI ambiguity with --using and frozen lockfile checks',
      ],
    },
  },
  sections: [
    {
      id: 'boundaries',
      heading: 'Toolchain responsibilities and boundaries',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Maintaining clean developer environments requires clear boundaries between runtime orchestration and project dependency management. Mixing these responsibilities leads to lockfile corruption and unexpected executable resolution.',
          ],
        },
        {
          kind: 'table',
          title: 'Layer responsibilities in the Node.js ecosystem',
          columns: ['Layer', 'Responsibility'],
          rows: [
            [
              'OMG',
              'Downloads, validates, and activates the Node.js runtime and its bundled npm/npx executables on PATH. Auto-switches versions based on project pins (.node-version, .nvmrc, package.json).',
            ],
            [
              'npm',
              'Resolves JavaScript/TypeScript dependencies, creates node_modules, and maintains package-lock.json for npm-based repositories.',
            ],
            [
              'pnpm',
              'Manages content-addressable dependencies, hard links, and maintains pnpm-lock.yaml for pnpm-based repositories.',
            ],
            [
              'OMG Task Runner',
              'Auto-discovers and runs tasks declared in package.json (omg run <task>) across ecosystems with priority 90, passing arbitrary arguments directly.',
            ],
          ],
        },
      ],
    },
    {
      id: 'working-with-npm',
      heading: 'Working with an existing npm project',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'When entering an npm project, OMG’s shell hook activates the Node.js version pinned in `.node-version` or `.nvmrc`. To ensure repeatable builds from your committed `package-lock.json`, use `npm ci` rather than `npm install`.',
          ],
        },
        {
          kind: 'commands',
          title: 'Verify environment and install with npm ci',
          commands: ['omg which node', 'node --version', 'npm --version', 'npm ci', 'omg run test'],
        },
      ],
    },
    {
      id: 'working-with-pnpm',
      heading: 'Working with an existing pnpm project',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'pnpm uses its own global store and hard-link layout. When using OMG to provide the base Node.js interpreter for pnpm, ensure your frozen lockfile checks match the project requirements.',
          ],
        },
        {
          kind: 'commands',
          title: 'Verify environment and install with pnpm',
          commands: [
            'node --version',
            'pnpm --version',
            'pnpm install --frozen-lockfile',
            'omg run build',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'OMG’s task runner selects npm, pnpm, Yarn, or Bun from package.json packageManager or recognized lockfiles. The published CLI recognizes bun.lockb, but not Bun’s newer bun.lock; set packageManager to bun in package.json for a bun.lock project. Deno tasks are read from deno.json.',
        },
      ],
    },
    {
      id: 'task-runner',
      heading: 'Cross-ecosystem task execution with OMG run',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'In `src/core/task_runner.rs`, OMG inspects `package.json` `scripts` and executes them directly. You do not need to remember whether a repository uses `npm run`, `pnpm run`, or `bun run`: `omg run` detects the appropriate runner automatically.',
          ],
        },
        {
          kind: 'commands',
          title: 'Execute project scripts through OMG',
          commands: ['omg run dev', 'omg run build', 'omg run test -- --watch'],
        },
      ],
    },
    {
      id: 'ci-and-lockfiles',
      heading: 'CI lockfile discipline and runner edge cases',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'In CI and polyglot monorepos, pin both the Node.js runtime (`.node-version` or `.nvmrc`) and the JavaScript package manager (`packageManager` in `package.json`) so builds never drift silently across runners.',
            'OMG’s task runner selects npm, pnpm, Yarn, or Bun from `packageManager` first, then falls back to recognized lockfiles (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `bun.lockb`). Because the published CLI does not auto-detect Bun’s newer text `bun.lock` without `packageManager`, set `packageManager` explicitly in `package.json` for Bun projects. In non-interactive CI shells, pass `--using <ecosystem>` if multiple ecosystems define the same task name at equal priority.',
          ],
        },
        {
          kind: 'commands',
          title: 'Deterministic CI verification commands',
          commands: ['omg which node', 'npm ci', 'omg run test --using node'],
        },
      ],
    },
  ],
  sources: [
    { title: 'OMG runtime handbook', href: '/docs/runtimes/' },
    { title: 'pnpm installation', href: 'https://pnpm.io/installation' },
    { title: 'OMG polyglot task runner (src/core/task_runner.rs)', href: '/guides/task-runner/' },
    { title: 'npm ci command documentation', href: 'https://docs.npmjs.com/cli/commands/npm-ci' },
    {
      title: 'Bun lockfile documentation',
      href: 'https://github.com/oven-sh/bun/blob/main/docs/pm/lockfile.mdx',
    },
  ],
  related: ['/runtimes/node/', '/guides/migrate-from-nvm/', '/compare/omg-vs-mise/'],
};
