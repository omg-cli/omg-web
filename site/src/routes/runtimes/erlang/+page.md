---
title: 'Manage Erlang/OTP versions with OMG'
description: 'Install checksum-verified Erlang/OTP prebuilts, understand Linux compatibility and install scripts, and pin project versions.'
navLabel: 'Erlang/OTP'
section: Runtimes
order: 106
release: v0.2.0
source:
  repo: omg-cli/omg
  path: docs/runtimes.md
  reviewedCommit: 395d1846350897945be7a5dda444f8ba3fbcad27
  reviewedAt: '2026-12-01'
implementation:
  - src/runtimes/erlang.rs
  - src/runtimes/common.rs
  - src/cli/runtimes.rs
  - src/hooks/mod.rs
tracks:
  beginner:
    summary: 'Install prebuilt Erlang/OTP without compiling from source, check erl is ready, and pin your project version in .tool-versions.'
    focus:
      - 'Install a ready-to-run OTP build with omg list erlang --available and omg use erlang latest'
      - 'Verify installation with omg which erlang and which -a erl'
      - "Pin your project's Erlang version in .tool-versions (OMG has no separate .erlang-version file)"
  intermediate:
    summary: 'Manage multiple OTP releases across BEAM projects, compare OTP release IDs, and uninstall older builds cleanly.'
    focus:
      - 'Add an exact erlang line to .tool-versions while preserving other entries like Elixir or Node'
      - 'Use omg which erlang alongside erl -noshell to compare full managed versions with otp_release'
      - 'Switch to another installed OTP release before running omg use erlang VERSION --uninstall'
  expert:
    summary: 'Audit Hex bob / erlef publisher checksums, Linux Install -minimal execution, and Ubuntu glibc compatibility fallbacks.'
    focus:
      - 'Rely on mandatory archive SHA-256 verification (source-commit hashes are rejected) and post-install erl smoke checks'
      - "Note Linux runs OTP's bundled Install -minimal in the final version directory to record absolute paths"
      - 'Use OMG_ERLANG_UBUNTU_RELEASE only to select a real compatible Ubuntu build series when investigating glibc failures'
---

## Choose an Erlang/OTP prebuilt

OMG v0.2.0 installs prebuilt Erlang/OTP rather than compiling OTP from source. Linux downloads use Hex's `bob` build indexes at `builds.hex.pm`; macOS uses the `erlef/otp_builds` publisher index and release archives.

The provider maps Linux and macOS on x86_64 and aarch64. Linux payloads are Ubuntu builds. Ubuntu 20.04, 22.04, and 24.04 have explicit mappings; Debian versions map to corresponding Ubuntu build generations. Other Linux identities fall back to the Ubuntu 24.04 build and rely on a runtime smoke check to reject incompatibility.

A fallback is not verified support for every Linux distribution. The provider does not switch to a source build when a prebuilt cannot run. OMG's own published binaries target Linux x86_64 and Apple Silicon macOS; provider ARM64/Intel mappings do not add release targets. WSL uses the guest's Linux identity.

## Install and inspect

```bash
omg list erlang --available
omg use erlang latest
omg list erlang
omg which erlang
```

The available list comes from the host-specific publisher index. Linux rows without an archive SHA-256 are not installable: a source-commit hash is not an archive checksum. `latest` and partial numeric requests resolve against that index.

With the shell hook enabled, check the selected runtime at a fresh prompt:

```bash
which -a erl
which -a erlc
```

To print OTP's own release identifier without entering an interactive shell:

```bash
erl -noshell -eval 'io:format("~s~n", [erlang:system_info(otp_release)]), halt().'
```

The OTP release identifier can be less specific than the complete managed archive version. Compare it with `omg which erlang` rather than assuming both strings must have identical patch detail.

## Pin a project

Erlang uses `.tool-versions` in the shell hook; there is no dedicated `.erlang-version` file. Add an exact chosen version to the project's existing file, for example:

```text
erlang 26.2
```

Preserve other tool entries. The nearest directory with a pin wins, and supported mise tool layers are considered after the ordinary version files within each directory.

```bash
omg use erlang
omg which erlang
```

The hook selects installed versions and does not run a network installation on directory entry. An OTP pin does not install project dependencies, rebar3, Elixir, or other BEAM tooling.

## Understand installation and verification

Both provider paths require a published archive SHA-256. OMG verifies the archive before extraction. On Linux, OTP's bundled `Install -minimal` script must run in the final version directory because it records absolute paths.

The installer marks the version as pending while setup runs, then performs an `erl` smoke check before activating it. A failed install script or smoke check causes cleanup of the broken version. This is executable provider setup, not a pure archive-copy operation.

Checksums verify the archive against the publisher index, not project dependencies or host glibc compatibility.

Versions live under `versions/erlang` in OMG's data root. Inspect it with:

```bash
omg config get data_dir
```

## Change or remove a version

Choose a listed exact version with `omg use erlang VERSION`. Using `latest` does not rewrite the project's `.tool-versions` entry. Test the application with its expected OTP version before changing that pin.

After switching to another installed version, run `omg use erlang VERSION --uninstall` to remove the old one. Supply the explicit installed version; the active managed version cannot be removed. There is no separate `omg update erlang` command.

## Troubleshoot the selected build

| Symptom                                    | Check                                                                                                                                                          |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Version missing from the list              | Inspect the host-specific publisher index; not every OTP release has every build.                                                                              |
| Missing archive digest                     | OMG refuses checksum-less rows; a source commit hash is not an archive checksum.                                                                               |
| glibc or shared-library failure            | The selected Linux prebuilt is an Ubuntu build; inspect host compatibility and the smoke-check error.                                                          |
| Linux build generation needs investigation | The provider supports `OMG_ERLANG_UBUNTU_RELEASE` for an explicit Ubuntu build-series selection; only choose a real publisher series compatible with the host. |
| Different Erlang is executed               | Compare `omg which erlang`, `.tool-versions`, and `which -a erl` at a fresh prompt.                                                                            |

## Continue

See [runtime management](/docs/runtimes/), [configuration](/docs/configuration/), and [security boundaries](/docs/security/).

Source: [OTP providers and setup](https://github.com/omg-cli/omg/blob/395d1846350897945be7a5dda444f8ba3fbcad27/src/runtimes/erlang.rs), [runtime dispatch](https://github.com/omg-cli/omg/blob/395d1846350897945be7a5dda444f8ba3fbcad27/src/cli/runtimes.rs), and [project hooks](https://github.com/omg-cli/omg/blob/395d1846350897945be7a5dda444f8ba3fbcad27/src/hooks/mod.rs).
