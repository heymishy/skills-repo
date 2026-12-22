# Definition of Done: the web runs an organisation's added checks and records them (gac-s18c)

**PR:** https://github.com/heymishy/skills-repo/pull/1232 | **Merged:** 2026-12-22 at 00:41 UTC (merge commit 2328d2d39)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18c.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18c-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s18c-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

`releaseReady` is not set for this story: it was not asked for. The story makes the web judge an organisation's added checks after the platform validator, save a row for each, and refuse the move on when a block-mode check fails. The deviations are: six tests added after the plan by the independent review, one edit outside the contract to an existing test file, a page refusal that now exists at all five stages, and two owner-confirmed behaviours that the owner must keep in mind (below). No real PostgreSQL insert, no staging run and no real GitHub read were done.

**Owner-confirmed behaviours** (decisions.md, 2026-12-22):

1. **A block-mode added check that cannot be judged never blocks (story AC7).** When the artefact is over 1 MB, cannot be read, the judge throws, or the entry's name was skipped, the move goes through; the page says "was not judged" and the row is saved as `not-run` with the check's own mode. The platform's own checks still apply in full. The same holds if the platform validator itself errors or returns no per-check results: the added checks are then not judged and nothing is saved for them. This was the independent review's one medium finding (M1, owner awareness, no code change). The gap is visible in the notice but not enforced by anything until gac-s18d (the gates view, not built) and gac-s18e (command line and CI advisory lines, not built). The owner chose to keep it as the story says rather than fail closed.
2. **At definition of ready, only the platform refusal text is shown when platform checks also fail.** The added failure is saved and shows once the platform failures are fixed (review finding L1, accepted; matches the plan's T37 and AC6).

---

## AC Coverage

Layer: every row is asserted by the plain Node story file `tests/check-gac-s18c-web-added-checks.js` (63 tests). The plan listed T1 to T57 and grouped them by AC (Acceptance Criterion); the reviewer added T58 to T63. Where the plan gives a range, the range is stated; no individual test number is claimed beyond the plan and the review record.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: the resolver carries `addedChecks` and `ciChecks` in every state (interpreted arrays in state `file`, empty arrays otherwise), and two organisations with different files get different arrays through the real resolver and cache. Passes (T1 to T6; reviewer mutations M32 to M35 killed). | `integration-real-code` | The field list of `tests/check-gac-s10b1a-resolve-tenant-rules.js` was amended, as the plan stated |
| AC2 | ✅ | Criterion: with a version 2 file in state `file`, the platform checks run, each added check of the stage is judged against the confirmed artefact, and all rows go in one insert with `check_id` `org-check:<name>`, result `pass`, `fail` or `not-run`, the check's own mode and the same rule columns. Passes (T7 to T13; T58 added: one judge call with all entries, after the validator). | `integration-real-code` | T58 added after review |
| AC3 | ✅ | Criterion: in every other situation (no file, version 1, no added checks, another stage, an unreadable or malformed file, no repository, test mode, a stage with no code check) the rows, notice, refusal and recorded rule version are as before. Passes (T14 to T24; T61 added: rules not in state `file` never run a check). | `integration-real-code` | T61 added after review |
| AC4 | ✅ | Criterion: a failing `warn` check does not refuse, is saved, and shows under its own notice line `Your organisation's check <name> did not pass: <message>`, escaped. Passes (T25 to T28; T39 and T49 also cover it). | `integration-real-code` | None |
| AC5 | ✅ | Criterion: a failing `block` check refuses at all five stages with 422, `validation-failed`, mode `block`, `source` `organisation-check`, and a page request gets a refusal page; results are saved first. Passes (T29 to T36; T29 to T33 are the five stages; T35 the escaped page). | `integration-real-code` | Page refusal now exists at all five stages; before this story only definition of ready had a page and the other four returned JSON only |
| AC6 | ✅ | Criterion: a platform failure's warning or refusal is exactly what it was, and an added `warn` failure on a stage whose platform checks pass does not refuse. Passes (T37 to T39). At definition of ready with both kinds of failure, only the platform refusal is sent (T37; T63 added to pin it). | `integration-real-code` | T63 added after review; owner-confirmed behaviour 2 |
| AC7 | ✅ | Criterion: an unreadable or over-1 MB artefact saves each added check as `not-run` with its reason, shown as `not judged`, and never blocks. Passes (T40 to T43; T59 added: a throwing judge; T60 added: an unreadable artefact is not-run only for this stage's entries, each with its own mode). | `integration-real-code` | T59, T60 added after review; owner-confirmed behaviour 1 (fail-open, including when the platform validator itself errors) |
| AC8 | ✅ | Criterion: stored applied settings hold each rejection's setting, reason and given value (cut to 100 characters), with the given value of a `.message` or `.description` rejection stored as null, and no entry's message, text or description stored elsewhere. Passes (T44 to T47; T62 added: no mode means warn, and a 2000-character message is cut to 500 in the notice, refusal line and refusal JSON). | `integration-real-code` | T62 added after review |
| AC9 | ✅ | Criterion: two organisations each run, save and see only their own added checks. Passes (T48, T49; T48 uses the real resolver and the real `runAndRecord`). | `integration-real-code` | None |
| AC10 | ✅ | Criterion: a store that cannot save gives the existing `Not recorded` notice, loses nothing silently, and a `block` failure still refuses. Passes (T50 to T52). | `integration-real-code` | None |
| AC11 | ✅ | Criterion: ten added checks and a 1 MB artefact add under 1 second to the confirmation. Passes (T53, a time test, best of three). | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Six tests added after the plan (T58 to T63)**, written by the independent reviewer to kill surviving mutants: T58 one judge call with all entries and after the validator; T59 a throwing judge; T60 an unreadable artefact and the stage filter; T61 the state check; T62 the mode default and the 500-character bounds; T63 the refusal order at definition of ready.
2. **One outside-contract amendment:** `tests/check-gac-s19-rule-text.js`, T28's exact key list gains `addedChecks` and `ciChecks` (sixteen keys). The contract's fifth assumption anticipated it; the change is four mechanical lines and no assertion was loosened. The field list of `tests/check-gac-s10b1a-resolve-tenant-rules.js` was also amended, as the plan stated.
3. **14 check-list citations refreshed** in `governance/check-list.json`, from line 2904 to 2909, in the same commit; `tests/check-gac-s1-check-list.js` and `scripts/check-gate-list.js` pass.
4. **The page refusal now exists at all five stages** (builder deviation; see AC5). A caller that does not ask for HTML gets the same JSON as before, and the board relay is unchanged.
5. **Open review findings, all accepted:** M1 (medium, owner awareness, fail-open of an unjudged block check, above). L1 (at definition of ready with both failures, the person meets the organisation's refusal only after fixing the platform one). L2 (`orgSkipped` is counted but shown nowhere; unreachable in production because the reader drops those names). L3 and L4 (the stage filter and 1 MB test in the results module partly duplicate the judge's own; harmless).
6. **Files not touched, by contract:** `src/enforcement/cli-outer-loop.js` and `src/web-ui/routes/products.js` (T55 also checks the validator against origin/master). `src/web-ui/routes/journey.js` gained one 5-line block.

## Test Plan Coverage

**Tests from plan implemented:** 57 planned (T1 to T57), 63 built (T58 to T63 added by the reviewer; some plan numbers carry a lettered sibling such as T39b, T41b and T43b).
**Tests passing:** 63 / 63 alone (1.5 to 1.6 seconds). Neighbour files pass: `check-gac-s19-rule-text` 45, `check-gac-s10b1a-resolve-tenant-rules` 56, `check-gac-s4-web-check-results` 76, `check-gac-s10b1c1-confirm-refusal` 69, `check-gac-s1-check-list` 56, `check-gac-s10b2a-rule-columns` 58.

**Red-first:** 20 passed (the unchanged behaviour) and 37 failed before the build.
**Independent review:** PASS WITH FINDINGS. No high finding; one medium and four low (above).
**Mutations:** 42 tried: 39 killed (11 of them only after T58 to T63 were added), 3 equivalent mutants, none surviving.
**Linux check:** WSL, node 20, branch merged with current master: gac-s18c 63, gac-s19 45, results store 76, check list 56, gate list OK.
**Full suite in a disposable clone** (this branch and gac-s8b merged with master): 970 files, 3 failed, none in this story: `check-pcr-s1-test-runner`, `check-p3.5-validate-trace` and `check-rb-s3-harness-agnostic-instructions` (known load-related timing tests).
**CI on the pull request:** all nine checks passed (Lint, typecheck, test, build; Validate traceability chain; Run assurance gate; Watermark gate; Core browser tests; Cross-tenant isolation spec; Playwright E2E smoke tests; Scenario A and Scenario B end-to-end on staging).

**Not run, and who must run it:** no real PostgreSQL insert (a recording store double and the fake test database were used; the real results table and its migration are untested here), no staging check of this change, no real GitHub read of a rule file, and no look at the notice in a real browser (text only, no layout criterion). The engineering lead or the deployment owner should check these after the next staging deploy. The full `npm test` was not run by the reviewer, by instruction.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Text from a rule file is escaped and bounded | ✅ | Name, message, setting and given value are escaped (T26, T35); name cut to 80 and message to 500 in the notice, refusal line and refusal JSON (T62). |
| Tenant isolation | ✅ | T46 to T49; the real resolver and cache. |
| Time: under 1 second for ten checks and 1 MB | ✅ | AC11, T53. |
| Disk canonicity | ✅ | The artefact is read from disk once, after the write, in `judgeAddedChecks`; nothing from `session.artefactContent` is used. |

## Metric Signals

No metric signal is recorded for this story. It makes organisation checks enforceable on the web, but the effect on a measured value shows only once gac-s18d and gac-s18e make results and unjudged checks visible.

## Follow-ups

- gac-s18d (gates view) should say plainly that a block check can be "not judged"; gac-s18e (command line and CI advisory lines) closes the visibility gap. Neither is built.
- The owner may later choose to fail closed for block checks; that would be a new story, since the current behaviour is the owner-confirmed one.
