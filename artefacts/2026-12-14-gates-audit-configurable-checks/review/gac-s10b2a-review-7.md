# Review Report: gac-s10b2a (record which rule file was in force with each check result) — Run 7 (narrow verification of the run 6 edits)

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b2a.md`
**Date:** 2026-12-19
**Categories run:** A Traceability, B Scope, C AC quality, D Completeness, E Architecture compliance, checked against `src/web-ui/modules/gate-check-results.js`, `src/web-ui/routes/journey.js`, `src/web-ui/adapters/fake-test-db.js`, `src/enforcement/tenant-rules.js`, `governance/check-list.json` and `decisions.md`. Categories F, G and H are unchanged from run 6 (no new test file in scope).
**Outcome:** PASS (0 HIGH, 2 MEDIUM, 5 LOW). Run 6 finding 6-M5 is left open for the owner by design and is not counted as a defect.

## Run 6 findings: status

| Run 6 finding | Status | Evidence |
|---|---|---|
| 6-H1 product id route | RESOLVED | The story now names the new `runAndRecord` argument `productId`, passed by the gate confirm in `journey.js`, written by `buildRows` and never read from `resolvedRules`. Real code agrees: the one caller is `journey.js` line 2877 (`runAndRecord({ stage, absPath, repoRoot, validate, rules, tenantId, featureSlug, storyId, actor })`) and `journey.productId` is already used at line 2636 for the rule read. `journey.js` is in Touchpoints. AC6 and AC6b are testable. |
| 6-H2 `appliedToVerdict` stale | RESOLVED | The bullet matches `settingsForGate` (line 38 to 40: sets `rules.appliedToVerdict = true` only when `rules.settings` exists and the gate is in `THRESHOLD_GATES`). The story says the value is read after the validator call, and in `runAndRecord` the validator call (line 212) does come before `buildRows` (line 228), so this is buildable. AC9 (definition, true) and AC9b (discovery, false, `mode` is the effective mode) match `STAGE_GATES` (`definition` to `definition-complete`, `discovery` to `discovery-approved`) and `effectiveModeFor`. See 7-L1 for one wording slip. |
| 6-M1 JSON keys of `applied_settings` | RESOLVED | The six keys are named in the Columns bullet and match the `resolvedRules` fields (`tenant-rules.js` `build`: `settings`, `rejections`, `notRecognised`, `schemaVersion`, `notices`). AC7 and AC8 can be asserted. `floors`, `readAt` and `note` are excluded by the "exactly these keys" wording and AC15 asserts the note is absent. |
| 6-M2 file text stored, cap on `notRecognised` | PARTLY | NFR and AC15 now cap at 20 entries and 100 code points and exclude the note, which matches the `decisions.md` entry "Unrecognised keys are tenant text" on truncation and count. The same entry also says "escape"; the story is silent on control characters (7-L2). The Security NFR no longer claims "no file text stored" falsely. AC15 is consistent with built code: `notRecognised` entries are raw key strings (`tenant-rules.js` line 189) and a 500 character note is accepted by the function (only over 500 is rejected, line 236), so "does not contain the note" is a real assertion. |
| 6-M3 fake database no-ops | PARTLY | The Fake database bullet now says AC1 to AC3 are asserted on the SQL text through a recording pool double. Verified: the fake treats `ALTER TABLE` and `CREATE INDEX` as no-ops (`fake-test-db.js` line 321). The ordering and one-per-column assertions are now testable. AC2 ("rows written before the migration hold null") is not covered by the SQL-text proof, and the fake's insert branch (line 587) and select prefix (line 595) hard-code the eleven old columns, so a row inserted without the four new ones holds `undefined`, not null. See 7-M1. |
| 6-M4 store interface | PARTLY | The unwired-throws rule and ISO string are stated. Two gaps remain, see 7-M2: the story says the method belongs to "the store object returned by the module's store factory" but no factory exists (`pgStore` is internal and unexported; the default is `{ insert: _unwired, select: _unwired }`, line 106), and AC13 calls `latestRuleFileHash(tenantId, productId)` without saying it is a module export, which gac-s10b2b and gac-s10c4a need. |
| 6-M5 behaviour when `rules` is undefined | OPEN-FOR-OWNER | Deliberately left to the owner. Not a defect. Code fact for the owner's decision: `_readRulesForJourney` returns `rules: undefined` only for a stage outside `STAGE_GATES`, which `runAndRecord` already returns from before saving (line 205), so the journey handler cannot reach `buildRows` without rules; only direct callers can. |
| 6-M6 AC14 and check-list file | RESOLVED | AC14 and the Touchpoints now name `journey.js`. `governance/check-list.json` has 14 entries citing `journey.js`, as run 6 found. |
| 6-L1 AC6 split | RESOLVED | AC6 and AC6b. |
| 6-L2 AC5 and AC10 shape | OPEN | AC5 still says "(one row each)" for three states and AC10 still says "in a second row". Cosmetic; say "each case asserted separately". |
| 6-L3 AC11 markup and request | PARTLY | AC11 still asserts `Not recorded` only (good). The constraint bullet still quotes the notice as plain text `Not recorded: the results ...`, but the page marks it `<strong>Not recorded:</strong>`; the request the AC reads (the page reached by the redirect, not the 303 POST) is still not said. |
| 6-L4 index name and column type | RESOLVED | `gate_check_results_tenant_product` and `product_id` is text are stated. |
| 6-L5 AC10 overlaps gac-s10b1c1 | OPEN | Not said that AC10 adds only the end to end row-count assertion. Cosmetic. |

## HIGH findings

None.

## MEDIUM findings

- **[7-M1]** C — AC2 has no stated way to be proved. The Fake database bullet covers AC1 to AC3 only as SQL text, but "rows written before the migration hold null in the four columns" is a behaviour of stored rows. In the in-memory fake, a row inserted with the old eleven columns comes back with the four keys absent (`undefined`), and the fake's `INSERT INTO GATE_CHECK_RESULTS` branch and its `SELECT ID, TENANT_ID, ... FROM GATE_CHECK_RESULTS` prefix are written for exactly eleven columns, so extending `COLUMNS` to fifteen without changing both would silently misalign the parameters of every row. Fix (exact text): add to the Fake database bullet "AC2 is asserted on the fake database: its insert branch reads fifteen parameters per row, and a row stored without the four new values is returned with `product_id`, `rule_file_hash`, `rule_file_state` and `applied_settings` equal to `null` (the fake fills them), and on a real PostgreSQL run only if the DoR names one, otherwise it is a stated gap." Add to Touchpoints "the fake's insert branch (fifteen columns) and the select statement prefix (fifteen columns)".
- **[7-M2]** C / D — The store method and the exported function are still not distinguishable, and the new SQL is not named. (a) "the store object returned by the module's store factory" is wrong against the code: there is no exported factory; `pgStore(pool)` is internal and tests use `setStore`. (b) AC13 says "`latestRuleFileHash(tenantId, productId)` is called" without saying where: gac-s10b2b and gac-s10c4a can only call a module export. (c) Existing doubles passed to `setStore` have only `insert` and `select`; `isWired()` reads `insert` only. (d) The fake matches by string prefix, and no statement is named, so a second tester cannot write the fake branch the Touchpoints require. Fix (exact text), replacing the Store method detail bullet: "`gate-check-results.js` exports `latestRuleFileHash(tenantId, productId)`, which throws the unwired error when the wired store has no `latestRuleFileHash` method (an older double), and otherwise returns the store's answer `{ hash, recordedAt }` (`recordedAt` an ISO 8601 string) or `null` when the product has no row for that tenant. The default `_store` gains `latestRuleFileHash: _unwired`; `pgStore` gains the method, which sends `SELECT rule_file_hash, recorded_at FROM gate_check_results WHERE tenant_id = $1 AND product_id = $2 ORDER BY recorded_at DESC LIMIT 1`, and the fake database gets a branch for the upper case prefix of that statement. The index is `gate_check_results_tenant_product`; `product_id` is text." Change AC13 to "When the exported `latestRuleFileHash(tenantId, productId)` is called".

## LOW findings

- **[7-L1]** C — The `appliedToVerdict` bullet lists `dor-signed-off` among the gates that receive settings, but `STAGE_GATES` has no stage for that gate (`discovery`, `benefit-metric`, `definition`, `test-plan`, `definition-of-ready` only), so `runAndRecord` can set the flag only for `definition` and `definition-of-ready`. Say "`definition` and `definition-of-ready` stages" and add a definition-of-ready case to AC9 or drop the claim.
- **[7-L2]** C — `decisions.md` says gac-s10b2a "escape[s] and truncate[s]" each `notRecognised` entry; the story truncates and caps but is silent on control characters. The JSON text escapes them on storage, which may be the intended meaning; say so in one sentence so gac-s10c4a knows whether it receives raw or replaced text.
- **[7-L3]** C — AC15 does not say which 20 entries are kept (state: the first 20 in file order) or whether the dropped count is recorded (it cannot be, given "exactly these keys"; say "the dropped count is not recorded").
- **[7-L4]** C — AC9b says "an organisation mode" without saying it must be stricter than the platform's, otherwise the effective mode equals the platform mode and the AC does not prove the organisation's setting reached the row. Add "a stricter than the platform's".
- **[7-L5]** C — AC6b mixes levels: AC6 is stated at `runAndRecord`, AC6b at "a journey". Say AC6b is asserted through the gate confirm (the `no-product` state is the resolver's, and `product_id` null is the handler passing `journey.productId || null`).

## Consistency with decisions.md

No contradiction found. The `no-product` state, the four recorded states, ADR-013 (this story interprets nothing) and the tenant text rule all agree. The only gap is the "escape" wording (7-L2).

## Sizing and readiness

15 ACs including AC6b, AC9b and AC15, rating 2, one build. Ready for /test-plan after 7-M1 and 7-M2; both are story text edits only.

## Summary

0 HIGH, 2 MEDIUM, 5 LOW (plus 6-M5 OPEN-FOR-OWNER and the cosmetic open items 6-L2, 6-L3 part, 6-L5). **Outcome:** PASS.
