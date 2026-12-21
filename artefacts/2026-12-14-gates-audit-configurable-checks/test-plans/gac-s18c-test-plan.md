## Test Plan: Run an organisation's added checks on the web, record each result, and refuse the move on when a blocking one fails

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18c.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-22
**Review status:** PASS, run 2 (`review/gac-s18c-review-1.md`; run 1 had one HIGH, the check list citations of `journey.js`, fixed).

Tests are specifications written before the code. Abbreviations: AC (Acceptance Criterion), REAL (a test that uses the real resolver, cache and `runAndRecord`, with only the repository reader and the results store doubled), 422 (the HTTP status the refusal uses). Runner: `npm test` runs every `tests/check-*.js` file as plain Node. The file stays under about 30 seconds alone; the file of gac-s10b1c1 (refusal) takes a long time, so this plan does not copy its loops: it uses a small number of full confirm requests (T25 to T32) and the rest call `runAndRecord` directly.

**Proposed test files:**
1. `tests/check-gac-s18c-web-added-checks.js` (new, plain Node, `NODE_ENV=test`). The store double is the in-memory `setStore` double used by `tests/check-gac-s10b2a-rule-columns.js` (it captures the rows of every insert); the reader double is `setReadTenantRulesFile` plus `setCheckRepositoryReadable` and `resetRulesCache()` as in `tests/check-gac-s10c4b-gates-states.js`; the artefact is a real temporary file written in the test (never a frozen copy of a shared file) under the repository root so `absPath` is real. Full confirm requests use the handler call shape of `tests/check-gac-s10b1c1-confirm-refusal.js`.
2. `tests/check-gac-s10b1a-resolve-tenant-rules.js` (amended): the `FIELDS` list gains `addedChecks` and `ciChecks` (and `text` if gac-s19 merged first).

**Fixtures:** none stored. Version 2 files are built in memory: one added check at `definition` (`heading-present` `Security`, `warn`), one at `definition-of-ready` (`text-absent` `TODO`, `block`), one `block` check at each other stage when a case needs it. A hostile name case uses `</b><script>` in `message`.

## AC Coverage

| AC | Description | Tests | Type |
|----|-------------|-------|------|
| AC1 | resolver carries both lists in every state | T1 to T6 | unit, REAL |
| AC2 | run, record in one insert, own mode, same rule columns | T7 to T13 | integration |
| AC3 | every other situation unchanged (regression) | T14 to T24 | regression |
| AC4 | warn failure: notice line, no refusal | T25 to T28 | integration |
| AC5 | block failure refuses at all five stages | T29 to T36 | integration |
| AC6 | cannot lower or soften a platform result | T37 to T39 | integration |
| AC7 | unreadable or oversized artefact: not-run | T40 to T43 | integration |
| AC8 | rejections stored, message and description not | T44 to T47 | integration |
| AC9 | two organisations | T48, T49 | integration, REAL |
| AC10 | store failure | T50 to T52 | integration |
| AC11 | time | T53 | performance |
| Constraint | check list stays true, validator untouched | T54 to T57 | hygiene |

## Tests

**AC1.** T1: state `file`, version 2, two added and one declared: the resolver returns the two arrays in file order (REAL). T2: state `file` version 1: both `[]`. T3: no-file, no-product, no-repository, not-read-test-mode: both `[]`. T4: unreadable (reader throws) and malformed: both `[]`. T5: every state's object has exactly the stated fields (the amended `FIELDS`). T6: organisation A's resolver call does not return organisation B's arrays with one cache and two tenants.

**AC2.** T7: a confirm at `definition` of a story with 2 platform rows and one added check records one insert with all rows (the insert count is 1). T8: the added row has `check_id` `org-check:security-section`, `result` `pass` or `fail` by artefact, `mode` the check's own, `stage`, `story_id`, `actor`, `rule_version` equal to the platform rows'. T9: the added row has the same `rule_file_hash`, `rule_file_state` and `applied_settings` as the platform rows. T10: a `block` added check on a stage whose platform mode is `warn` records mode `block` on that row and the platform rows keep `warn`. T11: rows keep order: platform rows first, then added rows in file order, times rising. T12: no `org-check:` row for a check whose stage is another. T13: the `check_id` of every added row starts `org-check:` and equals no platform id.

