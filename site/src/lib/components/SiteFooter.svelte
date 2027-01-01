<script lang="ts">
  import { SECURITY_ORIGIN } from '../../../../shared/public-site';
  import BrandMark from './BrandMark.svelte';
  import Icon from './Icon.svelte';
</script>

<footer class="site-footer">
  <div class="footer-inner">
    <div class="footer-bar">
      <a class="footer-brand" href="/" aria-label="OMG Package Manager home">
        <BrandMark />
      </a>

      <nav aria-label="Footer navigation">
        <ul class="footer-links">
          <li><a href="/runtimes/">Runtimes</a></li>
          <li><a href="/guides/">Guides</a></li>
          <li><a href="/compare/">Comparisons</a></li>
          <li><a href="/tools/migrate/">Config Converter</a></li>
          <li><a href="/docs/">Docs</a></li>
          <li><a href="/updates/">Updates</a></li>
          <li>
            <a href={SECURITY_ORIGIN} rel="noopener noreferrer">
              Security Advisories<span class="ext-mark" aria-hidden="true">↗</span><span
                class="sr-only"
              >
                (external site)</span
              >
            </a>
          </li>
          <li><a href="/security/">Hardening Log</a></li>
          <li><a href="/privacy/">Privacy</a></li>
          <li><a href="/terms/">Terms</a></li>
        </ul>
      </nav>
    </div>
    <div class="footer-meta">
      <p>Built by <a href="https://latham.cloud/work/omg">Olen Latham</a>. No account required.</p>
      <div class="source-links">
        <a href="https://github.com/omg-cli/omg" rel="noopener noreferrer"
          >Source <Icon name="external" size={14} /></a
        >
        <a href="https://opensource.org/licenses/MIT" rel="noopener noreferrer"
          >MIT license <Icon name="external" size={14} /></a
        >
      </div>
    </div>
  </div>
</footer>

<style>
  .site-footer {
    border-top: 1px solid var(--rule);
    background: var(--paper);
  }
  .footer-inner {
    width: var(--site-width);
    margin: 0 auto;
  }
  .footer-meta {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0 1.5rem;
    padding-bottom: 1.75rem;
    color: var(--ink-muted);
    font-size: 0.78rem;
  }
  .footer-meta p {
    margin: 0;
    line-height: 1.65;
  }
  .footer-meta a {
    color: inherit;
    text-underline-offset: 0.2em;
  }
  .footer-meta a:hover {
    color: var(--signal);
  }
  .source-links {
    display: flex;
    gap: 1.5rem;
  }
  .source-links a {
    display: inline-flex;
    min-height: 2.75rem;
    align-items: center;
    gap: 0.4rem;
  }
  .footer-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem 2rem;
    align-items: center;
    justify-content: space-between;
    padding-block: 1.5rem 0.75rem;
  }
  .footer-brand {
    color: var(--ink);
    text-decoration: none;
  }
  .footer-links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.15rem 1.25rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .footer-links a {
    display: inline-flex;
    min-height: 2.75rem;
    align-items: center;
    gap: 0.2rem;
    color: var(--ink-muted);
    font-size: 0.8125rem;
    font-weight: 500;
    text-decoration: none;
    transition: color 0.14s ease;
  }
  .footer-links a:hover {
    color: var(--signal);
  }
  .ext-mark {
    font-size: 0.85em;
    line-height: 1;
  }
  @media (max-width: 39.99rem) {
    .footer-bar {
      align-items: flex-start;
      flex-direction: column;
    }
  }
</style>
