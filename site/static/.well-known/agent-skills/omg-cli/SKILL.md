---
name: omg-cli
version: "0.2.1"
description: Install and operate OMG Package Manager (v0.2.1) for system packages, language runtimes, environment lockfiles, and security audits on Linux and Apple Silicon macOS.
---

# OMG CLI Skill (v0.2.1)

OMG is a unified package and runtime manager for supported x86_64 Linux distributions (Arch, Debian, Ubuntu, Fedora), Linux inside WSL2, and Apple Silicon (aarch64) macOS. Native Windows and Intel macOS are not supported.

## Documentation & Live Reference

Before guessing flags or behavior, consult OMG's machine-readable documentation:

- Index: `https://getomg.dev/llms.txt`
- Full documentation: `https://getomg.dev/llms-full.txt`
- MCP server (Streamable HTTP): `https://getomg.dev/mcp`
- JSON search: `https://getomg.dev/docs/search.json?q=<query>`
- Manifest: `https://getomg.dev/docs/manifest.json`
- Markdown pages: request any `/docs/...` URL with `Accept: text/markdown` or append `.md`

## Installation

Download and inspect the official installer before running it (requires a system-installed `gh` CLI for Sigstore provenance verification):

```bash
curl --proto '=https' --tlsv1.2 -fsSL https://getomg.dev/install.sh -o omg-install.sh
bash omg-install.sh
```

Useful installer options:
- `OMG_VERSION=v0.2.1` to pin a specific release
- `OMG_NO_TELEMETRY=1` to disable anonymous telemetry without prompting
- `OMG_SKIP_SHELL=1` to skip shell integration edits

Verify installation and environment health:

```bash
omg --version
omg doctor
```

## Core Commands

### Search & Install Packages

OMG delegates to the host OS package manager (ALPM/AUR on Arch, APT on Debian/Ubuntu, DNF/RPM on Fedora, Homebrew on Apple Silicon macOS) and runs automatic security admission checks before installation.

```bash
omg search ripgrep
omg info ripgrep
omg install ripgrep --dry-run
omg install ripgrep
omg update
```

Note: `--yes` skips routine confirmation prompts in non-interactive runs, but does not bypass security findings.

### Manage Language Runtimes

Switch isolated user-space runtimes (Node.js, Python, Go, Rust, Ruby, Java, Bun, Deno, Pi, Zig, .NET, Erlang, PHP, Swift) without mutating system defaults:

```bash
omg use node 22
omg use python 3.12
```

npm, pnpm, and Bun retain ownership of JavaScript project dependencies and lockfiles.

### Environments & Drift Checks

Environment lockfile capture and drift checks apply on Arch, Debian, and Ubuntu:

```bash
omg env check
omg env sync
```

### Security Audits

Run vulnerability checks, secret scans, SBOM export, SLSA verification, and EOL checks:

```bash
omg audit check npm lodash 4.17.21
omg audit scan
omg audit secrets
omg audit sbom
omg audit eol
omg audit slsa <package>
```

### Interactive Dashboard

Launch the terminal UI dashboard to inspect packages, runtimes, and system status interactively:

```bash
omg dash
```

## Safe Agent Practices

1. Prefer read-only discovery (`omg search`, `omg info`, `omg doctor`, `omg install --dry-run`) before mutating host state.
2. Run `<command> --help` or query `https://getomg.dev/mcp` to verify exact subcommands and options.
3. Never attempt to bypass security admission blocks or Sigstore verification checks.
