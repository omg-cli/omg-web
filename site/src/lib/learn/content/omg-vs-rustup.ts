import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Understand OMG and rustup in plain English: rustup is the official Rust-only toolchain installer, while OMG manages Rust plus 13 other runtimes, OS packages, and security audits.',
      focus: [
        'Installing stable, beta, or nightly Rust toolchains with one command',
        'Reading rust-toolchain.toml automatically when you enter a Rust repository',
        'When rustup is still needed for custom cross-compilation targets or components',
      ],
    },
    intermediate: {
      summary:
        'Compare rust-toolchain.toml support, Cargo lockfile ownership, precompiled Rust CLI tool installs, and coexisting with existing rustup installations.',
      focus: [
        'Using OMG to install precompiled Rust CLI tools without waiting for cargo install builds',
        'Keeping Cargo and Cargo.lock in full control of crate dependencies',
        'Running omg audit for CVEs, secrets, and CycloneDX SBOM generation',
      ],
    },
    expert: {
      summary:
        'Inspect OMG’s native static.rust-lang.org manifest pipeline, SHA-256 verification, zero-shim PATH activation, and .mutation.lock integrity locking.',
      focus: [
        'Direct static.rust-lang.org manifest resolution with SHA-256 verification',
        'Zero-shim PATH activation compared to rustup proxy binaries in ~/.cargo/bin',
        'Coexisting cleanly with rustup when cross-compilation targets (wasm32, musl) are required',
      ],
    },
  },
  sections: [
    {
      id: 'summary',
      heading: 'Official Rust installer vs polyglot developer CLI',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'rustup is the official Rust toolchain multiplexer. It installs `rustc`, `cargo`, `clippy`, and `rustfmt`, manages proxy shims in `~/.cargo/bin`, and handles arbitrary cross-compilation targets (`rustup target add`).',
            'OMG downloads verified Rust toolchains directly from `static.rust-lang.org`, respects `rust-toolchain.toml`, activates them with zero shims, and pairs Rust with 13 other runtimes, native OS package managers, 54 precompiled developer CLI tools, and install-time CVE and behavioral security checks.',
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
          title: 'OMG vs rustup across Rust toolchains, cross-targets, and workspace scope',
          columns: ['Dimension', 'OMG and rustup'],
          rows: [
            [
              'Toolchain switching',
              'Both support stable, beta, nightly, and exact versions via `rust-toolchain.toml`. OMG uses zero-shim PATH activation; rustup uses proxy binaries in `~/.cargo/bin`.',
            ],
            [
              'Cross-compilation targets',
              'rustup excels at adding arbitrary targets and components (`wasm32-unknown-unknown`, `aarch64-unknown-linux-musl`, `rust-src`). Keep rustup when you manage many custom targets.',
            ],
            [
              'Rust CLI tools',
              'OMG installs precompiled developer tools (`ripgrep`, `fd`, `bat`, `ruff`, `starship`) directly instead of compiling from source with `cargo install`.',
            ],
            [
              'Polyglot & OS packages',
              'OMG manages Rust alongside Node.js, Python, Go, Zig, and native OS packages (`pacman`, `apt`, `dnf`, Homebrew). rustup is dedicated to Rust.',
            ],
            [
              'Security & SBOM auditing',
              'OMG includes `omg audit` for CVEs, secret scans, licenses, and CycloneDX SBOMs. rustup does not perform vulnerability or SBOM auditing.',
            ],
          ],
        },
      ],
    },
    {
      id: 'commands',
      heading: 'Use Rust with OMG',
      level: 'beginner',
      blocks: [
        {
          kind: 'commands',
          title: 'Install a Rust toolchain and audit a workspace',
          commands: ['omg use rust 1.86', 'rustc --version', 'omg run test', 'omg audit'],
        },
      ],
    },
    {
      id: 'choosing',
      heading: 'When to choose OMG or rustup',
      level: 'beginner',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Choose OMG if you want one CLI across Rust, Node.js, Python, Go, OS packages, precompiled CLI tools, and supply-chain security audits.',
            'Choose rustup if you regularly add custom cross-compilation targets, nightly components (`miri`, `llvm-tools`), or develop on native Windows outside WSL2.',
          ],
        },
      ],
    },
  ],
  sources: [
    { title: 'OMG Rust runtime guide', href: '/runtimes/rust/' },
    { title: 'OMG task runner guide', href: '/guides/task-runner/' },
    { title: 'rustup documentation', href: 'https://rust-lang.github.io/rustup/' },
  ],
  related: ['/runtimes/rust/', '/compare/omg-vs-mise/', '/docs/tools/', '/docs/security/'],
};
