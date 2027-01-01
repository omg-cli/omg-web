---
title: 'Manage .NET SDK versions with OMG'
description: 'Install Microsoft .NET SDKs, use global.json pins, understand SHA-512 verification, and diagnose host and SDK-selection limits.'
navLabel: '.NET SDK'
section: Runtimes
order: 105
release: v0.2.0
source:
  repo: omg-cli/omg
  path: docs/runtimes.md
  reviewedCommit: 395d1846350897945be7a5dda444f8ba3fbcad27
  reviewedAt: '2026-12-01'
implementation:
  - src/runtimes/dotnet.rs
  - src/runtimes/common.rs
  - src/cli/runtimes.rs
  - src/hooks/mod.rs
tracks:
  beginner:
    summary: 'Install the Microsoft .NET SDK for C# or F# projects, check it with dotnet --version, and pin the SDK in global.json.'
    focus:
      - 'Install a supported .NET SDK with omg use dotnet latest (or a partial version like 9.0)'
      - 'Verify your setup with omg which dotnet and dotnet --version at a fresh prompt'
      - 'Commit a global.json file with sdk.version so everyone uses the same SDK'
  intermediate:
    summary: 'Manage multiple .NET SDK feature bands with global.json, run dotnet restore/build, and remove unused SDKs safely.'
    focus:
      - 'Check both omg which dotnet and dotnet --list-sdks since the dotnet host does its own resolution'
      - 'Pin exact feature bands in global.json (precedes .tool-versions) and keep NuGet lockfiles separate'
      - 'Switch to another SDK before running omg use dotnet VERSION --uninstall'
  expert:
    summary: 'Audit Microsoft metadata SHA-512 verification, EOL channel exclusion, and native host library prerequisites.'
    focus:
      - 'Verify that .NET downloads enforce SHA-512 hashes from Microsoft release metadata (excluding EOL channels)'
      - 'Account for flat archive staging, root dotnet launcher validation, and OS native-library requirements'
      - 'Remember OMG reads global.json sdk.version directly without reimplementing .NET roll-forward policies'
---

## Select an SDK, not just a language runtime

OMG v0.2.0 manages the Microsoft .NET SDK. The `dotnet` host provides SDK commands used by languages such as C# and F#; this manager does not install a separate programming language called .NET.

The provider reads Microsoft's official release-metadata index and channel documents. It excludes channels marked end-of-life from discovery and installation metadata selection. Supported phases include active, maintenance, preview, release-candidate, and go-live phases; `latest` selects a non-prerelease SDK.

## Check the host target

The provider maps `linux-x64`, `linux-arm64`, `osx-x64`, and `osx-arm64` artifacts. It does not select Windows or musl-specific payloads. The host must also meet the selected SDK's native-library requirements.

OMG's published CLI targets are Linux x86_64 and Apple Silicon macOS. Additional provider mappings are not additional OMG binary releases. On Windows, use OMG inside a supported WSL Linux guest rather than in a native Windows process.

## Install and inspect

```bash
omg list dotnet --available
omg use dotnet latest
omg list dotnet
omg which dotnet
```

Partial requests such as `9.0` resolve against supported-channel metadata. Use an exact listed SDK version when your project needs a specific feature band. An unavailable or end-of-life channel is not made available by writing its version into a pin file.

At a fresh prompt with the OMG hook enabled:

```bash
dotnet --version
dotnet --list-sdks
which -a dotnet
```

`omg which dotnet` reports OMG's selected version. The `dotnet` host can perform its own project-level SDK selection, so compare the actual `dotnet --version` inside the project as well.

## Pin the SDK with global.json

OMG reads `global.json`'s `sdk.version` before `.tool-versions` within the same directory. It searches the current directory before parents; supported mise layers follow those files in each directory.

A `global.json` pin has this shape; replace the example with an exact installed SDK version your project accepts:

```json
{
  "sdk": {
    "version": "9.0.100"
  }
}
```

```bash
omg use dotnet
omg which dotnet
dotnet --version
```

OMG reads the version field; this is not a full reimplementation of .NET's SDK resolution and roll-forward rules. The prompt hook selects an installed version and does not download a missing SDK. Keep the project's NuGet configuration, dependency lockfiles, and restore policy separate.

## Use the SDK in a project

Once the selected SDK is verified, use the project's normal commands:

```bash
dotnet restore
dotnet build
```

These commands fetch NuGet dependencies and run project build logic. `omg run` does not discover tasks from `.csproj` files alone; add a supported task declaration if you want to invoke `dotnet` through `omg run`.

## Change or remove an SDK

Install another listed version with `omg use dotnet VERSION`. Using `latest` does not rewrite `global.json`; update a project pin manually after checking its build and tests.

To remove an old SDK, first select another installed version, then run `omg use dotnet VERSION --uninstall` with the exact installed SDK directory version. The active managed version cannot be removed. There is no separate `omg update dotnet` command.

## Verify downloads and troubleshoot

.NET archives use SHA-512 hashes from Microsoft's metadata. OMG requires a valid hash, verifies the download, extracts the SDK's flat archive layout in staging, and checks the root `dotnet` launcher before publication. Unlike most archive managers here, this is SHA-512 rather than SHA-256.

| Symptom                                         | Check                                                                                                                  |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| SDK cannot be found                             | Compare the exact version and channel support phase with the available list.                                           |
| Unsupported host or missing native library      | Check the selected Linux/macOS runtime identifier and SDK prerequisites; a target entry does not install OS libraries. |
| `dotnet --version` differs from OMG's selection | Inspect the nearest global.json, .NET's own resolver behavior, and competing PATH entries.                             |
| Another host appears first                      | Compare `which -a dotnet` with the project pin and hook setup.                                                         |
| Hash verification fails                         | Keep the error and stop; do not replace the expected digest with the downloaded file's hash.                           |

## Continue

Read [runtime management](/docs/runtimes/), [configuration](/docs/configuration/), and [project tasks](/docs/tasks/).

Source: [.NET provider](https://github.com/omg-cli/omg/blob/395d1846350897945be7a5dda444f8ba3fbcad27/src/runtimes/dotnet.rs), [runtime CLI](https://github.com/omg-cli/omg/blob/395d1846350897945be7a5dda444f8ba3fbcad27/src/cli/runtimes.rs), and [global.json detection](https://github.com/omg-cli/omg/blob/395d1846350897945be7a5dda444f8ba3fbcad27/src/hooks/mod.rs).
