---
title: 'Manage Ruby versions with OMG'
description: 'Install ruby-builder releases, select project Ruby versions, inspect gem paths, and understand host and checksum limits.'
navLabel: 'Ruby'
section: Runtimes
order: 100
release: v0.2.1
source:
  repo: omg-cli/omg
  path: docs/runtimes.md
  reviewedCommit: b30fea266fb21df51f671892000a1b19e37039f3
  reviewedAt: '2026-12-26'
implementation:
  - src/runtimes/ruby.rs
  - src/runtimes/common.rs
  - src/cli/runtimes.rs
  - src/hooks/mod.rs
tracks:
  beginner:
    summary: 'Install a prebuilt Ruby version without waiting for a source compile, check ruby and gem work, and pin .ruby-version.'
    focus:
      - 'Pick a numeric release from omg list ruby --available and install it with omg use ruby 3.2'
      - 'Verify both ruby --version and gem --version at a fresh prompt'
      - 'Pin the exact Ruby version in .ruby-version and keep Bundler/Gemfile workflows as usual'
  intermediate:
    summary: 'Switch Ruby versions per project via .ruby-version or .tool-versions, resolve PATH conflicts, and remove old versions.'
    focus:
      - 'Use .ruby-version (precedes .tool-versions and mise layers); entering a folder never downloads Ruby'
      - 'Compare omg which ruby with which -a ruby and which -a gem when another Ruby manager is installed'
      - 'Switch to another installed Ruby before running omg use ruby VERSION --uninstall'
  expert:
    summary: 'Verify ruby-builder SHA-256 digests, Ubuntu 22.04 glibc assumptions on Linux, and native gem extension boundaries.'
    focus:
      - 'Rely on mandatory GitHub asset SHA-256 verification and staged layout validation before activation'
      - 'Account for Linux prebuilts targeting Ubuntu 22.04 (glibc) and the absence of a latest alias or JRuby support'
      - 'Provision system compilers and headers separately when project gems compile native C extensions'
---

## Choose a Ruby build

OMG v0.2.1 installs prebuilt MRI Ruby archives from `ruby/ruby-builder` GitHub releases. It does not compile Ruby or install JRuby through this manager.

OMG selects `ubuntu-22.04` archives on Linux and `darwin` archives on macOS, with `x64` or `arm64` architecture tokens. A Linux target therefore means an Ubuntu-built, glibc-dependent payload, not verified compatibility with every Linux distribution. The requested release must contain the exact matching asset and its digest.

OMG's published CLI binaries target Linux x86_64 and Apple Silicon macOS; use a supported Linux guest for WSL, as native Windows is unsupported.

## Install and inspect

Choose a numeric version listed by the provider. Partial requests such as `3.2` resolve against the available Ruby release list; this manager has no `latest` alias.

```bash
omg list ruby --available
omg use ruby 3.2
omg list ruby
omg which ruby
```

`omg use` installs when necessary and updates the managed `current` link. `omg which ruby` reports the selected version, not the executable path. With the OMG hook enabled, inspect the actual commands at a fresh prompt:

```bash
ruby --version
gem --version
which -a ruby
which -a gem
```

Bundler, project gems, and any compiler or system libraries needed for native gem extensions remain separate from OMG's Ruby installation.

## Pin a project

Within one directory, `.ruby-version` takes priority over `.tool-versions`. The hook searches the current directory before its parents; supported mise tool layers follow the dedicated and universal pin files in each directory.

Write the exact resolved version when the project needs a stable pin. For example, after confirming that `3.2.0` is the intended installed release:

```bash
printf '%s\n' '3.2.0' > .ruby-version
omg use ruby
omg which ruby
```

This example is pin syntax, not a claim that an old Ruby release is appropriate for your project. Preserve an existing project pin rather than replacing it with the example. The hook selects installed versions; entering a directory does not download Ruby.

## Install a newer version or remove an old one

Inspect `omg list ruby --available`, then use `omg use ruby VERSION` with the chosen numeric version. There is no separate `omg update ruby` command. Run the project's tests and install its dependencies with the project's existing Ruby tools.

To remove a version, first switch to another installed version. Then run `omg use ruby VERSION --uninstall`, replacing `VERSION` with the exact directory version shown by `omg list ruby`. Removal refuses the active managed version; omitting the version does not infer one from the pin.

## Verification and storage

The selected GitHub asset must publish a SHA-256 digest. OMG validates that digest, verifies the downloaded archive, extracts into staging, and checks the runtime layout before activation. Missing integrity metadata is an error rather than permission to install unchecked bytes.

Checksums verify the upstream Ruby archive against GitHub release metadata, not gems installed afterward.

Versions live under the OMG data directory in `versions/ruby`. Linux defaults to `~/.local/share/omg`; macOS defaults to `~/Library/Application Support/omg`. Inspect the active root with:

```bash
omg config get data_dir
```

## When Ruby or gem resolves unexpectedly

| Symptom                                      | Check                                                                                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Release asset not found                      | Compare the exact Ruby version and host architecture with the provider list; an archive can be absent even when a release tag exists. |
| Missing shared library                       | The Linux archive targets Ubuntu 22.04; inspect the host's compatibility rather than disabling checks.                                |
| Ruby or gem comes from another manager       | Compare `omg which ruby` with `which -a ruby` and `which -a gem`; inspect the shell hook and project pin.                             |
| Gem command cannot find project dependencies | Use the project's Gemfile, lockfile, and Bundler workflow; OMG does not install those libraries.                                      |

## Continue

Read [runtime management](/docs/runtimes/), [configuration](/docs/configuration/), and [project tasks](/docs/tasks/).

Source: [Ruby provider](https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/runtimes/ruby.rs), [runtime command dispatch](https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/cli/runtimes.rs), and [project pin detection](https://github.com/omg-cli/omg/blob/f0d8cb5d8a95dbbc6cae50460178702ac0263ebb/src/hooks/mod.rs).
