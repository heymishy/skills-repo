# Definition of Done: runAndRecord refuses a checked stage given no rules (gac-s21)

**PR:** https://github.com/heymishy/skills-repo/pull/1222 | **Merged:** 2026-12-21 (merge commit b140101aa)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s21.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s21-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s21-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-21

**Outcome:** COMPLETE WITH DEVIATIONS

`releaseReady` is not set for this story: it was not asked for, and it is a record only in any case. The change makes `runAndRecord` throw when a checked stage is given no rules object. Every production caller already passes the rules object, so the new throw is not reached in normal use.

---

## AC Coverage

Layer: every row is asserted by the plain Node story file `tests/check-gac-s21-run-and-record-requires-rules.js` (49 assertions, T1 to T49; the test plan listed 48 and T49 was added after the independent review). Where the review groups several criteria under one range of tests, the range is given for the group.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: for each of the five checked stages, a call with no `rules` rejects with a plain `Error` carrying the fixed message. Passes (T1 to T5 within the T1 to T12 group). | `integration-real-code` | None |
| AC2 | ✅ | Criterion: `rules` set to `undefined`, `null`, a string, a number, `true`, an empty array and a non-empty array each rejects with the same error. Passes (T6 to T12), and T49 adds a function. | `integration-real-code` | T49 added after review: a function passed as `rules` was not pinned |
| AC3 | ✅ | Criterion: the validator is never called when rules are missing. Passes (T13). | `integration-real-code` | None |
| AC4 | ✅ | Criterion: with a store wired and no rules, nothing is saved. Passes (T14). | `integration-real-code` | None |
| AC5 | ✅ | Criterion: in test mode with a freshly loaded module and no store, a call with no rules rejects instead of returning the skipped result. Passes (T15). | `integration-real-code` | None |
| AC6 | ✅ | Criterion: in production mode with no store wired, the rejection is the same error, not the `Adapter not wired` text, and no save-failure line is logged. Passes (T16). | `integration-real-code` | None |
| AC7 | ✅ | Criterion: the error message is the fixed message, contains none of five distinctive marker values, and the error has no enumerable properties. Passes (T17). | `integration-real-code` | None |
| AC8 | ✅ | Criterion: the unchecked stages `ideate`, `design`, `review` and an unknown name with no rules resolve `{ ran: false }`, call no validator and save nothing. Passes (T18 to T21). | `integration-real-code` | None |
| AC9 | ✅ | Criterion: each of the five rule-file states given as `rules` records its rows with that state. Passes (T22 to T26). | `integration-real-code` | None |
| AC10 | ✅ | Criterion: the journey handler in test mode with no reader and no product passes an object as rules for each of the five checked stages, answers 303 not to the notice page, and saves its rows. Passes (part of T27 to T42). | `integration-real-code` | None |
| AC11 | ✅ | Criterion: the journey handler with a reader double saves rows for no product, no repository, a readable file and a no-file answer. Passes (part of T27 to T42). | `integration-real-code` | None |
| AC12 | ✅ | Criterion: an unreadable file, a malformed file and a product of another organisation do not call `runAndRecord`, and answer 502, 422 and 404. Passes (part of T27 to T42). | `integration-real-code` | Wording read as: body `error` is `rule-file-unreadable` and `detail` is `tenant-mismatch` for the other organisation; flagged in the PR |
| AC13 | ✅ | Criterion (regression guard): the board's Advance relay at a checked stage in test mode still advances and saves rows. Passes (part of T27 to T42). | `integration-real-code` | None |
| AC14 | ✅ | Criterion (regression guard): the journey handler at the unchecked stage `review` still redirects to the next stage, saves nothing and throws nothing. Passes (part of T27 to T42). | `integration-real-code` | None |
| AC15 | ✅ | Criterion: with `resolveTenantRules` replaced by one answering `undefined`, the handler rejects with the same error, saves nothing, and has written no status line. Passes (part of T27 to T42). | `integration-real-code` | None |
| AC16 | ✅ | Criterion (regression guard): a direct `buildRows` call with no rules and a product id carries that product id and null in the other three rule columns. Passes (T43). | `integration-real-code` | None |
| AC17 | ✅ | Criterion (regression guard): `tests/check-gac-s4-web-check-results.js` with the one added argument in `H1` passes in full. Run on master after the merge: 76 passed, 0 failed. | `integration-real-code` | The one listed edit to an existing test: the `H1` call gains `rules: { state: 'no-product', hash: 'none', settings: null, notices: [] }`; no assertion changed |
| AC18 | ✅ | Criterion (regression guard): the five other merged test files named under Touchpoints, the gate list check and every other file that drives the gate confirm handler pass unchanged. Passes (T44 to T46), and all PR checks passed. | `integration-real-code` | None |
| AC19 | ✅ | Criterion: every checked stage called with and without rules against one database leaves no stored row with a null `rule_file_state` or a null `applied_settings`. Passes (T47). | `integration-real-code` | None |
| AC20 | ✅ | Criterion (regression guard): rules of `{}` are accepted and record `rule_file_state` null, `rule_file_hash` `none` and a non-null `applied_settings`. Passes (T48). | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **49 tests, not 48.** The independent review found that a function passed as `rules` was rejected by the code but not pinned by any test; T49 was added and the mutation re-run was killed.
2. **One listed edit to an existing test file:** `tests/check-gac-s4-web-check-results.js`, `H1` call only (see AC17). It was named in the definition of ready contract.
3. **The CI run on the pull request failed once for a reason outside this story:** three flake ledger tests failed because the ledger entry for `bri-s3.3` had passed its review date. It was fixed in its own pull request (#1221, re-dated to 2027-01-04). The story's branch then had master merged in (no force push) and its checks passed.

## Test Plan Coverage

**Tests from plan implemented:** 48 planned, 49 built (T49 added).
**Tests passing:** 49 / 49 alone (4 to 10 s; 9.8 s on master after the merge), and all PR checks passed after the ledger fix.

**Red-first:** before the guard the file ran 28 passed, 20 failed.
**Independent review:** PASS. 29 mutations tried, 28 killed, one survived (function accepted as rules) and was killed by T49. No high or medium findings.
**Linux check:** with master merged in, gac-s21 49, gac-s4 76, gac-s10b2a 58, check list 56, gate list OK.
**Full suite in a disposable clone:** 7 failed, none in this story's files (three expired-ledger tests, three load-related timing tests already known, and a timeout of `gac-s10c1b` under load, now addressed by tsu-s1).

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| No fault detail leaks in the error | ✅ | AC7: fixed message only; no enumerable properties; none of five markers appear. |
| No extra time in normal use | ✅ | The check is one type test at the start of `runAndRecord`. |

## Metric Signals

No metric signal is recorded for this story; it is a safeguard against a missing argument and moves no measured value.

## Follow-ups

- The wider placeholder `gac-s10-require-product` (every journey needs a product) is separate and unchanged.
