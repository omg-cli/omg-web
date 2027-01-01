---
title: 'Manage Swift toolchains on Ubuntu with OMG'
description: 'Install signed Swift.org Ubuntu toolchains, pin project versions, and understand distribution, architecture, and PGP verification limits.'
navLabel: 'Swift'
section: Runtimes
order: 108
release: v0.2.1
source:
  repo: omg-cli/omg
  path: docs/runtimes.md
  reviewedCommit: b30fea266fb21df51f671892000a1b19e37039f3
  reviewedAt: '2026-12-26'
implementation:
  - src/runtimes/swift.rs
  - src/runtimes/common.rs
  - src/cli/runtimes.rs
  - src/hooks/mod.rs
  - src/core/security/pgp.rs
tracks:
  beginner:
    summary: 'Install an official Swift.org toolchain on Ubuntu 22.04 or 24.04, verify swift --version, and pin .swift-version.'
    focus:
      - 'Confirm you are on Ubuntu 22.04 or 24.04 (macOS and other Linux distros are not supported by this provider)'
      - 'Install a stable toolchain with omg use swift latest and check swift --version and swiftc --version'
      - "Pin your project's toolchain in .swift-version and run swift build and swift test normally"
  intermediate:
    summary: 'Pin Swift toolchains across Ubuntu projects, check disk space for large toolchains, and switch or uninstall releases.'
    focus:
      - 'Use .swift-version (precedes .tool-versions and mise layers) for automatic usr/bin hook activation'
      - 'Check available space under omg config get data_dir before downloading multiple Swift toolchains'
      - 'Switch away from the active toolchain before running omg use swift VERSION --uninstall'
  expert:
    summary: 'Audit Sequoia-OpenPGP detached .sig verification, pinned release fingerprints, and host library requirements.'
    focus:
      - 'Rely on mandatory Sequoia-OpenPGP .sig verification against pinned Swift release keys (requires the pgp feature)'
      - 'Note OMG preserves vendor usr/bin layout and runs a swift version smoke check before activation'
      - 'Inspect /etc/os-release and Swift.org host-library prerequisites separately from archive signature authenticity'
---

## Check the Ubuntu requirement first

OMG v0.2.1's Swift provider installs official Swift.org Linux toolchains only on hosts identifying as Ubuntu 22.04 or 24.04. It maps x86_64 and aarch64 archive variants. Other Ubuntu series, Debian, Arch, Fedora, and macOS are rejected by this manager.

The presence of an OMG macOS binary does not imply a native Swift download path on macOS. This page does not configure Xcode or Apple's system toolchain. WSL can use a supported Ubuntu guest; native Windows is unsupported.

OMG's published Linux CLI binary targets x86_64, and the selected Swift release must publish an archive for your Ubuntu version and architecture.

## Install and inspect a release

The provider discovers stable `swift-NUMERIC-RELEASE` versions through `swiftlang/swift` GitHub releases. Preview tags, development snapshots, and prerelease entries are excluded.

```bash
omg list swift --available
omg use swift latest
omg list swift
omg which swift
```

`latest` and partial numeric requests resolve against the bounded stable-release list. An exact version still needs a known release and matching Swift.org archive; being numerically plausible is not enough.

With the shell hook enabled, inspect the actual toolchain at a fresh prompt:

```bash
swift --version
swiftc --version
which -a swift
which -a swiftc
```

OMG keeps the vendor `usr` layout intact. The Swift hook path is the selected toolchain's `usr/bin`, rather than the ordinary `bin` directory used by many other managers.

## Pin a project toolchain

Within one directory, `.swift-version` precedes `.tool-versions`. The hook checks the current directory before parents, then supported mise layers after ordinary version files in each directory.

For a project intentionally using the example release:

```bash
printf '%s\n' '5.10' > .swift-version
omg use swift
omg which swift
```

Choose the release required by your project; the example is not a current support recommendation. The hook only selects installed versions and does not download or verify a new toolchain when you enter a directory.

The compiler pin does not replace Swift package manifests, dependency resolution, or the application's own test and build process.

## Run the project's build

After verifying the selected compiler, use the project's normal Swift commands:

```bash
swift build
swift test
```

These commands fetch packages and run project build logic. `omg run` discovers tasks from supported project manifests, not from `Package.swift` alone; add a supported task declaration if you want to run Swift commands via `omg run`.

## Verify the signed toolchain

This provider verifies a detached `.sig` for the Swift.org archive with Sequoia-OpenPGP. It refreshes the official Swift release-key cache and accepts only the signing fingerprints pinned in OMG. A cached keyring is a fallback when refresh fails, not permission to skip signature verification.

A source build of OMG must enable the `pgp` feature for Swift installation. Without a verifier, installation refuses the archive. Do not work around a signature error by copying unchecked files into the versions tree.

The extracted toolchain must expose `usr/bin/swift`, and a Swift version smoke check must succeed before normal activation. Host library requirements can still prevent the vendor binary from running; archive authenticity and host compatibility are separate questions.

Toolchains live under `versions/swift` in the OMG data root. Inspect that root and available disk space before downloading a large toolchain:

```bash
omg config get data_dir
```

## Change or remove a release

Install another known release with `omg use swift VERSION`. Resolving `latest` does not rewrite `.swift-version`. Check the project's build and tests before updating the pin; there is no separate `omg update swift` command.

Switch to another installed version before running `omg use swift VERSION --uninstall`. Supply the explicit installed version. The active managed version cannot be removed.

## Troubleshoot safely

| Symptom                      | Check                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------- |
| Unsupported distribution     | Confirm `/etc/os-release` identifies Ubuntu 22.04 or 24.04; do not rename the host to bypass detection. |
| Known release has no archive | Check the exact release, Ubuntu series, and architecture combination.                                   |
| PGP feature is unavailable   | Use an appropriate verified release or build with the documented `pgp` feature.                         |
| Signature verification fails | Preserve the failure and inspect release/key provenance; do not disable the check.                      |
| Compiler cannot run          | Inspect the smoke-check error and Swift.org host-library requirements for that archive.                 |
| Another Swift wins on PATH   | Compare the project pin, `omg which swift`, and `which -a swift` at a fresh prompt.                     |

## Continue

See [installation and backend features](/docs/installation/), [runtime management](/docs/runtimes/), and [security boundaries](/docs/security/).

Source: [Swift provider and signature verification](https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/runtimes/swift.rs), [runtime CLI](https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/cli/runtimes.rs), and [Swift hook paths](https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/hooks/mod.rs).
