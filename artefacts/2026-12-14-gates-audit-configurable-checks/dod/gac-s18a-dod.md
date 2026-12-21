# Definition of Done: Read version 2 of an organisation's rule file: added checks and declared continuous integration checks (gac-s18a)

**PR:** https://github.com/heymishy/skills-repo/pull/1229 | **Merged:** 2026-12-21T23:05:56Z (UTC; merge commit 9e86d853d)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18a-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s18a-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

`releaseReady` is not set for this story: it was not asked for. The change makes `interpretTenantRules` in `src/enforcement/tenant-rules.js` accept version 2 of an organisation's rule file (the keys `addedChecks` and `ciChecks`), drop each bad entry alone with a fixed reason, and leave version 1 files reading exactly as before. It shows nothing on a page and runs nothing; later stories (gac-s18b, gac-s18c, gac-s13) use what it returns.

The deviations are: (1) a whitespace-only text rule was added after the independent review, by the owner's decision, which the story's acceptance criteria (AC, Acceptance Criterion) do not state; (2) the test file grew from the plan's 69 numbered tests to 113 passing tests; (3) three existing test files were amended, as the contract listed; (4) the verification script was not run by a person.

---

## AC Coverage

Layer: every row is asserted by the plain Node story file `tests/check-gac-s18a-read-v2.js` (113 assertions on master after the merge, run for this record: 113 passed, 0 failed). The test plan numbers T1 to T69 for the criteria; tests R1 to R25 were added by the independent reviewer and T70 to T72 after the owner's whitespace decision. The review record does not map each of R1 to R25 to one criterion in a single place, so where this table cites R tests it cites the ones the review names against a mutation of that behaviour.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: every version 1, absent-file and malformed-file value is unchanged and the result adds two empty arrays `addedChecks` and `ciChecks` in every state. Passes (T1 to T6); the frozen cases of `tests/check-gac-s10a1-tenant-rules-function.js` pass (159 passed per the review) with only the amendments named in the test plan. | `integration-real-code` | Three existing test files were amended (reason text; T31 of gac-s10a1 moved to the new file): see Scope Deviations |
| AC2 | ✅ | Criterion: `schemaVersion` 2 (and the written form 2.0) is read as version 2; 0, 3, "2", true, null, 2.5 and none are malformed with the reason `schemaVersion is missing or not 1 or 2`. Passes (T7 to T13). | `integration-real-code` | None |
| AC3 | ✅ | Criterion: a version 1 file holding `addedChecks` or `ciChecks` lists each in `notRecognised`, nothing acts, both arrays are empty. Passes (T14, T15); mutations M5 and M6 killed. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: valid added checks are returned as fresh plain objects with exactly the six fields in order, `mode` defaulting to `warn` and `message` to `null`, text 1 to 120 characters. Passes (T16 to T21, with R14, R17 and R21 pinning the name boundary, Unicode length and fresh arrays). | `integration-real-code` | The owner's later whitespace rule narrows what counts as valid `text` beyond the story wording (T70 to T72 below); the story file was not edited |
| AC5 | ✅ | Criterion: each kind of invalid added check is rejected alone with the setting named by position and field, the value cut to 100 characters and a fixed reason; a name with a colon is rejected. Passes (T22 to T36, with R1 to R13 and R22 to R25 for boundaries, non-text and null fields, first-fault order and key lists). | `integration-real-code` | Whitespace-only `text` is also rejected alone with the reason `must not be only spaces or line breaks` (six cases, T70 to T72); text with real content is returned exactly as written, not trimmed |
| AC6 | ✅ | Criterion: valid declared checks are returned as fresh objects with exactly `name`, `workflowFile`, `job`, `guards` and `description`; each invalid entry (path, extension, `..`, backslash, length, job, guards, description, repeated pair or name) is rejected alone. Passes (T37 to T50, with R15, R16 and R23). | `integration-real-code` | None |
| AC7 | ✅ | Criterion: entries past 10 added or 20 declared are rejected alone with `more than 10 entries` or `more than 20 entries`; the first 10 or 20 are read normally. Passes (T51 to T54); mutations M8 to M12 killed. | `integration-real-code` | None |
| AC8 | ✅ | Criterion: a version 2 key that is not an array is rejected as a whole (`addedChecks must be an array`) and the rest of the file applies. Passes (T55, T56). | `integration-real-code` | None |
| AC9 | ✅ | Criterion: rejections come in one list ordered thresholds, modes, note, added checks, declared checks; a file whose entries are all rejected still returns the platform values and every valid setting. Passes (T57 to T60). | `integration-real-code` | None |
| AC10 | ✅ | Criterion: hostile values (markup, pattern symbols, 100000 characters, deep nesting, `__proto__`, `constructor`) run nothing, build no pattern, leave the global and `Object.prototype` unchanged and never throw. Passes (T61 to T68, including the source scan T66). | `integration-real-code` | None |
| AC11 | ✅ | Criterion: a 10240-byte file full of entries read 100 times has a mean under 20 milliseconds. Passes (T69). | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Whitespace-only text rule added after the independent review, by the owner's decision.** The review (finding L2) noted that a `text` of only spaces was accepted, so a `text-present` check on it passes almost anywhere. Hamish King, as engineering lead, answered "Go with your recommendations" on 2026-12-22, recorded in `decisions.md` (entry "gac-s18a rejects whitespace-only added check text"). The reader now drops such an entry alone with the fixed reason `must not be only spaces or line breaks`. The story file and its acceptance criteria were not edited; this record is where the difference is stated.
2. **Three existing test files amended, as the contract listed:** `tests/check-gac-s10a1-tenant-rules-function.js`, `tests/check-gac-s10b1c1-confirm-refusal.js` and `tests/check-gac-s10c1b-cli-thresholds.js`. Only the expected reason text for a bad `schemaVersion` changed, and T31 of the first (`{"schemaVersion":2}`) became `{"schemaVersion":3}` because version 2 is now valid; the PR states no assertion was weakened. Red first, exactly the amended assertions failed (5, 1 and 1).
3. **Format document:** the version 2 section of `reference/tenant-rules-format.md` was written in the same PR, as the story's Out of Scope allows.
4. **Test count differs from the plan:** the plan lists T1 to T69 plus three hygiene checks (H1 to H3, Hygiene); the builder's file held 80 tests, the review added 25 (R1 to R25) and the owner's decision added 8 (T70 to T72, T70 being six cases), giving 113. The plan's count to the builder's 80 is not itemised in the artefacts.

