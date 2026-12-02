# omg-web

Website, documentation site, and web workers for OMG.

Licensed under the [MIT License](LICENSE).

## Structure

- `site/` - SvelteKit public, account, and operator application
- `shared/` - cross-runtime contracts
- `workers/api/` - independently deployed licensing, billing, telemetry, and administration API

## Documentation development

The site targets **OMG v0.2.0 (public beta)** and uses SveltePress for Markdown guides alongside its typed handbook. AI-friendly endpoints are served at `/llms.txt`, `/llms-full.txt`, `/docs/manifest.json`, and `/mcp`. See [the platform decision](docs/decisions/2026-11-11-documentation-platform.md) for architecture and [documentation maintenance](docs/operations/documentation-maintenance.md) for source review, validation and publishing checks.

## Related Repository

Core Rust CLI and daemon live in:

- `https://github.com/omg-cli/omg`
