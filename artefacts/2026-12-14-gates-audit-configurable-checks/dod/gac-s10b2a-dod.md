# Definition of Done: Record which rule file was in force with each check result (gac-s10b2a)

**PR:** https://github.com/heymishy/skills-repo/pull/1214 | **Merged:** 2026-12-19 (merge commit 09898eac2d95bce536144cedf3ca9f9ad08809e4)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b2a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b2a-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10b2a-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md` (every section of that template is present below)
**Date:** 2026-12-20

**Outcome:** COMPLETE WITH DEVIATIONS

**RELEASE RULE (read first): `releaseReady` is recorded as `false` for this story, held until the migration is confirmed.** The story adds four nullable columns and a new index to the saved-results table through a migration that has never run on a real PostgreSQL database; the fake database used in tests treats the column and index statements as no-ops, so the migration is proved only by the SQL text and its order. The merge's staging deployment is its first real run, and the orchestrator will check that on staging. Until that check is confirmed, this story is not release ready. The `releaseReady` value of every other story was not changed by this record.

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. I re-ran on merged master (with `NODE_PATH` pointing at the main checkout's `node_modules`): `tests/check-gac-s10b2a-rule-columns.js` 58 passed, 0 failed; `tests/check-gac-s4-web-check-results.js` 76 passed, 0 failed; `tests/check-gac-s1-check-list.js` 56 passed, 0 failed; `tests/check-gac-s10c2-web-modes.js` 53 passed, 0 failed; `tests/check-gac-s10b1c1-confirm-refusal.js` 69 passed, 0 failed; `node scripts/check-gate-list.js` OK, 124 entries match the sources. No criterion is tagged `live-verified` or `production-observed`; there is no screen, and AC1 to AC3 are not proved on a real database. Test names are those printed by the test file.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ for the SQL text; real database not yet run | Criterion: the migration runs twice on an existing database and once on a fresh one with no error, the table is created before the columns, and each of the four columns exists once. T1 (table before columns, indexes after), T2 (each column added once, nullable, `IF NOT EXISTS`), T3 (repeat is safe, fresh run equals first run), T6 (production wiring runs the migration) pass, asserted on the statements sent through a recording pool double. | `integration-real-code` (SQL text and order on a recording double) | Not run on real PostgreSQL; see Gaps |
| AC2 | ✅ on the fake database; real database not yet run | Criterion: rows written before the migration are unchanged and hold null in the four columns. T5 (the migration never updates, deletes, drops or truncates), T7 (a row saved without the four values comes back with null in each), T8 (insert lists fifteen columns, fifteen parameters per row), T9, T10 (select returns all fifteen keys) pass. | `integration-real-code` (fake database) | Not run on real PostgreSQL; see Gaps |
| AC3 | ✅ for the SQL text; real database not yet run | Criterion: the index on tenant, product and recorded time exists once. T4 passes: the index once, the old index untouched. | `integration-real-code` (SQL text) | Not run on real PostgreSQL; see Gaps |
| AC4 | ✅ | Criterion: a readable valid file records `rule_file_state` `file` and the gac-s10a1 hash. T18, T36 (real hash through the gate confirm, CRLF or LF), and T56 (a rules object with no state is stored as null, never as `file`) pass. | `integration-real-code` | None |
| AC5 | ✅ | Criterion: `no-file`, `no-repository` and `no-product` record that state with hash `none`. T19 and T37 (through the gate confirm) pass. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: `product_id` is P on every row. T21, T22 (the product id never comes from the rules object), T38, T39 (the handler passes `productId` as its own argument) pass. | `integration-real-code` | None |
| AC6b | ✅ | Criterion: no product records null `product_id` and `no-product`. T23 and T38 pass. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: `applied_settings` holds the settings, the rejection, the not recognised key and the schema version. T24, T25 (exactly six keys, stored as text), T40 (through the confirm), T55 (no settings still stores six keys) pass. | `integration-real-code` | None |
| AC8 | ✅ | Criterion: a `floors-unreadable` notice is recorded as a kind. T26 passes: notice kinds only, never notice text. | `integration-real-code` | None |
| AC9 | ✅ | Criterion: a `definition` stage with a raised minimum records `appliedToVerdict: true`. T27, T28 (read after the validator call), T41 pass. | `integration-real-code` | None |
| AC9b | ✅ | Criterion: a `discovery` stage with a stricter organisation mode records `appliedToVerdict: false` and the effective mode in `mode`. T29, T30 (benefit-metric and test-plan), T42 pass. | `integration-real-code` | None |
| AC10 | ✅ | Criterion: an unreadable file and a malformed file each save no row. T43 and T44 pass. | `integration-real-code` | None |
| AC11 | ✅ | Criterion: a failed save says `Not recorded` and not `this refusal stops the move on to the next stage`. T45 passes; T46 shows the reverse for a refusal. | `integration-real-code` | None |
| AC12 | ✅ | Criterion: test mode with the fake database and no reader records `not-read-test-mode` and `none`. T20 and T47 pass. | `integration-real-code` | None |
| AC13 | ✅ | Criterion: `latestRuleFileHash(tenantId, productId)` returns the latest row's `{ hash, recordedAt }` for that tenant and product only, and nothing when there are no rows. T11 to T17 pass: exact statement and parameters, tenant and product isolation, latest by time not insertion order, null when empty, ISO 8601 string. | `integration-real-code` (fake database, recording double for the statement) | The statement itself has not run on real PostgreSQL |
| AC14 | ✅ | Criterion: `check-gate-list.js` and the tests that run it pass with `check-list.json` updated. T48 to T51 pass with negative control T50; I re-ran the script on merged master: OK, 124 entries match. | `integration-real-code` | None |
| AC15 | ✅ | Criterion: at most 20 `notRecognised` entries of at most 100 code points, and the note is not stored. T31 to T35 pass: code point truncation, boundaries 19, 20, 21 keys and 100 and 101 code points, first 20 in file order. | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

No scope was added or dropped. One edit sits outside the DoR contract: `tests/check-gac-s4-web-check-results.js` (line 240) now allows `ALTER` in its list of non-write statements, because the migration legitimately sends it. It is a mechanical change to an existing test, accepted under the owner's standing delegation for mechanical contract additions. Item A2 (calling `runAndRecord` without `rules`) was deliberately left alone; the owner approved it as the separate story gac-s21, and it is still open. Not done, as the story's out of scope says: reading, caching and refusing (gac-s10b1a to gac-s10b1c2), the view (gac-s10b2b, gac-s10c4a).

---

## Test Plan Coverage

**Tests from plan implemented:** the test file prints 58 assertions; I recorded 58 of 58 in the pipeline state.
**Tests passing:** 58 / 58 re-run on merged master. The merged pull request's checks passed on GitHub, including the new Fake database differential check, Scenario A, Scenario B and the cross-tenant spec. The independent review's full suite in a disposable clone: 954 files, 3 failed, all known load-related timing tests: `check-rb-s3-harness-agnostic-instructions` and `check-p3.5-validate-trace` pass when run alone; `check-pcr-s1-test-runner` measured 860.9 ms against a 749.8 ms limit and fails on master's own code on this machine too. I did not re-run the full suite after the merge.

| Test group | Implemented | Passing | Notes |
|------------|-------------|---------|-------|
| T1 to T6 (AC1 to AC3, migration) | ✅ | ✅ | SQL text and order on a recording double |
| T7 to T10 (AC2, fifteen columns) | ✅ | ✅ | Fake database |
| T11 to T17 (AC13) | ✅ | ✅ | Store method and exported function |
| T18 to T23, T36 to T39, T56 (AC4 to AC6b) | ✅ | ✅ | State, hash, product id |
| T24 to T30, T40 to T42, T55 (AC7 to AC9b) | ✅ | ✅ | Applied settings |
| T31 to T35 (AC15) | ✅ | ✅ | Caps and truncation |
| T43 to T47 (AC10 to AC12) | ✅ | ✅ | Refusal, not recorded, test mode |
| T48 to T51, T53, T52, N1 to N3 (AC14 and non-functional) | ✅ | ✅ | Check list, append-only, performance, tenant scope, audit |

**Red-first:** the tests were run before the code: 12 passed, 44 failed. The implementation then turned them green.

**Mutation checks:** the independent review ran 27 mutations; 25 were caught outright and the two low survivors were fixed by T55 and T56 and re-run. Findings: independent review PASS, no high or medium findings.

**Gaps and limits (stated plainly):**
- The migration was NOT proved on a real PostgreSQL database. The fake database treats the column and index statements as no-ops, so AC1 to AC3 rest on SQL text and order. The merge's staging deployment is the first real run; the orchestrator will check it on staging after this bookkeeping. Until then the migration is unproved.
- No screen: the view of this data is a later story, so there is no browser check.
- The first group's smoke step against real GitHub remains a separate open item.
- I did not re-run the full suite after the merge.

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Performance: hash lookup uses the new index | ✅ in test; real plan not seen | N1 (the lookup filters and orders on exactly the index columns) |
| Security: tenant scoped; file text not stored; caps on unknown keys | ✅ | N2, T34, T31 to T33 |
| Accessibility | Not applicable: no screen | |
| Audit: each result stored with hash, state, product and settings | ✅ | N3, T53 (append-only) |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Metric 2 (the diagram matches what actually runs) | ✅ | Once the migration has run on staging and a stage is confirmed for a product | Each result now names the hash in force |
| Metric 5 (tenants use the configurability) | ✅ | When a tenant commits a rule file and a confirmed stage records state `file` | |
| Tier 3 metric (no edit takes effect below a platform floor) | ✅ | The recorded settings and rejections show a floor applied | |

---

## Outcome

**COMPLETE WITH DEVIATIONS** (all 15 criteria, counting AC6b and AC9b, satisfied in tests; "with deviations" for the migration not yet proved on real PostgreSQL, the one mechanical test edit outside the contract, and no screen).

**Follow-up actions:**
- The orchestrator confirms on staging that the migration ran and the four columns and the index exist; only then is `releaseReady` changed for this story (owner's decision).
- Story gac-s21 (calling `runAndRecord` without `rules`, item A2) remains open.
- The manual smoke step against real GitHub is still open.

---

## DoD Observations

1. `check-pcr-s1-test-runner` fails on this machine (860.9 ms against a 749.8 ms limit) on master's own code identically, and two other tests fail only under load; the timing limits are tighter than this machine allows.
2. The `node bin/skills gate-advance ... definition-of-done` command does not move the story's stage; a separate `node bin/skills advance ... stage=definition-of-done` was needed again (recorded as a harness defect).

---

## Operator Verification Prompt

```
Review this Definition of Done artefact for gac-s10b2a.
Check:
1. Does every AC row have a concrete evidence reference (test name, observable behaviour, or CI run)?
2. Are any ACs marked satisfied with no evidence, or deferred without a recorded trigger?
3. Does the metric signal row name a real measurement event, or just say "TBD"?
4. Are any scope deviations or follow-up actions that should block release not flagged?
5. Is the outcome verdict (COMPLETE / COMPLETE WITH DEVIATIONS / INCOMPLETE) consistent with the AC and deviation rows?
Report findings as HIGH / MEDIUM / LOW.
```