## Test Plan Coverage

**Tests from plan implemented:** T1 to T69 planned; 113 built in total (80 by the builder, 25 by the reviewer, 8 after the owner's decision).
**Tests passing:** 113 / 113 on master after the merge (run for this record, 0.4 s class runtime in the review).

**Red-first:** new file 3 passed, 77 failed before the build; the three amended files failed exactly the amended assertions (5, 1 and 1).
**Independent review:** PASS WITH FINDINGS, no high or medium finding (`review/gac-s18a-implementation-review.md`). Four low findings: L1 fixed by 25 added tests; L2 (whitespace-only text) fixed afterwards by the owner's decision above; L3 (a rejection's `setting` can carry the file's own key text, so gac-s13 and gac-s18d must escape `setting` and `given`) and L4 (`message` and `description` accept the empty string, so later code must treat it like `null`) accepted and passed to later stories. These two are open carry-forward items, not defects of this story.
**Mutations:** 103 ran; 74 killed by the builder's tests, 25 survivors killed by the 25 added tests, one equivalent mutant remains (M81).
**Linux check:** WSL, node 20, on the branch merged with current master: gac-s18a 113, gac-s10a1 159, confirm refusal 69, check list 56, gate list OK (from the PR body).
**CI:** `gh pr checks 1229` shows nine checks, all passed: Core browser tests, Cross-tenant isolation spec, Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A E2E (staging), Scenario B E2E (staging), Validate traceability chain, Watermark gate.
**Full suite in a disposable clone** (with gac-s18b, gac-s8a and gac-s5a merged with master): 967 files, 6 failed, none from this story (load-related timing tests, per the PR body). The builder also noted one early failure of T61 in `check-gac-s10b1c1-confirm-refusal` while two trees ran in parallel; it passes alone and in the combined suite.

**Not run:** the manual verification script `verification-scripts/gac-s18a-verification.md` was not run by a person (its Verified by and Context fields are blank); the owner or a delegate must run it if they want that evidence. The full `npm test` was not run in a worktree, by the repository's rule.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Performance: mean under 20 ms for a 10240-byte file (AC11) | ✅ | T69 passes. |
| Security: pure, nothing from the file run, no pattern built, prototype safe, reasons fixed, nothing logged | ✅ | T61 to T68; the source scan T66 finds no `eval`, `new Function`, `RegExp`, `vm`, `child_process`, `fs` or `http`; mutation M72 (value echoed into a reason) killed. |
| Accessibility | n/a | No screen. |
| Audit: every rejection is returned so a later story can store it | ✅ | Rejections carry setting, given value and reason (T22 to T56). |

## Metric Signals

No metric signal is recorded for this story. It moves no measured value by itself; Metric 5 (tenants use the configurability) can only move once gac-s18c, gac-s13 and the web stories use what the reader returns.

## Follow-ups

- gac-s13 and gac-s18d must escape `setting` and `given` when they display a rejection, and treat an empty `message` or `description` like `null`.
- The verification script has not been run by a person.
