# Contributing to OMG Web

Thanks for your interest in contributing to OMG Web.

## Code of conduct

Be respectful and constructive. Harassment and discrimination are not tolerated.

## How to contribute

1. **Open an issue** first for bugs, feature requests, or design discussions.
2. **Branch from `main`** using a short, descriptive name
   (`feat/<area>-<summary>` or `fix/<area>-<summary>`).
3. **Keep changes small and focused.** One logical change per pull request.
4. **Add tests** for behavior you change (Vitest).
5. Run `npm run check` and open the pull request against `main`.

Use the pinned npm version via `corepack enable npm`. Diagnose install-policy conflicts without printing credentials or changing another user's npm configuration.

Deployment, migrations, hostname changes and session cleanup require separate authorization. See [production operations](docs/operations/svelte-production-cutover.md).

## Security

Report security issues privately per `SECURITY.md`. Do not include secrets,
tokens, or credentials in code, commits, or logs.

## Questions

Open a discussion or issue. Maintainers respond asynchronously.
