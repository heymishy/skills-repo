## Story: Make runAndRecord refuse to run when a checked stage is given no rules

**Story ID:** gac-s21
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

This story replaces the placeholder of the same id. It is edited in place (the first build group kept no superseded copies; the placeholder text is in git history). The descriptive name the owner used on 2026-12-19 is `gac-s10-runandrecord-requires-rules`; the repository's `gac-sNN` convention gives the id.

## User Story

As a **sceptical lead engineer**,
I want **`runAndRecord` to refuse to run when a checked stage is given no rules**,
So that **a recorded row can never carry empty rule file columns that look like rows from before rule files existed**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability)
**How:** Today a caller that forgets the `rules` argument saves rows whose rule file state, hash and settings columns are all null, which reads as "recorded before rule files existed" and hides that the organisation's rules were never consulted. Refusing the call makes that mistake loud at the first run instead of silent in the audit trail.

## Decision this story builds

The owner approved item A2 of `reference/gac-s10-group2-owner-confirmations.md` on 2026-12-19 ("Yes" to the question that approved every recommendation in the file): `runAndRecord` (in `src/web-ui/modules/gate-check-results.js`, merged in gac-s4 and extended by gac-s10b2a) throws when called without `rules` for a checked stage. Merged gac-s10b2a deliberately left the current behaviour alone and wrote no test for it (its test T54 was reserved); this story builds the decision and the tests, in a new test file. It changes merged code and one merged test, listed below.

## Architecture Constraints

- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`): this story interprets nothing and reads no rule value. It checks only that the `rules` argument is an object.
- **The checked stages** are the five keys of `STAGE_GATES` in `gate-check-results.js`: `discovery`, `benefit-metric`, `definition`, `test-plan` and `definition-of-ready`. Every other ordinary stage name is unchecked (a name that happens to be a built-in property of every object is not an ordinary stage name: the lookup is a plain property read, such names never come from the allow-listed skill names, and they are out of scope and untested). `runAndRecord` already returns `{ ran: false }` for an unchecked stage before it does anything else; that stays the first statement.
- **Where the check sits.** `runAndRecord` is an `async` function, so "throws" means the returned promise rejects. The check is the second step: after the unchecked-stage return and before the test-mode skip for an unwired store, before any validator call, before the mode is read and before any save. It is placed before the test-mode skip so that the one environment where an unwired store is tolerated cannot hide a missing argument (owner item E3).
- **What counts as missing.** `rules` is missing when it is not a non-null, non-array object: `undefined` (absent or present), `null`, a string, a number, a boolean, or an array. Any object is accepted, whatever its fields; the shape of the resolved rules object is the resolver's responsibility (owner item E2). The `rules` object the journey handler passes is the one the resolver built (`tenant-rules.js` `build()`), always an object.
- **The error.** A plain `Error` with exactly the message `runAndRecord needs rules for a checked stage: pass the resolved rules object from resolveTenantRules.`, no extra properties, and no value from the call interpolated into it. The message is fixed text, so it can never carry rule file text, a token, a path, a tenant or a person's name (owner item E4). It is distinct from the existing `Adapter not wired: gateCheckResultsStore` error, so a test can tell them apart.
- **Real callers, established by search and by running the six merged test files that touch `runAndRecord` with a recording wrapper on 2026-12-21.** The only production caller is `handlePostGateConfirm` in `src/web-ui/routes/journey.js` (about line 2885; the board relay in `routes/products.js` calls that handler and has no call of its own). It passes `rules: _ruleRead.rules`, where `_readRulesForJourney` returns `rules: undefined` only for a stage outside `STAGE_GATES` (which `runAndRecord` returns from before the new check) and otherwise the resolver's answer. `resolveTenantRules` returns an object in every state (`not-read-test-mode`, `no-product`, `no-repository`, `no-file`, `file`, `malformed`, `unreadable`), and the handler's own catch turns a resolver that throws into `{ state: 'unreadable', class: 'lookup-failed' }`, which is refused before `runAndRecord`. So no real state reaches the new check. In the recorded test runs every call for a checked stage passed an object (about 1,400 calls), except one: the direct call in the `H1` test of `tests/check-gac-s4-web-check-results.js`, listed below.
- **What a throw would do if one ever happened.** The handler has no catch around `runAndRecord`. The stage is already recorded complete and its artefact committed by then, so a throw stops the move on, saves nothing and reaches the server's router catch, which answers HTTP 500 `Internal Server Error` as plain text (message not shown to the person) and reports the error. The board relay's call to the handler is not wrapped either, so the same applies there. This story leaves the handler as it is (owner item E1 gives the alternative of turning a resolver answer that is not an object into the existing `lookup-failed` refusal). AC15 pins the chosen behaviour.
- **Left exactly as it is:** `buildRows` and `ruleColumns` (a direct caller of `buildRows` without `rules` still gets null rule columns; the tests of gac-s4 use that), `settingsForGate`, `THRESHOLD_GATES`, `STAGE_GATES`, the migration, `COLUMNS`, the store, the modes reading, `renderGateNotice` and every other export, `routes/journey.js`, `routes/products.js`, `governance/check-list.json` and the fake database.
- **Merged tests affected (listed contract changes).** Exactly one existing test changes: `tests/check-gac-s4-web-check-results.js`, the test named `H1 outside test mode an unwired store is never skipped: the person is told, and the log names the adapter`, whose direct call `results().runAndRecord({ stage: 'discovery', absPath: ..., repoRoot: tmpRoot, validate: validate(), tenantId: 't1', featureSlug: 'feat', actor: 'alice' })` gains one argument, `rules` (an object of state `no-product`, for example `{ state: 'no-product', hash: 'none', settings: null, notices: [] }`); its assertions (`direct.recorded === false` and `saveError` naming the unwired adapter) do not change. Five more merged files call `runAndRecord` through the handler or directly with `rules` always supplied and are re-run unchanged: `tests/check-gac-s10b1c1-confirm-refusal.js`, `tests/check-gac-s10b1c2-relay-wiring.js`, `tests/check-gac-s10b2a-rule-columns.js`, `tests/check-gac-s10c1a-web-thresholds.js` and `tests/check-gac-s10c2-web-modes.js`. The reserved test T54 of gac-s10b2a is realised by this story's new test file, not by editing `tests/check-gac-s10b2a-rule-columns.js`.
- **Test file.** One new plain Node test file, `tests/check-gac-s21-run-and-record-requires-rules.js`, builds its handler requests with `journeyFixture` from `tests/helpers/journey-fixture.js`, reads live source (never a frozen copy of a file other stories edit), tolerates CRLF line endings and runs alone in well under 30 seconds (the suite runner stops a file after 120 seconds).
- **Touchpoints.** `src/web-ui/modules/gate-check-results.js` (edit: the check, and the comment above `runAndRecord`, which today says it never throws for a failed save and now also says it rejects without rules), `tests/check-gac-s4-web-check-results.js` (edit: one argument), `tests/check-gac-s21-run-and-record-requires-rules.js` (new). Read and run unchanged: the five files above, `tests/check-gac-s1-check-list.js`, `scripts/check-gate-list.js`, `tests/check-gac-s10a2-platform-floors-and-validator-settings.js`, `tests/check-gac-s10b2b2-refresh-link-and-memo.js` and `tests/check-gac-s10c4a-gates-settings.js`, `tests/fixtures/gac-s10a-generate-old-verdicts.js` and `src/web-ui/routes/gates.js` (they load the module; not edited).
- Product constraint 5 (results append-only): this story only adds a refusal before any write; nothing is updated or deleted.

## Dependencies

- **Upstream:** gac-s10b2a (merged; it added the rule columns and left this behaviour for this story); gac-s10b1c1 and gac-s10c2 (merged; they put `rules` and the mode into the call)
- **Downstream:** none

## Acceptance Criteria

**AC1:** Given each of the five checked stages (`discovery`, `benefit-metric`, `definition`, `test-plan`, `definition-of-ready`; one row per stage, each its own test) and a call with no `rules` property, When `runAndRecord` is called, Then the returned promise rejects with a plain `Error` (its constructor is `Error`) whose message is exactly `runAndRecord needs rules for a checked stage: pass the resolved rules object from resolveTenantRules.`

**AC2:** Given a checked stage and `rules` set to each of `undefined`, `null`, the string `file`, the number 42, `true`, an empty array and a non-empty array (one row per value, each its own test), When `runAndRecord` is called, Then the promise rejects with that same error.

**AC3:** Given a checked stage and no `rules`, When `runAndRecord` is called, Then the validator is never called.

**AC4:** Given a checked stage and no `rules` and a store wired, When `runAndRecord` is called, Then nothing is saved: the store's insert is never called and the table holds no row.

**AC5:** Given a freshly loaded copy of the module (the require cache entry cleared, as `tests/check-gac-s4-web-check-results.js` does with `dropResults()`, so no store is wired) and `NODE_ENV=test` (the one environment where an unwired store is otherwise skipped with `{ ran: false }`), a checked stage and no `rules`, When `runAndRecord` is called, Then the promise rejects with the same error and does not resolve `{ ran: false }`.

**AC6:** Given a freshly loaded copy of the module with no store wired, `NODE_ENV=production` (restored in a `finally`), a checked stage and no `rules`, When `runAndRecord` is called, Then the promise rejects with the same error (not the `Adapter not wired` text) and no `console.error` call begins `[gac-s4] saving check results failed`.

**AC7:** Given a call with no `rules` whose `absPath`, `tenantId`, `featureSlug`, `actor` and `storyId` each hold a distinctive marker text, When `runAndRecord` is called, Then the error's message is the fixed message, contains none of the markers, and the error has no enumerable properties.

**AC8:** Given each of the unchecked stages `ideate`, `design`, `review` and a name that is in no list (one row each) and no `rules`, When `runAndRecord` is called, Then it resolves `{ ran: false }`, calls no validator and saves nothing.

**AC9:** Given a checked stage and a `rules` object of each state (`file`, `no-file`, `no-repository`, `no-product`, `not-read-test-mode`; one row each), When `runAndRecord` is called, Then it records its rows (each state its own test): `ran` is true, `recorded` is true and every row's `rule_file_state` is that state. (Regression guard: passes today.)

**AC10:** Given the journey handler in test mode with no reader wired and no product, When each of the five checked stages is confirmed (one row per stage), Then the handler passes an object as `rules`, the response is HTTP 303 with a non-empty `Location` header that is not the notice page (it does not end in `/gate-notice`) and no `X-Gate-Check-Notice` header, and the stage's rows are saved with `rule_file_state` `not-read-test-mode`. (Regression guard: passes today.)

**AC11:** Given the journey handler with a reader double, When a stage is confirmed for a journey with no product, for a product with no repository, for a product whose file is readable and for a product whose reader answers no file (one row each), Then each response is HTTP 303 with a `Location` header and each saves its rows with `rule_file_state` `no-product`, `no-repository`, `file` and `no-file` respectively. (Regression guard: passes today.)

**AC12:** Given a rule file that cannot be read, one that is malformed and a product of another organisation (one row each), When a checked stage is confirmed, Then `runAndRecord` is not called, the status is 502 for the unreadable file (the class `repository-not-visible`), 422 for the malformed file and 404 for the other organisation's product, the body's `error` is `rule-file-unreadable`, `rule-file-malformed` and the wording table's tenant-mismatch value respectively, and no row is saved. (Regression guard: passes today.)

**AC13:** Given the board's Advance relay at a checked stage in test mode, When it is pressed, Then the board's answer has `advanced: true` and the `stage` it advanced to, and the stage's rows are saved. (Regression guard: passes today.)

**AC14:** Given the journey handler at an unchecked stage (`review`; a stage with no rule checks), When it is confirmed, Then the response is HTTP 303 with the `Location` header of the next stage, no row is saved and nothing is thrown. (Regression guard: passes today.)

**AC15:** Given `resolveTenantRules` replaced on the module (as `tests/check-gac-s10c2-web-modes.js` does) by one that answers `undefined` for a checked stage, a state no real path produces, When the handler runs, Then its promise rejects with the same error, no row is saved and no status line has been written to the response. (Pins E1's recommended behaviour: if the owner chooses the alternative, this criterion is replaced by one asking for the `lookup-failed` refusal.)

**AC16:** Given a direct call of `buildRows` with no `rules` and a product id, When it runs, Then the rows carry that product id and null in the other three rule columns, as before. (Regression guard: passes today; the lenient branch is deliberately left for direct row builders.)

**AC17:** (Regression guard: passes today, since an extra argument is ignored.) Given `tests/check-gac-s4-web-check-results.js` with the one argument added to its `H1` test, When it runs, Then every one of its tests passes, including `H1`, which still asserts that the direct call is not recorded and names the unwired adapter.

**AC18:** (Regression guard: passes today.) Given the five other merged test files named under Touchpoints, unchanged, `node scripts/check-gate-list.js`, and every other test file that drives the gate confirm handler (every file under `tests/` containing `gate-confirm` or `handlePostGateConfirm`, found by search at build time and run alone, never through the full suite in a worktree), When they run after the change, Then each passes; any that fails is compared with a run on current master before it is blamed on this change.

**AC19:** Given every checked stage called both with and without `rules` (the rules a resolver-shaped object with a `state` string) against one database, When all calls have finished, Then no stored row has a null `rule_file_state` or a null `applied_settings`. (The audit property this story exists for.)

**AC20:** Given a checked stage and `rules` that is an empty object `{}` (accepted by design, owner item E2), When `runAndRecord` is called, Then it records its rows with `rule_file_state` null, `rule_file_hash` `none` and a non-null `applied_settings`, as today. (Regression guard: passes today; it pins what the lenient reading of "an object" means so a later change is deliberate.)

## Out of Scope

- Any change to `routes/journey.js`, `routes/products.js`, the fake database, `governance/check-list.json`, `settingsForGate`, `THRESHOLD_GATES`, the migration or any column (rows already stored are never touched).
- Checking the fields of `rules` (a `{}` object is accepted: owner item E2) or removing the null branch of `ruleColumns` (a possible later clean-up once `buildRows` has no caller without `rules`).
- Turning a resolver answer that is not an object into a refusal for the person (owner item E1, alternative).
- The command line and continuous integration (they do not call `runAndRecord`).

## NFRs

- **Performance:** None. One type check before any work.
- **Security:** The message is fixed text: it never carries rule file text, a token, a path, a tenant or a person's name (AC7). No new logging.
- **Accessibility:** Not applicable: no screen. (A throw reaches the person only as the router's existing plain 500 page, and only in a state no real path reaches.)
- **Audit:** After this story `runAndRecord` can no longer write a row whose rule file state, hash and settings are all null (AC19).

## Complexity Rating

**Rating:** 1
**Reason:** About six lines in one module and one argument in one merged test, on code read in full. Most of the story is the proof that no real path is hurt (AC9 to AC15).
**Scope stability:** Stable
**Sizing:** 20 criteria and about 50 tests, one build. Not split: every criterion concerns the one check and its proof.

## Review findings answered

Run 1 (`review/gac-s21-review-1.md`): 1-M1 ("same as before" unassertable): AC10 to AC14 now name the status, header and body values. 1-M2 (inherited property names are not ordinary stage names): stated and left out of scope in the checked stages bullet. 1-M3 (`{}` has no AC): AC20, and AC19 now says a resolver-shaped object. 1-M4 (how to unwire the store, the log line): AC5 and AC6. 1-M5 (proof limited to six files): AC18 now includes every file that drives the gate confirm handler, run alone. 1-L1: cross-reference corrected to AC15. 1-L2, 1-L3: AC1 and AC2. 1-L4: AC17 and AC18 labelled. 1-L5: AC15 names the stub technique. 1-L6: touchpoints. 1-L7: each row is its own test (AC1, AC2, AC9).
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
