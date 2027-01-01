import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Node.js runs JavaScript and TypeScript tools, web apps, and scripts outside your browser—and comes with npm built in. Install the recommended release with one command and let OMG switch versions for you automatically.',
      focus: [
        'One-command setup with omg use node lts (includes node, npm, and npx)',
        'Checking your active version with node --version and omg which node',
        'Pinning a project version in .node-version so OMG switches automatically',
      ],
    },
    intermediate: {
      summary:
        'Work cleanly across repositories using .node-version, .nvmrc, .tool-versions, and package.json pins while keeping npm and pnpm dependency management separate from runtime switching.',
      focus: [
        'Version-file lookup order across .node-version, .nvmrc, .tool-versions, and package.json',
        'Runtime ownership versus npm, pnpm, and lockfile responsibilities',
        'Running package.json scripts directly with omg run <script>',
      ],
    },
    expert: {
      summary:
        'Inspect OMG’s pure-Rust Node.js pipeline: HTTPS index resolution, in-memory SHASUMS256.txt verification, streaming .tar.xz extraction, zero-shim PATH prepending, CI pinning, and PATH conflict diagnostics.',
      focus: [
        'In-memory SHASUMS256.txt verification and atomic staging into versions/node/<version>',
        'Zero-shim direct PATH prepending and deterministic alias resolution for CI pinning',
        'Diagnosing conflicting nvm shims or system Node.js installations on PATH',
      ],
    },
  },
  sections: [
    {
      id: 'quick-start',
      heading: 'Quick start: install Node.js in one command',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Node.js lets you run JavaScript and TypeScript on your machine—whether you are building a website, running a build tool, or executing scripts. Every Node.js release installed by OMG includes npm and npx automatically, with no extra setup or sudo required.',
            'If you are not sure which version to pick, start with lts (Long-Term Support). It is the stable release recommended for most projects.',
          ],
        },
        {
          kind: 'steps',
          steps: [
            {
              text: 'Download and activate the current LTS release of Node.js.',
              command: 'omg use node lts',
            },
            {
              text: 'Confirm that node and npm are ready in your terminal.',
              command: 'node --version && npm --version',
            },
            {
              text: 'Optionally save a version pin inside your project folder so OMG switches to it automatically whenever you cd into the folder.',
              command: 'echo "22" > .node-version',
            },
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'OMG stores Node.js inside your user directory and leaves any system-installed Node.js untouched, so trying OMG is safe and reversible.',
        },
      ],
    },
    {
      id: 'install',
      heading: 'Pure Rust Node.js installation without external processes',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Unlike shell wrappers that spawn curl, tar, and xz subprocesses, OMG manages Node.js entirely in compiled Rust (`src/runtimes/node.rs`). It queries the official index at `nodejs.org/dist/index.json`, downloads release archives directly over HTTPS, and parses `SHASUMS256.txt` to verify the archive hash in memory before extraction.',
            'Extraction is handled by OMG’s pure-Rust `.tar.xz` streaming unpacker (`extract_tar_xz`) into an isolated temporary directory. Once the regular file at `bin/node` is verified, the installation is published atomically to `~/.local/share/omg/versions/node/<version>`.',
          ],
        },
        {
          kind: 'commands',
          title: 'Install Node.js releases and aliases',
          commands: [
            'omg use node lts',
            'omg use node lts/iron',
            'omg use node 22',
            'omg list node',
            'omg which node',
          ],
        },
        {
          kind: 'paragraphs',
          paragraphs: [
            'OMG resolves aliases deterministically: `lts` maps to the current active LTS release from `index.json`, `lts/<codename>` (e.g. `lts/iron` or `lts/jod`) maps to that named release, and partial version numbers like `20` or `20.1` resolve to the newest matching release.',
            'Published OMG releases target Linux x86_64 and Apple Silicon macOS. On Windows, run OMG inside WSL; Intel macOS and Linux ARM64 are not published release targets.',
          ],
        },
      ],
    },
    {
      id: 'version-files',
      heading: 'Project version pin resolution order',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'When you enter a project directory, OMG’s compiled shell hook (`src/hooks/mod.rs`) walks upward through the directory tree. The nearest directory with a Node.js pin wins. Within one directory, it checks these sources in order:',
          ],
        },
        {
          kind: 'steps',
          steps: [
            {
              text: 'Explicit `.node-version` file in the project directory or any parent directory.',
            },
            {
              text: 'Legacy `.nvmrc` file (reused directly without configuration translation).',
            },
            {
              text: 'Multi-runtime `.tool-versions` file (asdf and mise compatibility).',
            },
            {
              text: '`package.json` engines (`engines.node`) or Volta pin (`volta.node`).',
            },
          ],
        },
        {
          kind: 'commands',
          title: 'Verify active Node.js and npm path in your shell',
          commands: ['omg which node', 'which -a node', 'node --version', 'npm --version'],
        },
      ],
    },
    {
      id: 'npm-boundary',
      heading: 'Runtime ownership vs package management',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'OMG manages the Node.js executable and the `npm` and `npx` binaries bundled with that release. omg use node updates the current symlink in the versions tree. When a project pin matches an installed version, the shell hook prepends that concrete version directory to PATH. The Linux data root defaults to ~/.local/share/omg; macOS uses ~/Library/Application Support/omg.',
            'OMG does not intercept or wrap `npm install` or `pnpm install`. Dependency resolution, `node_modules`, and lockfiles (`package-lock.json`, `pnpm-lock.yaml`) remain strictly under the control of their respective package managers.',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'To run project tasks defined in package.json without switching tools, use OMG’s native task runner: omg run <script> (e.g. omg run build, omg run test).',
        },
      ],
    },
    {
      id: 'troubleshooting',
      heading: 'Diagnosing PATH precedence and conflicting shims',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'A previously activated nvm, system installation, or another version manager can appear earlier in PATH. Review the shell profile and enable only the manager intended for this project. Keep the old installation until the new workflow works.',
            'Consult the runtime handbook for complete verification, storage, CI pinning, and version-file precedence details.',
          ],
        },
        {
          kind: 'commands',
          title: 'Inspect shell runtime resolution',
          commands: ['omg which node', 'which -a node', 'which -a npm'],
        },
      ],
    },
  ],
  sources: [
    {
      title: 'OMG runtime implementation (src/runtimes/node.rs)',
      href: 'https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/runtimes/node.rs',
    },
    {
      title: 'OMG shell hook resolution (src/hooks/mod.rs)',
      href: 'https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/hooks/mod.rs',
    },
    { title: 'Node.js official release distribution', href: 'https://nodejs.org/dist/' },
  ],
  related: [
    '/guides/node-npm-pnpm/',
    '/guides/migrate-from-nvm/',
    '/compare/omg-vs-nvm/',
    '/compare/omg-vs-volta/',
  ],
};
