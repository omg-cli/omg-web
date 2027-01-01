---
title: 'Manage Zig toolchains with OMG'
description: 'Install Zig from the official release index, verify SHA-256 downloads, pin projects, and distinguish release binaries from provider targets.'
navLabel: 'Zig'
section: Runtimes
order: 104
release: v0.2.1
source:
  repo: omg-cli/omg
  path: docs/runtimes.md
  reviewedCommit: b30fea266fb21df51f671892000a1b19e37039f3
  reviewedAt: '2026-12-26'
implementation:
  - src/runtimes/zig.rs
  - src/runtimes/common.rs
  - src/cli/runtimes.rs
  - src/hooks/mod.rs
tracks:
  beginner:
    summary: 'Install an official Zig compiler release, verify zig version in your terminal, and pin .zig-version for your project.'
    focus:
      - 'Run omg use zig latest to install the newest official Zig release'
      - 'Check zig version and which -a zig at a fresh prompt after enabling the shell hook'
      - 'Pin an exact version in .zig-version and run zig build as usual'
  intermediate:
    summary: 'Pin exact Zig compiler versions per project, wire Zig builds into task files if needed, and remove unused toolchains.'
    focus:
      - 'Commit an exact release in .zig-version (precedes .tool-versions) so partial pins do not drift'
      - 'Invoke zig build directly or declare a Makefile/mise task since omg run does not parse build.zig'
      - 'Switch to another installed version before running omg use zig VERSION --uninstall'
  expert:
    summary: 'Verify ziglang.org release-index SHA-256 digests, staged normalization, and target/master exclusion boundaries.'
    focus:
      - 'Rely on ziglang.org/download/index.json SHA-256 verification and staged bin/zig layout validation'
      - 'Note master development snapshots are excluded from discovery and management by design'
      - 'Keep build.zig.zon dependency hashes and cross-target availability checks separate from toolchain installation'
---

## Choose a Zig toolchain

OMG v0.2.1 downloads Zig toolchains from the official `ziglang.org/download/index.json` release index. The index supplies each target's archive URL and SHA-256 digest.

The provider maps Linux and macOS on x86_64 and aarch64. Each requested version must still contain the matching target entry. OMG's published CLI binaries support Linux x86_64 and Apple Silicon macOS; the provider map does not create additional OMG release targets. Native Windows is unsupported, while WSL uses a supported Linux guest.

## Install and inspect

```bash
omg list zig --available
omg use zig latest
omg list zig
omg which zig
```

The release list excludes the index's `master` entry. `latest` chooses the newest listed release, and partial numeric requests resolve against the release index; `master` development snapshots are not managed by this command.

With the shell hook enabled, verify the actual compiler at a fresh prompt:

```bash
zig version
which -a zig
```

`omg which zig` reports the selected version rather than a binary path. OMG normalizes the vendor archive into a version directory exposing `bin/zig`; the compiler's accompanying libraries remain inside that toolchain.

## Pin the project compiler

Within a directory, `.zig-version` precedes `.tool-versions`. The hook searches the current directory before parents and then considers supported mise layers within each directory.

For a project using a pinned release:

```bash
printf '%s\n' '0.13.0' > .zig-version
omg use zig
omg which zig
```

Preserve a repository's existing compiler requirement. A partial pin can select different matching versions as installed inventory changes; use an exact release when that would be undesirable. The hook only selects installed toolchains and does not fetch one on directory entry.

The runtime pin selects a compiler. It does not replace `build.zig`, `build.zig.zon`, dependency hashes, or the project's build instructions.

## Run a build

After confirming the intended Zig version, use the project's normal build command:

```bash
zig build
```

`omg run` discovers tasks from supported project manifests, not from `build.zig`; invoke Zig from a Makefile or supported task declaration if you want to run it via `omg run`.

## Install a newer release or remove one

List remote versions and run `omg use zig VERSION` for the chosen release. `omg use zig latest` resolves the newest listed release from the index; it does not update a committed pin.

There is no separate `omg update zig` command. Test the project's build with the selected compiler before changing its version file.

Switch away from an old version before running `omg use zig VERSION --uninstall`. Use an explicit installed version. The command refuses to remove the active managed version; an omitted version is not inferred for uninstall.

## Verification and storage

OMG validates the release-index artifact fields, checks the SHA-256 digest, and extracts the `.tar.xz` archive in staging. The normalized launcher and toolchain layout are checked before the version is activated.

Checksums verify the upstream Zig archive against the official release index, not project build scripts or third-party dependencies.

Toolchains live under `versions/zig` in the OMG data directory. The default data root is `~/.local/share/omg` on Linux and `~/Library/Application Support/omg` on macOS.

```bash
omg config get data_dir
```

## Diagnose failures

| Symptom                                   | Check                                                                                                                  |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Version or target missing                 | Check the release-index version and host target rather than trying a different architecture's archive.                 |
| Checksum or extraction fails              | Preserve the exact error; do not disable integrity or archive checks.                                                  |
| Compiler version differs from the project | Compare the nearest pin, `omg which zig`, and `which -a zig` at a fresh prompt.                                        |
| Build breaks after switching              | Check the project's accepted Zig release and dependency manifest; toolchain installation does not migrate source code. |

## Continue

Read [runtime management](/docs/runtimes/), [configuration](/docs/configuration/), and [project tasks](/docs/tasks/).

Source: [Zig provider](https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/runtimes/zig.rs), [runtime CLI](https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/cli/runtimes.rs), and [pin detection](https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/hooks/mod.rs).