**AC3.** For each case a run on the code before this story (the test calls the current `runAndRecord` with `rules` that carry no added checks and compares rows) equals a run with the resolved rules of the case: T14 no file; T15 version 1 file; T16 version 2 file with `ciChecks` only; T17 version 2 with an empty `addedChecks`; T18 added checks only for another stage; T19 unreadable (the existing refusal, no rows); T20 malformed (the existing refusal); T21 no repository; T22 test mode with no reader; T23 a stage with no code check; T24 a version 1 file whose `addedChecks` key is not recognised (nothing runs, `notRecognised` is recorded as before).

**AC4.** T25: a failing `warn` check: the response is the normal redirect (not 422); the failure is saved; `needsNotice` is true. T26: the notice text holds `Your organisation's check security-section did not pass:` and the message, escaped (a hostile message becomes `&lt;`). T27: it is separate from the platform failure list (a platform failure and an added failure both show, each under its own heading). T28: at a stage whose platform mode is `block` with all platform checks passing, a `warn` added failure still does not refuse.

**AC5.** T29 to T33: a `block` added failure at each of `discovery`, `benefit-metric`, `definition`, `test-plan`, `definition-of-ready` returns 422 with `error: 'validation-failed'`, `mode: 'block'`, `source: 'organisation-check'`, the existing sentence, the check name and message. T34: results were saved before the refusal (rows present). T35: a page request (Accept `text/html`) gets the refusal page. T36: a `block` check that passes does not refuse; the redirect is the normal one.

**AC6.** T37: a platform failure at a `block` stage plus passing added checks: the same 422 body as before this story (compared with the unchanged code). T38: a platform failure in `warn` plus a passing added check: the same warning. T39: added `fail` in `warn` plus all platform passes: no refusal, and the platform rows are all `pass`.

**AC7.** T40: an artefact that cannot be read (path removed after the platform run) gives `not-run` for each added check, no refusal even in `block`. T41: an artefact over 1 MB gives `not-run` and the notice says `not judged`. T42: the platform's validator error path (validator throws) is unchanged (`validatorError`, no added rows). T43: a `not-run` row records the detail only in the notice, not in a column.

**AC8.** T44: a file whose added check `type` is `regex` records `applied_settings` with a rejection `addedChecks[0].type`, its reason and `given` `regex`. T45: a rejection with setting ending `.message` stores `given` null; same for `.description`. T46: no stored column or log line holds an added check's `message`, `text` or `description` (a search of all inserted rows and of `console` output with a canary text). T47: a given value over 100 characters is cut to 100.

**AC9.** T48 (REAL): tenants `t-a` and `t-b` with different files confirm the same stage: `t-a` rows carry only its names, `t-b` only its names. T49: the notice and refusal of `t-a` never mention `t-b`'s check.

**AC10.** T50: a store that throws on insert gives the `Not recorded` notice and no crash. T51: with that failure and a `block` failure the move is still refused. T52: an unwired store outside test mode keeps the existing behaviour (the checks run, the person is told).

**AC11.** T53: ten added checks over a 1 MB artefact: the added time of `runAndRecord` (with and without them, best of three) under 1000 milliseconds.

**Hygiene.** T54: `node scripts/check-gate-list.js` exits 0 after the `journey.js` edit. T55: `src/enforcement/cli-outer-loop.js` is byte for byte unchanged (the test reads `git diff --quiet origin/master -- src/enforcement/cli-outer-loop.js` when git is present and otherwise compares `ruleVersion()` to the value recorded in the contract). T56: `tests/check-gac-s4-web-check-results.js`, `tests/check-gac-s10b2a-rule-columns.js`, `tests/check-gac-s10b1c1-confirm-refusal.js`, `tests/check-gac-s10b1c2-relay-wiring.js`, `tests/check-gac-s21-run-and-record-requires-rules.js` and `tests/check-gac-s10c1a-web-thresholds.js` pass unchanged (the builder runs them; none is amended). T57: no `console.log` of added check text (covered by T46).

## Gaps

None for the criteria. No layout criterion (the notice is text; the page style is the existing one), so the CSS classification rule does not apply. Wiring (CLAUDE.md D37): no adapter is added; T48 is the differentiating wiring test (two organisations record different rows through the real resolver).
