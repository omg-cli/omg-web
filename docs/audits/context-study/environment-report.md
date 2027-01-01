# Environment evidence, December 4, 2026

All 308 original environment-evidence IDs have one result. **69 were verified, 14 conflicted with observations and 113 were partly verified.** The remaining 112 are itemized below. These numbers count source spans. Several refer to the same operational condition. A verified procedure means its named check ran on the specified sample or revision.

The [claim ledger](environment-claims.tsv) contains each original claim, baseline location, outcome, probe keys, owner, exact remaining evidence and applicable human decision. The [probe results](environment-probes.json) preserve bounded evidence keyed by those same names. The 120 rows with an inherited judgment component include decisions that arise only during a future incident or promotion.

| Outcome | Spans | Interpretation |
|---|---:|---|
| Verified | 69 | The stated check or behavior was observed in its recorded scope. |
| Contradicted | 14 | At least one material assertion conflicts with current evidence. Some concern a superseded rollout plan. |
| Partial | 113 | A named part was observed. The ledger identifies the missing part. |
| Conditional or future | 42 | Resolution depends on a particular promotion, rollback, incident or time horizon. |
| Access needed | 29 | A necessary primary source or controlled identity was unavailable. |
| External owner | 16 | The CLI, platform or advisory-service owner holds the decisive evidence. |
| Historical release receipt | 12 | The November staging receipt was recovered and its version IDs cross-checked. |
| Historical report only | 7 | October drill results are described in the repo. Live inventory confirms cleanup by name. The underlying restore receipt was unavailable. |
| Human decision | 4 | A decision is the primary remaining requirement. |
| Requires a write | 2 | An invalid-login attempt or synthetic analytics submission would change remote state. Other partial/future rows can also require writes. |

## Production and staging

