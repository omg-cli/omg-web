import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Stop "works on my machine" surprises: save a snapshot of your installed tools and runtimes into omg.lock and check any machine against it safely without auto-installing anything.',
      focus: [
        'Taking a snapshot of your current machine with omg env capture',
        'Checking if another machine matches with omg env check (read-only)',
        'Committing omg.lock next to .node-version and package-lock.json',
      ],
    },
    intermediate: {
      summary:
        'Onboard teammates faster by sharing omg.lock via Git or GitHub Gist, checking drift on clone, and pairing OMG runtime pins with npm ci and omg run.',
      focus: [
        'Capturing and checking environment state on Arch, Debian, and Ubuntu',
        'Sharing secret or public inventories via omg env share and omg env sync',
        'End-to-end team onboarding loop from git clone to omg run test',
      ],
    },
    expert: {
      summary:
        'Understand exactly what omg.lock fingerprints (and what it intentionally leaves out) so you can wire omg env check cleanly into CI drift gates.',
      focus: [
        'Full SHA-256 inventory hash (16-char short ID) across ALPM/APT names and probed runtimes',
        'Scope boundaries: explicit package names and runtime versions vs OS package versions and app lockfiles',
        'Using omg env check nonzero exit codes as a read-only CI inventory gate',
      ],
    },
  },
  sections: [
    {
      id: 'quick-start',
      heading: 'What omg.lock does in plain English',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'When a project works on one laptop and fails on another, the cause is usually a missing system tool or a slightly different language version. `omg.lock` is a plain checklist of the system packages and OMG-managed runtimes your project expects.',
            'Running `omg env capture` writes that checklist for you. Running `omg env check` compares your machine against the checklist and prints any differences — it never installs or removes software behind your back.',
          ],
        },
        {
          kind: 'commands',
          title: 'Two safe commands to get started',
          commands: ['omg env capture', 'omg env check'],
        },
      ],
    },
    {
      id: 'capture-and-check',
      heading: 'Capturing state and verifying drift',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            '`omg env capture` supports the Arch ALPM and Debian/Ubuntu APT backends. It records explicit package names and probed runtime and registry-tool versions, then writes a full SHA-256 hash of that inventory to `omg.lock`. The CLI displays the first 16 characters as a short identifier.',
            'Run `omg env check` to compare `omg.lock` with the live system without installing packages. It reports missing or extra package names and runtime version differences. System package version changes under the same name are outside this check. Detected drift or a missing lockfile exits nonzero, so CI can use the command as an inventory gate.',
          ],
        },
        {
          kind: 'commands',
          title: 'Capture environment state and detect drift',
          commands: ['omg env capture', 'omg env check'],
        },
        {
          kind: 'note',
          tone: 'info',
          text: 'Commit omg.lock to your repository alongside your version files (.node-version, .python-version) and package manager lockfiles (package-lock.json, Cargo.lock).',
        },
      ],
    },
    {
      id: 'export-and-share',
      heading: 'Sharing the captured inventory',
      level: 'intermediate',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'You can share `omg.lock` through GitHub Gist with `omg env share`. The Gist is secret by default; add `--public` only when you want public visibility.',
            '`omg env sync <url>` downloads the lockfile into the current directory and runs a drift check. It does not install packages or runtimes. Review differences and install the needed software with the appropriate commands.',
          ],
        },
        {
          kind: 'commands',
          title: 'Share and check an environment inventory',
          commands: ['omg env share', 'omg env sync <gist-url>'],
        },
      ],
    },
    {
      id: 'team-workflow',
      heading: 'A team onboarding workflow',
      level: 'intermediate',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              text: 'The repository maintainer configures runtime pins and captures the working environment.',
              command:
                'omg env capture && git add omg.lock .node-version && git commit -m "chore: pin environment"',
            },
            {
              text: 'A new contributor clones the repository and runs an initial environment check.',
              command: 'git clone <repo> && cd <repo> && omg env check',
            },
            {
              text: 'If drift or missing runtimes are reported, inspect the differences and install the required versions.',
              command: 'omg use node',
            },
            {
              text: 'At a fresh prompt with the shell hook enabled, verify the project-selected Node.js and install the committed application dependencies.',
              command: 'node --version && npm ci',
            },
            {
              text: 'Run the project tasks using OMG’s polyglot task runner.',
              command: 'omg run test',
            },
          ],
        },
      ],
    },
    {
      id: 'why-reproducibility',
      heading: 'Recording installed packages and language runtimes',
      level: 'expert',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'Most developer environments drift because developers use different tools for each layer: OS packages are installed ad-hoc (`apt-get`, `pacman`, `brew`), language runtimes are managed by separate version tools, and project libraries are pinned in application lockfiles.',
            'OMG’s environment subsystem (`src/cli/env.rs` and `src/core/env/fingerprint.rs`) records explicitly installed system package names and selected OMG runtime versions in `omg.lock`. The capture probes every supported OMG runtime and registry tool and records the versions it finds. It does not record system package versions or application dependencies.',
          ],
        },
      ],
    },
  ],
  sources: [
    {
      title: 'OMG v0.1.224 environment commands',
      href: 'https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/cli/env.rs',
    },
    {
      title: 'OMG environment fingerprinting (src/core/env/fingerprint.rs)',
      href: 'https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/core/env/fingerprint.rs',
    },
    { title: 'OMG daily workflows guide', href: '/docs/workflows/' },
  ],
  related: ['/compare/omg-vs-mise/', '/guides/task-runner/', '/docs/configuration/'],
};
