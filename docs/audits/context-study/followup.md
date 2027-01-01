# Follow-up on the 963 retained mechanical candidates

Of 963 original spans, 178 map to executable checks of the website, Workers, release tooling or installation graph. This pass removed or revised 122 of those spans. The other 56 still appear in dated findings, release evidence or human operating instructions. Their individual retention purposes appear in the ledger. Overall, 146 original spans changed, and 13 of the 39 source files shrank by a combined 11,616 bytes. The byte comparison excludes the audit receipts themselves. [Claim-by-claim results](mechanical-claims.tsv) · [File sizes](followup-inventory.tsv)

| Primary disposition | Spans | Interpretation |
| --- | ---: | --- |
| CI check | 178 | The evidence column identifies a runnable gate, assertion or required CI step. The finding states what it covers. |
| Environment evidence | 308 | Verification depends on a named release, deployed configuration, live provider, controlled account, timing window or upstream artifact. |
| Proposal or other repository | 177 | A product owner or publisher must adopt, implement or authorize the proposed contract. Local collector coverage is linked where it exists. |
| Historical or superseded | 161 | Dated observations, approvals, remediation records or replaced implementations. |
| Human decision | 120 | Reviewers decide suitability, risk, permission or evidentiary sufficiency. |
| Operator procedure | 13 | A person selects an environment and executes or interprets the procedure. |
| Architectural implication | 6 | Design rationale or authorship decisions that constrain future changes. |

Each ID refers to a span in the original inventory. Some spans contain multiple clauses. A checked parser can coexist with an unmeasured live feed, and a tested release gate can coexist with an operator's decision to deploy. The primary disposition describes the whole span’s role. A populated evidence column in another category gives supporting local coverage. The ledger records baseline source locations at `596fd970383132ec8c76f7bc549dc2d4144b8f16`. The eight local design-critique spans refer to the pre-existing, untracked file. Actual check locations use the tested snapshot. [Original ledger](claims.tsv)

## Decisions and owners

The decision index contains 421 source spans with a judgment component. Of those, 120 have judgment as their primary disposition. Another 174 belong to proposed or externally owned work, 120 qualify a future environmental check, four concern architecture, and three concern an operator procedure. Sixteen decision annotations in historical records describe past context and are excluded. Several rows refer to the same decision. Each row gives the original subject, responsible role, decision and when it arises. [Human decision index](human-decisions.tsv)

- **OMG website and documentation maintainers** choose the release and platforms a guide can promise and whether a development-only example belongs in it. For the public security feed they verify a PR's lifecycle before calling a change under review and tagged-build inclusion before calling it released. See IDs 9, 20, 26, 38, 461–462 and 567–568.
- **Website design and accessibility reviewers** decide whether the installation prerequisite is prominent enough before copying, which commands appear on mobile and what the first terminal result communicates. Browser tests exercise interaction and persistence. See IDs 956–963.
- **Deployment and alert owners** choose the release, authorize the actual change or recovery, and decide when a native schedule and its observed output justify enabling a notification. ID 519 records the daily-absence decision. A hosted PostgreSQL instance establishes fixture behavior; production cutover still requires checking the target database and its replication configuration.
- **OMG CLI owners** own native package-manager behavior, installer/runtime signature verification, platform execution and the release train. The website can compare installer bytes to a supplied artifact. Choosing the upstream release and validating native execution belong with `omg-cli/omg`. See IDs 73–75, 119–145 and 253–260.
- **OMG Security and upstream publishers** own the advisory-service contract, independent-source coverage, SBOM retention and redistribution permissions. Website-owned `workers/cve` fixtures cover the parsers and public projections identified in the ledger. Enterprise assessment and snapshot proposals belong with `omg-cli/omg-cve`. IDs 96, 114, 116, 157, 220 and 224 distinguish permission, product policy and observable deduplication.

## Behavioral evidence

The daily D1 test initially failed when a stored pageview had no URL. The pageview rollup attempted to insert a null path, which rejected the scheduled job and prevented other eligible aggregates from completing. D1 now filters each rollup on its required dimensions, as the PostgreSQL path already did. The regression fixture asserts that the referrer rollup survives, that the daily job deletes only raw rows beyond the two retention cutoffs, and that all six historical aggregate tables retain their rows. [Rollup implementation](../../../workers/api/src/handlers/docs-analytics.ts) · [Worker regression tests](../../../workers/api/tests/docs-analytics-boundary.test.ts)

Other new probes exercise every registered session/admin route before D1 access, all four privacy-export caps against surplus rows, Unicode telemetry byte limits, and the OAuth profile expiry boundary at 30,000 and 30,001 milliseconds. The built-site harness distinguishes a real prerendered asset from a seeded adapter cache hit for GET and HEAD in each stage. The PostgreSQL job blocks the actual schema cutover on another connection and checks the old primary key after timeout, then applies the migration. [Registry](../../../workers/api/tests/route-registry.test.ts) · [Privacy](../../../workers/api/tests/privacy.test.ts) · [Telemetry](../../../workers/api/tests/telemetry.test.ts) · [OAuth](../../../site/src/lib/server/oauth-proxy.server.test.ts) · [Built Worker](../../../tools/website/built-response.test.mjs) · [PostgreSQL](../../../tools/postgres/worker.test.mjs)

The hosted dependency audit also required a patched WebSocket dependency in the development toolchain and a patched transitive `cross-spawn` in the site lockfile. The release workflow was exercised through isolated fixtures and dry runs. No production deployment or other repository change was part of this follow-up.

## Verification and context cost

The enforcement changes first passed hosted CI at `703f76b2476ad9787f46166bbf12c902fb801b2d`. The post-prune tree also passed CI. The final snapshot `4bff274536e3c795d5238f2c896e040ef6dda334` additionally checks that every sitemap URL returns HTML declaring exactly one matching canonical link. All three final jobs passed (check, postgres-integration and e2e-anonymous). The browser suite passed 49 cases and skipped three deployed-only cases. The verification branch is `codex/verify-context-claims-a668fcf192`. The local ledger was checked for an exact one-to-one match with the original retained M spans, valid check-file locations in the tested tree, decision references, and per-file totals. [Executable changes CI](https://github.com/omg-cli/omg-web/actions/runs/47412876237) · [Post-prune CI](https://github.com/omg-cli/omg-web/actions/runs/47413835172) · [Final tree CI](https://github.com/omg-cli/omg-web/actions/runs/47414868778)

The original ablation scored 10/10 in all nine trials of one readiness task. Workers opened zero of the 123 extra baseline guidance/evidence paths. The three domain-condition workers also read their injected 94-byte root instruction. Extra prose yielded no measured benefit or penalty on that task. This follow-up used that registered result and did not run another ablation or infer file-level effects on other tasks. [Scorecard](scorecard.tsv) · [Registration](preregistration.md)

[December 4 verification of all 308 environment claims](environment-report.md)
