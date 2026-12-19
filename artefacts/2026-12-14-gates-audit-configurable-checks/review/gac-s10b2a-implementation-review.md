# Implementation review: gac-s10b2a, record which rule file was in force with each check result

**Reviewed commits:** 13cc540df (failing tests first and plan) and af3f2c64c (implementation) on `feature/gac-s10b2a`, with the follow-up fixes committed after the review. **Reviewer:** an independent review agent (separate from the builder). **Verdict:** PASS, no HIGH or MEDIUM findings; two LOW findings, both fixed with new tests.

**Real PostgreSQL:** the migration was NOT run on a real PostgreSQL database (none is available to this build). The fake database treats `ALTER TABLE` and `CREATE INDEX` as no-ops, so AC1 to AC3 are proved only by the SQL text and its order through a recording pool double, and AC2 by stored rows on the fake database. The optional manual step is scenario 11 of the verification script, for after merge.

**Scope checked:** every acceptance criterion and the contract constraints: fifteen columns in step (`COLUMNS`, `buildRows`, `pgStore.insert` and `select`, the fake database insert and select prefix); migration order (create table, four `ADD COLUMN IF NOT EXISTS`, the old index, the new `gate_check_results_tenant_product` index); `applied_settings` with exactly six keys, notice kinds only, at most 20 `notRecognised` entries cut to 100 code points, no note; `rule_file_hash` (the resolver's hash for `file`, the text `none` otherwise); `productId` passed from `journey.js` and never read from `rules`; `latestRuleFileHash` on the store, a throwing default stub and the exported function; `appliedToVerdict` read after the validator call; item A2 not implemented and no test for it (T54 stays reserved); `settingsForGate`, `THRESHOLD_GATES` and `server.js` untouched.

**Contract touchpoints:** the diff touches the contracted files (`gate-check-results.js`, `journey.js` one existing line, `fake-test-db.js`, the new test file) plus the plan and this record. `governance/check-list.json` was not edited because no cited line moved (the `journey.js` edit is on an existing line and `gate-check-results.js` is not cited); `node scripts/check-gate-list.js` reports 124 entries matching. One unlisted edit was judged acceptable: `tests/check-gac-s4-web-check-results.js` line 240 adds `ALTER` to the allow-list of statements besides `SELECT` and `CREATE`; the no `UPDATE` or `DELETE` assertion and the INSERT-only write check are unchanged.

**Test quality:** the tests assert stored values through the fake database and statement text through a recording pool double, and differentiate by tenant, product and recency (T14, T15, T17), and by the product id source (T22, T38). The negative control T50 shows the check list check can fail. Gap: AC1 to AC3 rest on SQL text, not a real database (stated above). No security-weakness detail is in the committed files.

## Findings

| # | Severity | Finding | Resolution |
|---|---|---|---|
| 1 | LOW | `appliedSettingsText`: a rules object with no `settings` property was not pinned by a test (mutation M21 survived) | Test T55 added: exactly the six keys and `settings` null |
| 2 | LOW | `ruleColumns`: `rule_file_state: rules.state` could be undefined or a non-string; untested (mutation M22 survived) | Code now stores `null` for a non-string state; test T56 added (null state, hash `none`, never `file`) |

## Mutation checks (each source file restored after each run)

| Mutation | Result | Tests that failed |
|---|---|---|
| M1 product id from rules as a fallback; M1b product id from rules first | killed | T22 |
| M2 no cap on `notRecognised`; M2b cap 21 | killed | T31, T33 |
| M3 cut by UTF-16 units; M3b cut at 101 points | killed | T32 (M3b also T31, T33) |
| M4 notice text instead of kind | killed | T26 |
| M5 `appliedToVerdict` forced false (as if read before the validator) | killed | T27, T28, T41 |
| M6 drop `IF NOT EXISTS` | killed | T2 |
| M7 ALTER and CREATE TABLE swapped | killed | T1, T2, T4 |
| M8 fake database stride 11 | killed | 33 tests including T7, T9, T10, T14 |
| M9 fake latest query without the tenant filter | killed | T14, T16 |
| M10 fake order ascending; M10b pgStore order ASC | killed | T14, T15 (M10b: T13) |
| M10c pgStore tenant filter dropped | killed | T13, T14, T15, T17, N1, N2 |
| M11 undefined instead of null | killed | T16 |
| M12 hash `none` for the file state | killed | T14, T15, T18, T36, N3 |
| M13 `rules.hash` recorded for `no-file` | killed | T19, T20 |
| M14 note stored | killed | T34 |
| M15 `productId` dropped in `journey.js` | killed | T38, T39, N3 |
| M16 default stub returns null | killed | T12 |
| M17 exported function returns null on a store without the method | killed | T12 |
| M18 new index removed | killed | T4, N1 |
| M19 `productId` dropped inside `runAndRecord` | killed | T19, T21, T22, T38, N3 |
| M20 `recordedAt` returned raw | killed | T17 |
| M21 `settings` left undefined | survived in the review, killed after the fix | T55 (re-run by the builder against the new test) |
| M22 `rule_file_state: rules.state \|\| 'file'` | survived in the review, killed after the fix | T56 (re-run by the builder against the new test) |

After the fixes `node tests/check-gac-s10b2a-rule-columns.js` reports 58 passed, 0 failed (T1 to T53 less nothing, plus N1 to N3, plus T55 and T56; T54 is reserved and not written). The neighbouring suites were re-run and pass (see the plan).
