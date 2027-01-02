<script lang="ts">
  import { page } from '$app/state';
  import SeoHead from '../SeoHead.svelte';
  import {
    SECURITY_ORIGIN,
    serializeJsonLd,
    SITE_HOSTNAME,
    SITE_ORIGIN,
  } from '../../../../../shared/public-site';
  import HomeCommandTranslator from './HomeCommandTranslator.svelte';
  import HomeFeatureGrid from './HomeFeatureGrid.svelte';
  import HomeHero from './HomeHero.svelte';
  import HomeInstallation from './HomeInstallation.svelte';
  import { detectLocaleFromPath, localizePath } from '../../i18n/locales';

  interface Props {
    readonly path?: string;
    readonly title?: string;
    readonly description?: string;
  }

  let {
    path = '/',
    title = 'OMG — Package & Runtime Manager for Linux and macOS',
    description = 'Manage system packages and language versions with OMG. Supports JavaScript, Python, Go, Rust, Ruby, Java, Zig, Erlang, PHP, and Swift.',
  }: Props = $props();

  function safePathname(): string {
    try {
      return page.url.pathname;
    } catch {
      return path;
    }
  }

  const activeLocale = $derived(detectLocaleFromPath(safePathname()));
  const localizedPath = $derived(localizePath(path, activeLocale));
  const canonicalUrl = $derived(`${SITE_ORIGIN}${localizedPath}`);
  const homeFaqs = [
    {
      question: 'What is OMG?',
      answer:
        'OMG is a free, MIT-licensed CLI that unifies native system package managers (pacman/AUR, APT, DNF, and Homebrew) with zero-shim language runtime version management for Node.js, Bun, Deno, Python, Go, Rust, Ruby, Java, Zig, .NET, Erlang, PHP, and Swift.',
      href: '/docs/getting-started/',
      linkLabel: 'Start with the quickstart guide',
    },
    {
      question: 'Which operating systems and WSL2 environments does OMG support?',
      answer:
        'OMG supports x86_64 Linux distributions (Arch Linux, Debian, Ubuntu, and Fedora) and Apple Silicon macOS. On Windows, OMG runs inside supported x86_64 Linux distributions on WSL2.',
      href: '/docs/installation/',
      linkLabel: 'Check platform support and install options',
    },
    {
      question: 'Does OMG require an account or paid subscription?',
      answer:
        'No. The OMG CLI is open source under the MIT license, free forever, and works locally without an account or login.',
      href: '/docs/cli/',
      linkLabel: 'Browse the CLI reference',
    },
    {
      question: 'How do OMG install-time CVE and behavioral security checks work?',
      answer: `OMG integrates with OMG Security (security.${SITE_HOSTNAME}) to check packages against live CVE advisories and behavioral malware verdicts before they land, and provides omg audit for SBOM generation, secret scans, and license checks.`,
      href: SECURITY_ORIGIN,
      linkLabel: `Explore security.${SITE_HOSTNAME}`,
      external: true,
    },
    {
      question: 'How does OMG compare to pacman, apt, dnf, brew, nvm, Volta, pyenv, and mise?',
      answer:
        'OMG delegates system packages to your native package manager (pacman, apt, dnf, or Homebrew) so system databases stay clean, while replacing single-language or shim-based managers like nvm, Volta, and pyenv with direct PATH activation and automatic .nvmrc, .node-version, .python-version, and .tool-versions detection.',
      href: '/compare/',
      linkLabel: 'Compare OMG with mise, asdf, nvm, pyenv, Volta, and yay',
    },
    {
      question: 'How does OMG isolate Arch Linux AUR builds?',
      answer:
        'On Arch Linux, OMG parses PKGBUILD metadata in Rust and builds AUR packages inside an unprivileged Bubblewrap sandbox by default with isolated build directories and no access to your home folder or SSH keys.',
      href: '/compare/omg-vs-yay/',
      linkLabel: 'Read the OMG vs yay security comparison',
    },
    {
      question: 'How does OMG generate CycloneDX SBOMs and verify Sigstore provenance?',
      answer:
        'Run omg audit sbom to export CycloneDX inventories and omg audit slsa to verify release tarballs offline against published Sigstore provenance bundles.',
      href: '/docs/security/',
      linkLabel: 'Read the CLI security model',
    },
  ] as const;

  const structuredData = $derived(
    serializeJsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          '@id': `${SITE_ORIGIN}/#org`,
          name: 'OMG Package Manager',
          url: `${SITE_ORIGIN}/`,
          logo: `${SITE_ORIGIN}/icons/icon-512.png`,
          description:
            'OMG is a free open-source CLI for system packages and language runtimes on x86_64 Linux, WSL2, and Apple Silicon macOS.',
          sameAs: [
            'https://github.com/omg-cli/omg',
            'https://github.com/omg-security',
            'https://x.com/omgsecuritydev',
            SECURITY_ORIGIN,
          ],
          subOrganization: {
            '@type': 'Organization',
            '@id': `${SECURITY_ORIGIN}/#organization`,
            name: 'OMG Security',
            url: `${SECURITY_ORIGIN}/`,
          },
        },
        {
          '@type': 'WebSite',
          '@id': `${SITE_ORIGIN}/#website`,
          url: `${SITE_ORIGIN}/`,
          name: 'OMG Package Manager',
          publisher: { '@id': `${SITE_ORIGIN}/#org` },
          potentialAction: {
            '@type': 'SearchAction',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: `${SITE_ORIGIN}/docs/search/?q={search_term_string}`,
            },
            'query-input': 'required name=search_term_string',
          },
        },
        {
          '@type': 'SoftwareApplication',
          '@id': `${SITE_ORIGIN}/#software`,
          name: 'OMG Package Manager',
          softwareVersion: '0.2.1',
          applicationCategory: 'DeveloperApplication',
          applicationSubCategory: 'DeveloperTools',
          operatingSystem: 'Linux, macOS, WSL2',
          description:
            'A package and runtime manager for supported Linux distributions, Apple Silicon macOS, and WSL2.',
          url: `${SITE_ORIGIN}/`,
          downloadUrl: `${SITE_ORIGIN}/install.sh`,
          softwareHelp: `${SITE_ORIGIN}/docs/`,
          codeRepository: 'https://github.com/omg-cli/omg',
          license: 'https://opensource.org/licenses/MIT',
          publisher: { '@id': `${SITE_ORIGIN}/#org` },
          isRelatedTo: {
            '@type': 'SoftwareApplication',
            '@id': `${SECURITY_ORIGIN}/#software`,
            name: 'OMG Security API & Remote MCP',
            url: `${SECURITY_ORIGIN}/`,
          },
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
          featureList: [
            'System packages with pacman/AUR, APT/DEB, DNF/RPM, and Homebrew',
            'Language version management for JavaScript, Python, Go, Rust, Ruby, Java, Zig, Erlang, PHP, and Swift',
            'JavaScript runtime selection with Node.js, Bun, and Deno, plus .NET SDK version management',
            'Zero-shim execution with direct PATH shell integration',
            'Automatic version-file detection (.nvmrc, .node-version, .python-version, .tool-versions)',
            'Environment capture and drift checks on Arch, Debian, and Ubuntu',
            'Install-time CVE and behavioral security admission backed by OMG Security',
          ],
          isAccessibleForFree: true,
        },
        {
          '@type': 'FAQPage',
          '@id': `${canonicalUrl}#faq`,
          url: canonicalUrl,
          isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
          about: { '@id': `${SITE_ORIGIN}/#software` },
          mainEntity: homeFaqs.map(item => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        },
      ],
    })
  );
