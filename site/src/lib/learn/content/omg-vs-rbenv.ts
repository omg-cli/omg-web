import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Pick between OMG and rbenv in plain English: use rbenv if you only manage Ruby with custom ruby-build flags, or OMG for Ruby plus 13 other runtimes and OS packages without shims.',
      focus: [
        'Replacing rbenv shims with OMG’s direct zero-shim PATH activation',
        'Managing Ruby alongside Node.js, Python, Go, Rust, and system packages in one CLI',
        'Keeping Bundler and Gemfile.lock in full control of Ruby gems',
      ],
    },
    intermediate: {
      summary:
        'Compare .ruby-version and .tool-versions detection, PATH execution overhead, and multi-language Rails or backend repository workflows.',
      focus: [
        'Handling Rails repositories that require both Ruby and Node.js or Bun in one tool',
        'Direct PATH resolution vs shim indirection in ~/.rbenv/shims',
        'Running omg audit for SBOMs, secret scans, and CVE admission checks',
      ],
    },
    expert: {
      summary:
        'Review OMG’s zero-shim shell hook, isolated runtime storage, and supply-chain security gates compared to rbenv and ruby-build.',
      focus: [
        'Eliminating shim lookup latency on every ruby, bundle, and rake invocation',
        'Integrating omg env check and omg audit into Rails CI pipelines',
        'When rbenv + ruby-build remains preferable for custom OpenSSL/YJIT source compile flags',
      ],
    },
  },
  sections: [
    {
      id: 'summary',
      heading: 'Zero-shim polyglot CLI vs Ruby shim manager',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'rbenv is a lightweight Ruby version manager that prepends a directory of shim executables to your `PATH` and relies on the `ruby-build` plugin to compile Ruby versions from source.',
            'OMG is a compiled Rust CLI that activates Ruby and 13 other runtimes (including Node.js and Bun for Rails asset pipelines) directly on `PATH` with zero shims, delegates system packages to `pacman`, `apt`, `dnf`, or Homebrew, and includes built-in CVE and behavioral security checks.',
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
          title: 'OMG vs rbenv across shims, Rails workflows, and security',
          columns: ['Dimension', 'OMG and rbenv'],
          rows: [
            [
              'Activation mechanism',
              'OMG updates `PATH` directly via a compiled shell hook with zero shims. rbenv routes every `ruby`, `gem`, and `bundle` command through shim scripts in `~/.rbenv/shims`.',
            ],
            [
              'Full-stack Rails repos',
              'OMG manages both Ruby and JavaScript runtimes (Node.js, Bun, Deno) plus OS libraries in one CLI. rbenv manages Ruby only and requires pairing with nvm, fnm, or another JS manager.',
            ],
            [
              'Custom compile flags',
              'rbenv with `ruby-build` is mature when you need custom C compiler or OpenSSL build flags (`RUBY_CONFIGURE_OPTS`).',
            ],
            [
              'Security & SBOM auditing',
              'OMG includes `omg audit` for CVEs, secrets, licenses, and CycloneDX SBOMs. rbenv has no built-in vulnerability or SBOM scanner.',
            ],
          ],
        },
      ],
    },
    {
      id: 'commands',
      heading: 'Use Ruby with OMG',
      level: 'beginner',
      blocks: [
        {
          kind: 'commands',
          title: 'Activate Ruby and Node.js together in a Rails workspace',
          commands: ['omg use ruby 3.4', 'omg use node 22', 'ruby --version', 'omg doctor'],
        },
      ],
    },
    {
      id: 'choosing',
      heading: 'When to choose OMG or rbenv',
      level: 'beginner',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Choose OMG if your Ruby apps also use Node.js, Bun, Python, or Go and you want zero-shim PATH activation, native OS package commands, and built-in security audits.',
            'Choose rbenv if you only need Ruby and depend on custom `ruby-build` source-compilation flags.',
          ],
        },
      ],
    },
  ],
  sources: [
    { title: 'OMG Ruby runtime guide', href: '/runtimes/ruby/' },
    { title: 'OMG runtime management docs', href: '/docs/runtimes/' },
    { title: 'rbenv repository', href: 'https://github.com/rbenv/rbenv' },
  ],
  related: ['/runtimes/ruby/', '/compare/omg-vs-asdf/', '/compare/omg-vs-mise/', '/runtimes/node/'],
};
