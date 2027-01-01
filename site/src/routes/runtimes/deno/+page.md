---
title: 'Manage the Deno runtime with OMG'
description: 'Install verified Deno releases, pin JavaScript and TypeScript runtime versions, and keep Deno tasks and dependencies separate.'
navLabel: 'Deno'
section: Runtimes
order: 102
release: v0.2.1
source:
  repo: omg-cli/omg
  path: docs/runtimes.md
  reviewedCommit: b30fea266fb21df51f671892000a1b19e37039f3
  reviewedAt: '2026-12-26'
implementation:
  - src/runtimes/deno.rs
  - src/runtimes/common.rs
  - src/cli/runtimes.rs
  - src/hooks/mod.rs
tracks:
  beginner:
    summary: "Install Deno in your account with one command, check that it is active, and keep your project's Deno version consistent."
    focus:
      - 'Run omg use deno latest to install the newest stable Deno release'
      - 'Confirm the active version with omg which deno and deno --version'
      - "Pin a project's Deno version in a .deno-version file so your team matches"
  intermediate:
    summary: 'Pin exact Deno versions across projects, integrate deno.json tasks with omg run, and switch or uninstall old releases.'
    focus:
      - 'Use .deno-version, .dvmrc, or .tool-versions (in that order) for automatic shell switching'
      - 'Run project tasks with deno task or omg run (select the ecosystem explicitly if tied in CI)'
      - 'Switch away from an active version before running omg use deno VERSION --uninstall'
  expert:
    summary: 'Verify GitHub ZIP integrity, understand bounded release discovery, and respect Linux GNU/macOS target boundaries.'
    focus:
      - 'Rely on GitHub asset SHA-256 or .sha256sum sidecar verification plus staged launcher checks'
      - 'Use exact versions for older releases outside the bounded recent-release discovery window'
      - 'Note musl Linux and native Windows ZIPs are excluded; keep Deno permissions and lockfiles under separate review'
---

## Choose a Deno release

Deno is a JavaScript and TypeScript runtime. OMG v0.2.1 manages its executable; Deno itself remains responsible for project permissions, dependency resolution, lockfiles, and application execution.

The provider downloads official `denoland/deno` GitHub release ZIPs. Its target map covers Linux GNU and macOS on x86_64 and aarch64. It does not select a musl-specific Linux archive or a Windows executable.

OMG's published CLI binaries target Linux x86_64 and Apple Silicon macOS; WSL uses the Linux guest target rather than native Windows.

## Install and inspect

```bash
omg list deno --available
omg use deno latest
omg list deno
omg which deno
```

`latest` selects the newest stable release in the provider's bounded release list. Partial numeric requests also resolve against stable releases; an exact prerelease request is a different, explicit choice. The list is not an unbounded history of every Deno release.

Use an exact version for a project that needs a repeatable runtime selection. `omg which deno` reports the selected version. With the shell hook enabled, check the executable at a fresh prompt:

```bash
deno --version
which -a deno
```

The activation directory exposes the installed version's `bin` directory without command shims. A Deno installed elsewhere can still win if another shell configuration puts it earlier on PATH.

## Pin a project

Within a directory, Deno detection reads `.deno-version`, then `.dvmrc`, then `.tool-versions`. The current directory is checked before parent directories; supported mise layers follow those files within each directory.

For an installed version intended by your project, an example pin is:

```bash
printf '%s\n' '2.9.0' > .deno-version
omg use deno
omg which deno
```

Replace the example with the project's chosen release. The hook selects installed versions; it does not install a missing Deno when you enter the directory. A `deno.json` task definition is not a substitute for a Deno runtime version pin.

## Run the project's own Deno workflow

Use Deno's normal project commands after confirming the runtime:

```bash
deno task
```

OMG's task runner can discover tasks in `deno.json`. If an equal-priority task also exists in another ecosystem, select the intended ecosystem explicitly rather than relying on an interactive prompt in CI. See [project tasks](/docs/tasks/) for argument forwarding and selection modes.

Keep the project's Deno lockfile and permission flags under review alongside runtime pins.

## Update or remove a version

Use `omg list deno --available`, then `omg use deno VERSION` to install the chosen release. `omg use deno latest` asks the provider to resolve the current stable alias; it does not rewrite the project's version file.

Switch to another installed version before running `omg use deno VERSION --uninstall`. The version is required and removal refuses the active managed version. There is no separate `omg update deno` command.

## Verify downloads and diagnose failures

OMG requires either the GitHub asset's SHA-256 digest or the official archive's `.sha256sum` sidecar. The sidecar must identify the intended archive. A missing checksum or mismatch stops installation.

The archive is extracted into staging and the expected Deno launcher is checked before publishing the version. Checksums verify the upstream archive against GitHub release metadata, not third-party modules Deno fetches later.

| Symptom                                    | Check                                                                                                                   |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Release or target ZIP is missing           | Inspect the exact release and GNU Linux/macOS architecture mapping.                                                     |
| Checksum data is absent                    | Use a release with supported integrity metadata; do not bypass verification.                                            |
| Deno remains unchanged after selection     | Check the nearest pin, restart the hook, and compare `which -a deno`.                                                   |
| Old version is absent from the remote list | Discovery uses a bounded recent-release window; an exact release lookup and a partial request are different operations. |

## Continue

Read [runtime storage and hooks](/docs/runtimes/), [security boundaries](/docs/security/), and the [Node.js guide](/runtimes/node/) when choosing between runtimes.

Source: [Deno provider](https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/runtimes/deno.rs), [runtime CLI](https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/cli/runtimes.rs), and [version-file hooks](https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/hooks/mod.rs).
