# Record which rule file was in force with each check result — Implementation Plan

> **For agent execution:** single session, in one pull request. The story extends an existing injectable adapter (the results store) with a third method, so the plan names that method, its fake database branch and the recording as separate tasks (CLAUDE.md D37, the injectable adapter rule). No new production wiring task applies: `wireGateCheckResults(pool)` already calls `setStore(pgStore(pool))` and `server.js` already calls it, so adding the method to `pgStore` is the wiring.

**Goal:** Make every test in the gac-s10b2a test plan pass with no scope beyond the story's 16 acceptance criteria (ACs: AC1 to AC15 with AC6b and AC9b).
**Branch:** `feature/gac-s10b2a`
**Worktree:** `.worktrees/gac-s10b2a`
**Test command:** `node tests/check-gac-s10b2a-rule-columns.js` with `NODE_PATH` set to the main checkout's `node_modules` (no `npm ci` in the worktree, to save disk). The full suite is not run in this worktree (it makes git commits). Also run the suites that read what changes: `tests/check-gac-s4-web-check-results.js`, `tests/check-gac-s1-check-list.js`, `tests/check-gac-s10c2-web-modes.js`, `tests/check-gac-s10b1c1-confirm-refusal.js`, `node scripts/check-gate-list.js` and `node scripts/check-journey-fixture-usage.js tests/check-gac-s10b2a-rule-columns.js`.

## Honest statement about real PostgreSQL

The migration was NOT run on a real PostgreSQL database: none is available to this build. The fake database treats `ALTER TABLE` and `CREATE INDEX` as no-ops, so the migration (AC1 to AC3) is proved only by the SQL text and its order, sent through a recording pool double, and the stored rows (AC2) only on the fake database. This is the gap the definition of ready accepted by default. The optional manual step against a real database is scenario 11 of the verification script, to be run after merge by a person with a database. Nothing in this record claims otherwise.

## File map

```
Create:
  tests/check-gac-s10b2a-rule-columns.js - the story's tests (53 numbered tests T1 to T53 plus N1 to N3; T54 stays reserved and is not written)
  artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s10b2a-plan.md - this plan
  artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s10b2a-implementation-review.md - the independent review record
Edit:
  src/web-ui/modules/gate-check-results.js - migration (four ADD COLUMN IF NOT EXISTS, then the second index), COLUMNS (fifteen), buildRows, pgStore.latestRuleFileHash, default _store, exported latestRuleFileHash, runAndRecord passes productId and rules into buildRows
  src/web-ui/routes/journey.js - one existing line gains `productId: journey.productId || null` (no line moves, so no cited line in governance/check-list.json moves)
  src/web-ui/adapters/fake-test-db.js - insert branch (fifteen parameters, undefined stored as null), select prefix (fifteen columns), the new latest-hash query branch
  tests/check-gac-s4-web-check-results.js - one allow-list word (see decisions)
Read only: tenant-rules.js, platform-floors.js, server.js (not edited), governance/check-list.json (no change needed, checked with scripts/check-gate-list.js).
```

## Tasks

1. Write the failing tests first and run them (the red run is recorded below).
2. The recording task (`gate-check-results.js`): `COLUMNS` to fifteen, `buildRows` writes `product_id` from the new `productId` argument and the other three from `rules`, `runAndRecord` hands `productId` and `rules` to `buildRows`. `appliedToVerdict` is read in `buildRows`, which runs after the validator call, so it sees the value `settingsForGate` set.
3. The migration task: four `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` after the `CREATE TABLE`, then the existing index and the new `gate_check_results_tenant_product` index. No `DEFAULT`, no `NOT NULL`, no update, delete, drop or truncate.
4. The store method task (separate from the recording task): `pgStore.latestRuleFileHash` with the exact statement from the story, converting the driver's date value to an ISO 8601 string; the default `_store` gets `latestRuleFileHash: _unwired` (which throws); the exported `latestRuleFileHash` throws the unwired error when the wired store lacks the method and otherwise returns the store's answer.
5. The fake database task (separate): insert branch reads fifteen parameters per row and stores `undefined` as `null`; the select prefix lists the fifteen columns; a new branch for the upper case prefix of the latest-hash statement (tenant and product filter, newest `recorded_at` first).
6. The `journey.js` task: pass `productId` at the one `runAndRecord` call (about line 2880), on an existing line so no cited line moves.
7. Re-run the story file, the neighbouring suites, `check-gate-list.js` and the fixture usage check.
8. Independent review with mutation checks; fix findings; re-run surviving mutations against any new tests.

## Red run (tests written first, source untouched)

`node tests/check-gac-s10b2a-rule-columns.js` before any source edit: 12 passed, 44 failed. Failing: T1, T2, T4, T7 to T42, T47, T53, N1, N2, N3. Guards that passed red as the definition of ready expects (existing behaviour or checks that must stay true): T3 (the migration repeats safely), T5 (no update or delete), T6 (wiring runs the migration), T43 and T44 (a refusal saves no row), T45 and T46 (the refusal sentence and the Not recorded notice stay separate), T48 to T52 (the check list and hygiene).

## Green run

After the edits: 56 passed, 0 failed (53 numbered tests and N1 to N3); after the independent review two tests were added (T55, T56, killing two surviving mutations), giving 58 passed, 0 failed. The neighbouring suites pass: gac-s4 76, gac-s1 56, gac-s10c2 53, gac-s10b1c1 69, gac-s10a2 96, gac-s10b1a 56, gac-s10b1c2 33, gac-s10c1a 58, and `scripts/check-gate-list.js` reports 124 entries matching the sources.

## Decisions made while building (not stated in the story)

- A call to `runAndRecord` with no `rules` (the owner's item A2, a later change) is left exactly as it was and has no test: the three rule columns and `applied_settings` are null, and `product_id` is still the argument. T54 stays reserved.
- A rejection for the setting `note` is recorded with `given: null`: the interpreter's own `given` for a rejected note is a cut of the note text, and the note is never stored.
- Every rejection's `given` text is also cut to 100 code points on recording, and `floor` and `given` are `null` rather than missing when the interpreter gave none, so the stored rejection always has the four fields `setting`, `given`, `floor`, `reason`.
- `noticeKinds` keeps one entry per notice in the resolver's order (the platform's notices first), not de-duplicated.
- `tests/check-gac-s4-web-check-results.js` has one test that lists the statements the store may issue besides `SELECT` and `INSERT`; the migration now issues `ALTER`, so the allow-list `w !== 'SELECT' && w !== 'CREATE'` gained `&& w !== 'ALTER'`. The assertion that no `UPDATE` or `DELETE` is ever issued is untouched and the assertion that the only other write is `INSERT` still holds. No other change to that file. This is a one-word allow-list change that the contract did not list.
- `governance/check-list.json` needed no edit: the one `journey.js` edit is on an existing line and `gate-check-results.js` is not cited there. `scripts/check-gate-list.js` and tests T48 to T51 prove it.
- The product id is passed as `journey.productId || null`, the same value the gate confirm already hands the rules resolver.
- `server.js` is not edited (contract); the wiring runs through `wireGateCheckResults`.