</script>

<SeoHead {title} {description} path={localizedPath} {structuredData} />

<main id="main-content" class="home">
  <HomeHero />

  <section class="scope-band" aria-label="Platform scope and capabilities">
    <div class="scope-grid home-shell">
      <div class="scope-metric">
        <span class="scope-label">Native backends</span>
        <div class="scope-reading"><strong>4</strong><span>system managers</span></div>
        <span class="scope-meta">pacman + AUR · APT · DNF · Homebrew</span>
      </div>
      <div class="scope-metric">
        <span class="scope-label">Language runtimes</span>
        <div class="scope-reading"><strong>13+</strong><span>zero-shim PATH</span></div>
        <span class="scope-meta">Node, Bun, Deno, Python, Rust, Go, Zig…</span>
      </div>
      <div class="scope-metric">
        <span class="scope-label">Security admission</span>
        <div class="scope-reading"><strong>Live</strong><span>CVE &amp; behavioral</span></div>
        <a class="scope-link" href={SECURITY_ORIGIN} rel="noopener noreferrer">
          security.{SITE_HOSTNAME} <span aria-hidden="true">↗</span><span class="sr-only">
            (external site)</span
          >
        </a>
      </div>
      <div class="scope-metric">
        <span class="scope-label">Open-source CLI</span>
        <div class="scope-reading"><strong>MIT</strong><span>free forever</span></div>
        <span class="scope-meta">No account required · Linux &amp; macOS</span>
      </div>
    </div>
  </section>

  <HomeFeatureGrid />
  <HomeCommandTranslator />
  <HomeInstallation />

  <section class="faq-band" aria-labelledby="faq-title">
    <div class="faq-inner home-shell">
      <div class="faq-header">
        <p class="faq-kicker">03 / Frequently asked questions</p>
        <h2 id="faq-title">Packages, runtimes, and security admission</h2>
      </div>
      <div class="faq-list">
        {#each homeFaqs as item, index (item.question)}
          <details class="faq-item" open={index === 0}>
            <summary>{item.question}</summary>
            <div class="faq-answer">
              <p>{item.answer}</p>
              <a
                class="faq-link"
                href={item.href}
                rel={'external' in item && item.external ? 'noopener noreferrer' : undefined}
              >
                {item.linkLabel}
                {#if 'external' in item && item.external}
                  <span aria-hidden="true">↗</span><span class="sr-only"> (external site)</span>
                {:else}
                  <span aria-hidden="true">→</span>
                {/if}
              </a>
            </div>
          </details>
        {/each}
      </div>
    </div>
  </section>
</main>

<style>
  :global(html) {
    scroll-behavior: smooth;
  }

  .home {
    overflow: clip;
    background: transparent;
  }

  .scope-band {
    border-bottom: 1px solid var(--rule);
    background: var(--panel);
  }

  .scope-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    padding-block: 1.75rem 1.9rem;
  }

  .scope-metric {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.3rem;
    padding-inline: clamp(0.85rem, 1.8vw, 1.85rem);
    border-left: 1px solid var(--rule);
  }

  .scope-metric:first-child {
    padding-left: 0;
    border-left: 0;
  }

  .scope-label {
    color: var(--ink-muted);
    font-size: 0.8125rem;
    font-weight: 500;
  }

  .scope-reading {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.2rem 0.65rem;
  }

  .scope-reading strong {
    color: var(--ink);
    font-family: var(--font-display);
    font-size: clamp(1.65rem, 2.4vw, 2.35rem);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.035em;
    line-height: 1.1;
  }

  .scope-reading span {
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    font-weight: 500;
  }

  .scope-meta,
  .scope-link {
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    line-height: 1.5;
  }

  .scope-link {
    color: var(--signal);
    text-decoration: none;
  }

  .scope-link:hover {
    text-decoration: underline;
    text-underline-offset: 0.25em;
  }

  .faq-band {
    border-top: 1px solid var(--rule);
    background: var(--panel);
  }

  .faq-inner {
    display: grid;
    grid-template-columns: minmax(0, 0.72fr) minmax(0, 1.28fr);
    gap: 2rem clamp(2rem, 5vw, 4rem);
    padding-block: clamp(2.5rem, 5vw, 4rem);
    align-items: start;
  }

  .faq-kicker {
    margin: 0 0 0.5rem;
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.72rem;
    font-weight: 500;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .faq-header h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(1.5rem, 2.4vw, 2rem);
    font-weight: 640;
    letter-spacing: -0.03em;
    line-height: 1.18;
    text-wrap: balance;
  }

  .faq-list {
    border-top: 1px solid var(--rule);
  }

  .faq-item {
    border-bottom: 1px solid var(--rule);
  }

  .faq-item summary {
    padding-block: 1rem;
    color: var(--ink);
    font-family: var(--font-display);
    font-size: 0.975rem;
    font-weight: 600;
    cursor: pointer;
    list-style-position: outside;
  }

  .faq-item summary:hover {
    color: var(--signal);
  }

  .faq-answer {
    padding: 0 0 1.15rem;
  }

  .faq-answer p {
    margin: 0 0 0.65rem;
    color: var(--ink-body);
    font-size: 0.9rem;
    line-height: 1.65;
  }

  .faq-link {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--signal);
    font-family: var(--font-mono);
    font-size: 0.78rem;
    font-weight: 500;
    text-decoration: none;
  }

  .faq-link:hover {
    text-decoration: underline;
    text-underline-offset: 0.25em;
  }

  @media (max-width: 56rem) {
    .faq-inner {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 60rem) {
    .scope-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1.25rem 0;
      padding-block: 1.5rem;
    }

    .scope-metric:nth-child(odd) {
      padding-left: 0;
      border-left: 0;
    }

    .scope-metric:nth-child(n + 3) {
      padding-top: 1.25rem;
      border-top: 1px solid var(--rule);
    }
  }

  @media (max-width: 34rem) {
    .scope-grid {
      grid-template-columns: 1fr;
      gap: 0;
      padding-block: 0.5rem;
    }

    .scope-metric {
      padding: 1rem 0;
      border-left: 0;
      border-top: 1px solid var(--rule);
    }

    .scope-metric:first-child {
      border-top: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    :global(html) {
      scroll-behavior: auto;
    }
  }
</style>
