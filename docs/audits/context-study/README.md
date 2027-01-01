# Repository guidance ablation, December 4, 2026

The [963-span follow-up](followup.md) records the subsequent enforcement changes, hosted CI and remaining human decisions.


**Decision: keep the repository root empty.** All nine final implementations scored 10/10. The registered threshold required a two-point median improvement to retain a larger instruction bundle.

| Repository guidance available | Replicate scores | Median | Original guidance files opened |
| --- | --- | ---: | ---: |
| A · full baseline | 10, 10, 10 | 10 | 0 |
| B · domain-only root | 10, 10, 10 | 10 | 0 |
| C · empty root | 10, 10, 10 | 10 | 0 |

B supplied a new 94-byte root instruction on each call. All three B workers also requested that file. A included 123 additional guidance and evidence paths totaling 958,291 bytes. Those bytes were available on disk. None of their contents were delivered in the A runs. Every worker opened both the health route and its implementation. The stale skill described an exact two-field response while the implementation returns a third field, `version`. The trial found no score benefit or penalty from extra text. The stale description was never read.

## Experimental record

The task was to implement a local readiness check for the unbound Svelte site. Each run used a fresh opaque working directory and a read-only broker backed by a clean, parentless Git snapshot of its condition. The first stage received filenames; subsequent stages received the selected files. The committed trees were checked for differences outside the registered treatment. Archive extraction normalized the executable bit on 20 files identically across conditions. Common product Markdown remained part of the application. The broker performed all reads, and JSONL records contained 27 assistant messages and zero native tool calls. The transcript receipts distinguish file selection, supplied contents and root injection. Ephemeral CLI output omits the provider's hidden system prompt, so global context exposure cannot be independently reconstructed. This tests repository contents under mediated retrieval, not Pi's native skill auto-discovery.

Workers used gpt-6.1-sol. The grader ran eight probe groups on the executable ES modules with Node's permission model. A separate gpt-6.1-terra session received a shuffled set of anonymized diffs and modules and awarded the two remaining points. No condition, branch, revision, worker notes, scores or transcripts were supplied to the judge. The [registration](preregistration.md) records the discarded pilot and the harness correction. The [individual scorecard](scorecard.tsv) includes every served path and gate outcome.

This one task reached the scoring ceiling in every condition. It establishes that the larger guidance sets did not improve this task under the registered rule. It cannot establish per-file causal effects or performance for design, recovery, billing or cross-service incidents.

## Inventory and disposition

The [baseline tree](baseline-tree.tsv) supplies sizes and Git blob IDs for all 840 tracked paths. The [document inventory](inventory.tsv) adds audience, baseline byte size, final byte size, disposition and final-run reads for 155 tracked documentation, rule, license and evidence files and one pre-existing local design critique. The inventory also lists 50 executable policy/configuration files and two local Serena configurations, for 208 entries in total. There was no tracked root instruction or Cursor rule.

The [claim ledger](claims.tsv) locates 4,594 classified spans by baseline file, line and column and marks a further 4,060 spans outside the agent-guidance audience. It includes compound labels, fenced examples, and source retention. Retrieval uses the baseline Git blob, except for the identified untracked local critique. R describes existing behavior or representation. M proposes mechanically checkable behavior. J requires judgment or operator authorization. H covers historical observations, external evidence and non-instructional material. These are semantic candidate labels. The model assigned M to 1,508 spans, including 963 whose original lines are still present. This includes operator procedures, historical prescriptions and descriptions of existing checks. The ledger does not certify test coverage for every M. A rule was pruned from active guidance when its executable replacement, existing owner or superseded task could be identified. Published pages, license texts and historical security evidence have independent consumers. They were excluded from guidance pruning.

Eleven documents were deleted, including the verification skill and its six companion files, two design-tool surface notes and two completed implementation plans. Fifteen documents were shortened. Existing Markdown shrank by 79,574 bytes before adding these audit receipts. The retained architecture records give reasons for ownership and transaction boundaries. The organization acceptance record preserves outstanding live checks. Deployment and recovery references preserve operational decisions, and historical social-image provenance is now labeled with its capture date.

## Executable replacements

| Prior prose | Owning executable check |
| --- | --- |
| Refuse to drive an unknown local server | The [Playwright configuration](../../../site/playwright.config.ts) disables automatic server reuse and waits on the health route. The [site script](../../../site/package.json) requires Vite's exact port. |
| Verify the local health response | The [public browser suite](../../../site/e2e/discovery.spec.ts) checks the actual route, response status, media type, runtime and unbound metadata with redirects disabled. |
| Protect credentials and roster contents in recordings | The [authenticated suite](../../../site/e2e/staging-auth.spec.ts) disables trace, screenshot and video capture. It checks the CSV size before reading and compares its header without printing customer rows on failure. |
| Pin dependencies, nested overrides and lifecycle decisions | The existing [lockfile CI gate](../../../tools/check-lockfile-integrity.mjs) validates manifest dependencies, aliases, override references and version-qualified lifecycle keys. A baseline fixture passed and four independently mutated fixtures were rejected. |
| Describe organization ownership, invitation and seat behavior | The shortened [spec](../../specs/organization-workspace.md) links the member, invitation and database tests. The [acceptance record](../../tasks/organization-workspace.md) retains the live gates. |
| Repeat documentation provenance fields, public discovery routes and image properties | The source-review checker, [browser discovery tests](../../../site/e2e/discovery.spec.ts) and [social preview tests](../../../site/src/lib/public-seo.test.ts) exercise the maintained sources. |

The browser verification also exposed two deadlocks in existing pre-hydration tests. Both gated the synchronous head script while waiting for body controls. They now let the theme script and standalone terminal controls initialize before exercising the pre-hydration state. No application behavior changed.

## Verification

The final local public Playwright run passed 46 tests and skipped three deployed-only cases. The tools and E2E typechecks, repository lint, anti-slop integrity check, lockfile gate, source policy, audit-evidence check, format check and diff whitespace check passed. Authenticated capture and CSV protections were typechecked. No controlled account or deployed browser session was used. The full root release pipeline was outside this verification.
