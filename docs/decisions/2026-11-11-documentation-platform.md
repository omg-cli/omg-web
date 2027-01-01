# Documentation platform

Decision recorded 2026-11-11. The published site uses this stack. The [2026-11-18 documentation experience audit](../audits/2026-11-18-documentation-experience.md) compares current alternatives and records the reader and agent retrieval changes.

OMG keeps SvelteKit and uses **SveltePress 1.10.0** for new Markdown pages. The existing handbook and learning content stay in their typed block format, preserving their URLs, diagrams and escaping guarantees. Each document has one editable source. A server catalog derives search, Markdown exports, the manifest and agent indexes from those sources.

## Why SveltePress

The user chose SveltePress after considering a separate Astro/Starlight docs app. [Starlight](https://starlight.astro.build/) is an Astro framework; Astro's Svelte integration renders Svelte components, but does not install Starlight into SvelteKit. [SveltePress](https://sveltepress.site/reference/vite-plugin/) integrates through Vite and supplies Markdown compilation with Svelte components. A second mdsvex processor would duplicate that responsibility.

The custom OMG layout retains the approved neutral light/dark theme, existing navigation and Cloudflare CSP. The default SveltePress theme is not installed. `sveltepress()` installs SvelteKit once and receives the existing adapter/CSP options through `svelteKitOptions`.

SveltePress 1.10.0 wraps native `+page.svelte` and `+layout.svelte` files as well as Markdown. Its wrapping mishandles existing multiline `<svelte:head>` tags. `site/tools/sveltepress-scope.ts` therefore scopes its layout transform to Markdown and omits its native-page HMR wrapper. Native Svelte pages retain their SvelteKit layout. An upgrade must verify this adapter, including native admin pages, Markdown compilation and development reloads. No dependency files are patched.

## Search and agent access

Search must work through ordinary links and a GET form with JavaScript disabled. Pagefind assumed a different output layout for the Cloudflare adapter. The shared catalog also includes typed handbook pages that a Markdown-only index would miss.

## Source review and limits

The [maintenance runbook](../operations/documentation-maintenance.md) describes release pins, upstream comparison and when to advance a review date.

This is a source review with website/browser verification. It does not certify every CLI command or provider download on every supported platform. The audit records remaining advanced coverage and execution gaps in [the CLI documentation audit](../audits/2026-11-11-cli-documentation.md).
