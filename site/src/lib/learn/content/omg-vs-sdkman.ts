import type { LearningContent } from '../page';

export const content: LearningContent = {
  tracks: {
    beginner: {
      summary:
        'Pick between OMG and SDKMAN in plain English: use SDKMAN for niche JVM SDKs like Gradle, Maven, or Groovy, or OMG for Java plus 13 other runtimes and OS packages in one fast CLI.',
      focus: [
        'Fast zero-shim JDK switching without heavy Bash startup scripts',
        'Managing Java alongside Node.js, Python, Go, Rust, and system packages',
        'When SDKMAN’s broader JVM candidate catalog (Gradle, Kotlin, Scala) is still useful',
      ],
    },
    intermediate: {
      summary:
        'Compare JDK version switching, JAVA_HOME management, shell startup overhead, and polyglot repository workflows across Linux, WSL2, and Apple Silicon macOS.',
      focus: [
        'Direct PATH activation and JAVA_HOME export on directory change',
        'Reusing project version pins across Java and frontend/backend services',
        'Running omg audit for SBOMs, secret scans, and CVE admission checks',
      ],
    },
    expert: {
      summary:
        'Review OMG’s compiled Rust Java runtime provider, archive checksum validation, zero-shim PATH hook, and supply-chain security boundaries.',
      focus: [
        'Compiled Rust binary vs Bash-based SDKMAN initialization scripts',
        'Checksum-verified JDK archive extraction and isolated home-directory storage',
        'Combining OMG JDK management with omg.lock environment drift checks',
      ],
    },
  },
  sections: [
    {
      id: 'summary',
      heading: 'Compiled polyglot CLI vs JVM-focused Bash manager',
      level: 'beginner',
      blocks: [
        {
          kind: 'paragraphs',
          paragraphs: [
            'SDKMAN! is a shell-based version manager dedicated to the JVM ecosystem, managing multiple Java distributions alongside Maven, Gradle, Kotlin, Scala, and Groovy.',
            'OMG is a compiled Rust CLI that manages Java alongside 13 other language runtimes (Node.js, Python, Go, Rust, Bun, Deno, .NET, and more), delegates OS packages to `pacman`, `apt`, `dnf`, or Homebrew, and adds install-time CVE and behavioral security checks.',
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
          title: 'OMG vs SDKMAN across JVM support, speed, and security',
          columns: ['Dimension', 'OMG and SDKMAN'],
          rows: [
            [
              'Implementation & shell speed',
              'OMG is a compiled Rust binary with a minimal zero-shim PATH hook. SDKMAN is implemented primarily in Bash/Zsh scripts sourced into your shell startup.',
            ],
            [
              'JVM ecosystem breadth',
              'OMG manages JDK versions and `JAVA_HOME` cleanly alongside 13 other languages. SDKMAN offers a wider catalog of JVM-specific build tools (Gradle, Maven, Groovy, Grails, Micronaut).',
            ],
            [
              'Polyglot & OS packages',
              'OMG unifies Java with Node.js, Python, Go, Rust, and native OS packages (`pacman`, `apt`, `dnf`, Homebrew). SDKMAN is scoped to JVM candidates.',
            ],
            [
              'Security & SBOM auditing',
              'OMG includes `omg audit` for CVEs, secrets, licenses, and CycloneDX SBOMs. SDKMAN focuses on SDK downloads without built-in vulnerability auditing.',
            ],
          ],
        },
      ],
    },
    {
      id: 'commands',
      heading: 'Switch JDK versions with OMG',
      level: 'beginner',
      blocks: [
        {
          kind: 'commands',
          title: 'Inspect and activate Java versions in one CLI',
          commands: ['omg list java --available', 'omg use java 21', 'java -version', 'omg doctor'],
        },
      ],
    },
    {
      id: 'choosing',
      heading: 'When to choose OMG or SDKMAN',
      level: 'beginner',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Choose OMG if your services combine Java with Node.js, Python, Go, or Rust and you want one fast, zero-shim CLI for runtimes, OS packages, and security audits.',
            'Choose SDKMAN if you live primarily inside the JVM ecosystem and rely on switching specific Maven, Gradle, Scala, or Micronaut candidate releases.',
          ],
        },
      ],
    },
  ],
  sources: [
    { title: 'OMG Java runtime guide', href: '/runtimes/java/' },
    { title: 'OMG runtime management docs', href: '/docs/runtimes/' },
    { title: 'SDKMAN! documentation', href: 'https://sdkman.io/usage' },
  ],
  related: ['/runtimes/java/', '/compare/omg-vs-mise/', '/compare/omg-vs-asdf/', '/docs/runtimes/'],
};
