# OMG Advisory Sources, Local Assessment & `cve.getomg.dev` Architecture

Updated December 1, 2026.

## Overview

OMG’s security backbone spans three Cloudflare Workers backed by PlanetScale PostgreSQL (`omg_advisories`, primary + read replica via Hyperdrive), private R2 (`omg-advisories-raw`), and a Durable Object (`AdvisoryStream`):

1. **`omg-advisories` (`advisories.latham.cloud`):** Public & CLI API serving CVE records, Arch Security Tracker snapshots, CISA KEV, FIRST EPSS, 13 managed runtime assessments, and ultra-low-latency local exact-version package/distro assessment (`POST /v2/packages/assess/local`).
2. **`omg-cve-enrichment`:** 1-minute Cloudflare Cron Worker collecting zero-day, government CSAF/CERT, GitHub Advisory Database, and sharded OSV ecosystem feeds into `omg_advisories`, then pushing committed snapshots directly to `AdvisoryStream`.
3. **`omg-cve` (`cve.getomg.dev`):** Tabbed, server-rendered security intelligence dashboard with WebSocket live updates and zero database reads per viewer.

---

## Authoritative Free Sources Indexed

### Core CVEs, Zero-Days & Government CSAF/CERT

| Source                          | Collector                                          | Cadence                      | License / Attribution     |
| ------------------------------- | -------------------------------------------------- | ---------------------------- | ------------------------- |
| **CVE Program (`cvelistV5`)**   | `omg-advisories` (`*/5`)                           | 5 min                        | CVE Terms / MITRE         |
| **CISA KEV**                    | `omg-advisories` (`*/5`)                           | 5 min                        | Public Domain (US Gov)    |
| **CISA Vulnrichment (SSVC)**    | Extracted from CVE ADP JSON (`ssvc.ts`)            | Real-time (zero extra calls) | Public Domain (CISA)      |
| **FIRST EPSS**                  | `omg-advisories` (cached 6h)                       | 6 hr                         | FIRST Terms               |
| **Google Project Zero**         | `omg-cve-enrichment`                               | 1 min                        | Public Research           |
| **Chrome Releases**             | `omg-cve-enrichment` (ETag)                        | 1 min                        | Public Vendor Bulletin    |
| **Microsoft MSRC CSAF**         | `omg-cve-enrichment` (ranged `changes.csv`)        | 2 min                        | MSRC Public Data          |
| **ENISA EUVD**                  | `omg-cve-enrichment`                               | 10 min                       | EU Open Data              |
| **NCSC-NL CSAF**                | `omg-cve-enrichment` (ranged `changes.csv` + ETag) | 10 min                       | CC0 / NCSC Netherlands    |
| **Red Hat CSAF 2.0 VEX**        | `omg-cve-enrichment` (ranged `changes.csv` + ETag) | 10 min                       | CC BY 4.0 / Red Hat       |
| **CERT/CC Vulnerability Notes** | `omg-cve-enrichment` (Atom + ETag)                 | 15 min                       | Public Advisory (SEI/CMU) |
| **CERT-FR (ANSSI) Alerts**      | `omg-cve-enrichment` (RSS + ETag)                  | 15 min                       | Open Gov Advisory (ANSSI) |

### 22 OSV Package, Distro & Kernel Ecosystems (Sharded Bounded Ingestion)

`osv-packages.ts` shards 22 OSV GCS manifests (`modified_id.csv`, 32 KiB ranged reads, 4 documents/ecosystem/run) across three 5-minute rotation groups so every ecosystem refreshes every 15 minutes well within Workers subrequest limits:

- **Runtime Package Registries:** `npm`, `PyPI`, `crates.io` (RustSec), `Go` (`vuln.go.dev`), `RubyGems`, `Packagist`, `NuGet`, `Maven`, `Hex`, `SwiftURL` (+ GitHub Advisory Database reviewed & malware under CC BY 4.0, and OpenSSF `MAL-*` malware).
- **Linux Distros & Kernel:** `Debian` (DSA/DLA), `Ubuntu` (USN), `Alpine` (SecDB), `Red Hat`, `Rocky Linux`, `AlmaLinux`, `SUSE`, `openSUSE`, `Wolfi`, `Chainguard`, `Linux` (kernel.org CNA), plus `[EMPTY]` withdrawals, **Fedora Bodhi** stable security updates (`fedora-bodhi.ts`, 15-min cadence), and native **Arch Linux Security Tracker** in `omg-advisories`.
- **Historical OSV Backfill:** `omg/services/advisories/scripts/backfill-osv.ts` streams official OSV GCS `all.zip` archives into `public.osv_package_advisory` in 250-row idempotent batches (`bun scripts/backfill-osv.ts --ecosystem <name>`).

---

## Ultra-Low-Latency Local Assessment Engine (`POST /v2/packages/assess/local`)

- **Routing:** Routed to `HYPERDRIVE_REPLICA` (read replica) in `services/advisories/src/index.pg.ts` — zero load on the primary database and **zero live upstream HTTP calls** on the install hot path.
- **Unified Read Path:** Queries both `osv_package_advisory` and `cve_osv_package_advisory` in a single deduplicated SQL statement, attaching `kev_annotation`, `epss_scores`, and `euvd_exploited`.
- **Native Version Comparators (`services/advisories/src/version-compare.ts`):**
  - **SemVer:** `npm`, `crates.io`, `Go` (`v`-prefix normalized), `Packagist`, `SwiftURL`, `Hex`
  - **PEP 440:** `PyPI`
  - **`dpkg` (`deb-version(7)`):** `Debian`, `Ubuntu` (epochs, tilde `~`, backport revisions)
  - **`rpmvercmp`:** `Red Hat`, `Fedora`, `Rocky Linux`, `AlmaLinux`, `SUSE`, `openSUSE` (epochs, tilde `~`, caret `^`, dist tags)
  - **`apk`:** `Alpine`, `Wolfi`, `Chainguard` (letter suffixes, `_alpha`/`_rc`/`_p`, `-rN` pkgrel)

---

## `cve.getomg.dev` Tabbed Information Architecture

To keep the primary security view calm and actionable instead of burying users in operational diagnostics, `cve.getomg.dev` is organized into four dedicated tabs:

1. **`/` (`Threats`):** Compact CVE lookup, 4 KPI cards, Zero-Days & Active Exploitation, Latest Package Malware alerts, and Recent CVE records.
2. **`/packages` (`Packages & Distros`):** Ecosystem-filterable Package Malware and Package & Distro Vulnerabilities across all supported runtimes and Linux distros.
3. **`/archive` (`Archive`):** Paginated 30-day CVE revision archive and exact ID lookup.
4. **`/sources` (`Sources & Health`):** Live Feed Health grid, CVE Intake Velocity chart, full Source Attribution & License matrix, 13 Managed Runtimes, and CLI install-check documentation.
