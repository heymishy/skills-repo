# Definition of Done: The rule file interpretation function (gac-s10a1)

**PR:** https://github.com/heymishy/skills-repo/pull/1205 | **Merged:** 2026-12-18 (merge commit 0766e3188)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a1.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10a1-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10a1-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge
**Date:** 2026-12-18

**Outcome:** COMPLETE WITH DEVIATIONS

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. This story is a pure function that nothing calls yet, so every criterion is verified by unit tests of the real code; nothing is `live-verified` or `production-observed`, and nothing could be.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: Given no rule file text (`undefined` or `null`), When `interpretTenantRules` is called, Then `settings` equal the platform values, `state` is `no-f... Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC2 | ✅ | Criterion: Given a file with `schemaVersion` 1, `thresholds.acceptanceCriteriaMinimum` 5 and `modes.discovery` `block`, When the function is called, Then thos... Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC3 | ✅ | Criterion: Given a file that sets `thresholds.acceptanceCriteriaMinimum` to 2, `modes.definition-of-ready` to `warn` and `modes.discovery` to `block`, When th... Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC4 | ✅ | Criterion: Given each of these inputs (one table-driven test, one row per input, the expected reason named so a failure names the row), When the function is c... Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC5 | ✅ | Criterion: Given each of these rows (one table-driven test, one row per input), When the function is called, Then the values are applied as stated: criteria 3... Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC6 | ✅ | Criterion: Given a `thresholds` section that is an array and a `modes` section that is a string (one row each), When the function is called, Then that section... Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC7 | ✅ | Criterion: Given unknown keys `foo`, `thresholds.foo` and `modes.deploy`, When the function is called, Then they are ignored and listed in `notRecognised` as ... Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC8 | ✅ | Criterion: Given text that is malformed in one of these ways, When the function is called, Then `state` is `malformed`, `settings` is `null`, `notices` holds ... Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC9 | ✅ | Criterion: Given a multi-byte file that is under 10240 characters but over 10240 bytes, When the function is called, Then it is malformed with reason `the fil... Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC10 | ✅ | Criterion: Given an LF file of 10,200 bytes whose CRLF form is over 10240 bytes, When the function is called on each form, Then both are accepted. Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC11 | ✅ | Criterion: Given the same content as UTF-8 with LF line endings, with CRLF, and with a leading byte order mark, When the function is called on each, Then the ... Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC12 | ✅ | Criterion: Given a malformed file, When the function is called, Then `hash` is still returned and equals the SHA-256 of its normalised bytes. Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC13 | ✅ | Criterion: Given the fixture `tests/fixtures/gac-s10a1-gwt-above-criteria.json` (criteria minimum 4, Given/When/Then minimum 5), When the function is called, ... Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC14 | ✅ | Criterion: Given the same inputs, When the function is called twice, Then the two results are deeply equal. Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC15 | ✅ | Criterion: Given the module `src/enforcement/tenant-rules.js`, When a static check reads its `require` calls, Then it requires only `crypto`; and AC1 and AC2 ... Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |
| AC16 | ✅ | Criterion: Given a file that sets `thresholds.acceptanceCriteriaMinimum` 2 and `thresholds.givenWhenThenMinimum` 4, When the function is called, Then the crit... Evidence: named tests in `tests/check-gac-s10a1-tenant-rules-function.js` (the plan's T-numbers for this criterion) pass on merged master; the reviewer's adversarial inputs agreed | `unit` | None |

---

## Source Issue Closure

No source issue.

## Scope Deviations

None. The commit held exactly the contract's files: the module, its test, one fixture and the plan.

## Process Deviations

The independent review failed the first build on one HIGH (a file with arrays nested 2,000 deep in a rejected setting made the rejection path overflow the stack and throw); it was fixed in a second commit and checked mechanically against the reviewer's original inputs, not by a second full review. The full suite found a defect in the story's own test (T56 compared the fixture's raw text to LF text, which failed in a fresh Windows checkout where git converts line endings); fixed. The builder committed once before the review, so the first commit's red phase is not visible in git.

## Test Plan Coverage

159 assertions pass on merged master (the plan proposed 66 tests; the builder added scanner and depth tests, and the review added more). All nine pull request checks passed. Full suite in a disposable clone: 945 files, with the story's own test failing once (fixed) and the two known timing and load files that pass alone.

## NFR Status

Performance: a test (median of 20 runs on a 10240-byte file under 50 ms) passes. Security: tenant text is treated as untrusted (duplicate, prototype-pollution and forbidden keys refused at any depth; no throw on any tenant input after the fix). Audit: the hash is of the normalised text so every recorded hash can be recomputed.

## Follow-ups

- Every caller must wrap the call: a throw means refuse the stage, never platform values and never a raw 500 (recorded in `decisions.md` for gac-s10a2, gac-s10b1c1 and gac-s10c1b).
- The unrecognised-key list is tenant text up to about 10 KB: the recording and display stories escape, truncate and cap it.
- Small cosmetic edge values (`-0`, `1e999` in a rejection's `given`) and the size check happening after hashing were left as they are.
- Nothing calls the function until gac-s10a2 and later stories; the real behaviour is first observable after gac-s10c1a.

## Metrics

Metric 2 (the diagram matches what actually runs) and the Tier 3 metric (no edit takes effect below a platform floor): the function that enforces the floor now exists and is tested, but nothing uses it yet, so neither metric has moved.