- The production sitemap listed 52 URLs. Forty-nine served 200 with the matching self-canonical. Two separate GETs each returned 404 for [/privacy/](https://getomg.dev/privacy/), [/terms/](https://getomg.dev/terms/) and [/updates/](https://getomg.dev/updates/).
- Production site version `92537baa-35db-4261-9d7c-6c01d333fdc2` returned an empty tag across a 15-minute observation window. The production API returned `0ed6d80813c980f34cb03ca800f9579d92972075`. Both staging Workers returned `c4c1e78315e77872c21749cb3a5121522a8a71c4`, matching the saved release receipt and its [green CI run](https://github.com/omg-cli/omg-web/actions/runs/46450229018).
- Production scheduled health returned 200 and staging returned 503. Production SQL found four aggregate completions in 20 minutes and zero matching daily completions in 26 hours. The enabled native monitor checks production over HTTPS every 60 seconds. The older missing-aggregation custom policy is disabled. A zero count in sampled logs cannot establish that the daily task failed.
- A read-only existence query found a docs-scoped production D1 site event older than **91 days**. It found none in staging. The documented site cutoff is 90 days. Both legacy docs-event tables were empty, and both combined views had source rows. Primary PostgreSQL retention remains unverified.
- Both D1s contained all 19 migration names and all 210 expected objects. Five DDL texts differed under whitespace-only normalization. All objects matched the normalized token comparison and the five tables matched on ordered column metadata. Production PostgreSQL's schema export shows nullable UTM dimensions and the post-cutover unique constraint. The read-only role was denied a live SQL connection.
- The Snyk dependency scan included dev dependencies and exited 1 with project policy applied. It returned 20 finding instances under the site and six under the API. The JSON records project-level advisory IDs and unfiltered scan results. The available Snyk Code report belongs to an earlier revision.
- The eight recorded WAF IDs remain enabled and blocking on the apex hosts. The first rule on each host contains three additional path literals. For the tested legacy docs URL, the first hop is 301 to `getomg.xyz`, followed by 302 to `getomg.dev`. The limited allowlist still leaves the legacy installer and dashboard at 200. The old one-hop migration instructions do not describe this routing.
- The corrected environments guide was present in normal HTML, negotiated Markdown, the section export, manifest and search as applicable. Staging returned the noindex HTTP header, though its prerendered guide has an indexable HTML robots tag. The 320-pixel mobile browser journey reached the Node guide with the correct heading and canonical on both stages. Both homepage image tags led to the same 1200 × 630 PNG. The installer and public verification key matched the tested Git blobs.

## Outstanding evidence and decisions

| Responsible party | Evidence or decision still required |
|---|---|
| Website release owner | Identify the source commit of the untagged production site. Decide whether to restore the three missing pages or remove or replace the sitemap entries. Decide the intended legacy redirect destination, hop count and retirement date. |
| API scheduler and data owners | Explain staging's 503 and the production D1 retention finding, including whether D1 still falls under the policy following the PostgreSQL migration. Require a matching native daily completion and healthy SQL signal before deciding whether to enable the daily alert. |
| PostgreSQL owner | Provide read-only catalog/data evidence for publication membership, backing index validity, replica identity, NULL existence, current rollups and retention. Supply historical migration/session evidence to establish execution order. No privilege grant was attempted. |
| Cloudflare release and identity owners | Supply stage-specific Alchemy plan receipts, effective deployment-token scopes and secret provenance/continuity attestations. Both plan commands stopped before planning at missing environment/keyring input. Worker settings confirmed matching nonempty GitHub client IDs and no staging GitHub secret without reading any secret value. |
| Authentication, billing and operations owners | Supply controlled user/admin acceptance, existing provider callback and test-mode billing, invitation and license receipts. Staging billing was disabled. Native dispatch history is available; a particular alert's arrival at its destination requires receiver-side evidence. |
| Dependency and editorial owners | Triage the Snyk findings and supply a code-scan result for this revision. Pinned CLI source passed verification; current CLI main triggered re-review. Decide which changed upstream topics warrant content edits. |
| Search and analytics owners | Supply Search Console/Bing property and 28-day performance exports, a provisioned IndexNow key/receipt, and current field measurements. Cloudflare RUM returned no matching samples in the latest complete 28 days; the preceding 28 days had a row. No search submission occurred. |
| OMG CLI, native platform and advisory owners | Provide native execution artifacts and the complete supported publisher roster, intake clocks, coverage, writer/reader grants, private migrations and deployment-order receipts. Public publisher reads and six public advisory stories cannot settle those private claims. |
| Recovery operator | Provide the raw October drill receipt or a separately authorized current-schema drill with restore and cleanup evidence. The prior drill covered 17 migrations; the current chain has 19. |

### Exact claim IDs by primary unresolved requirement

- **Contradicted** — 351, 508, 531, 551, 553, 628, 659, 821, 822, 840, 844, 858, 859, 945.
- **Access needed** — 325, 340, 385, 386, 388, 410, 438, 439, 598, 599, 602, 604, 605, 606, 608, 774, 787, 803, 807, 809, 810, 811, 863, 873, 882, 885, 886, 937, 943.
- **External owner** — 187, 188, 189, 241, 242, 245, 246, 247, 265, 266, 267, 268, 269, 463, 469, 609.
- **Human decision** — 520, 556, 610, 627.
- **Requires a write** — 777, 934.
- **Historical report only** — 345, 346, 423, 426, 427, 428, 429.
- **Historical receipt** — 341, 352, 417, 435, 436, 712, 717, 736, 740, 741, 742, 743.
- **Conditional / future** — 379, 424, 425, 430, 431, 476, 486, 487, 593, 594, 600, 603, 614, 629, 705, 706, 709, 728, 744, 751, 769, 770, 780, 785, 786, 788, 790, 791, 818, 836, 837, 838, 839, 843, 845, 847, 857, 911, 923, 924, 925, 932.
- **Partial** — 47, 48, 232, 331, 334, 339, 342, 343, 348, 349, 357, 375, 378, 389, 395, 396, 401, 404, 405, 409, 411, 420, 421, 437, 440, 441, 443, 445, 468, 470, 478, 485, 492, 496, 505, 509, 515, 518, 519, 549, 550, 555, 584, 595, 596, 652, 653, 664, 711, 714, 720, 722, 723, 724, 725, 726, 727, 729, 734, 735, 753, 754, 756, 757, 758, 759, 760, 761, 762, 763, 764, 765, 766, 771, 772, 773, 779, 784, 789, 793, 797, 798, 802, 806, 813, 814, 817, 819, 827, 829, 830, 831, 832, 833, 835, 842, 846, 856, 874, 875, 881, 883, 884, 910, 912, 930, 935, 936, 938, 939, 942, 947, 951.

## Probe scope

The audit used anonymous HTTPS GET/HEAD with TLS verification, Cloudflare and GitHub metadata, aggregate-only observability SQL, D1 SELECTs, PlanetScale schema metadata, dependency checks and committed Git-object comparisons. The mobile browser blocked outbound methods other than GET/HEAD. Four production samples began at 20:13:13, 20:18:13, 20:23:13 and 20:28:13 UTC. Results are bounded to these requests, regions, credentials and windows.

No deployment, database mutation, secret rotation, OAuth login/logout, payment, alert injection, cache purge or search submission was performed. Audit files were recorded locally. The older CI run covers its original tested tree; it is not a hosted verification of this live-environment report.
