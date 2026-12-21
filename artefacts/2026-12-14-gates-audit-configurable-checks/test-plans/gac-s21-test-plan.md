## Test Plan: Make runAndRecord refuse to run when a checked stage is given no rules

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s21.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-21
**Review status:** PASS, run 1 (`review/gac-s21-review-1.md`; 0 HIGH). Its 5 MEDIUM findings (1-M1 to 1-M5) and 7 LOW findings were applied to the story and are answered in its "Review findings answered" section.

Tests are specifications written before the code; each is expected to fail until the story is built, except where marked as a regression guard (passes today) or a control. Abbreviations used here: AC (acceptance criterion), NFR (non-functional requirement), HTTP (hypertext transfer protocol), CRLF (the Windows carriage return and line feed line ending), LF (the line feed line ending), DoR (definition of ready), DB (database).

**Proposed test file (one new):** `tests/check-gac-s21-run-and-record-requires-rules.js`. Plain Node, built-in `assert`, a local `test(name, fn)` collector, `process.env.NODE_ENV = 'test'` set at the top and restored in a `finally` wherever a test changes it. It builds every handler request with `journeyFixture` from `tests/helpers/journey-fixture.js` (so `node scripts/check-journey-fixture-usage.js tests/check-gac-s21-run-and-record-requires-rules.js` passes: it must `require` the fixture and hand-roll no request). It writes only to an operating system temporary folder and never into `tests/` or `tests/fixtures/`.

**Existing test edited by the build (listed contract change, AC17):** `tests/check-gac-s4-web-check-results.js`, the test `H1 outside test mode an unwired store is never skipped: the person is told, and the log names the adapter`: its direct `results().runAndRecord({...})` call (about line 515) gains one property, `rules: { state: 'no-product', hash: 'none', settings: null, notices: [] }`. Its assertions do not change. Nothing else in any merged test file changes.

**Existing tests that must be run (alone, never through the full suite in a worktree because tests there run git commands):** `tests/check-gac-s4-web-check-results.js` (edited), `tests/check-gac-s10b1c1-confirm-refusal.js`, `tests/check-gac-s10b1c2-relay-wiring.js`, `tests/check-gac-s10b2a-rule-columns.js` (about 27 seconds alone), `tests/check-gac-s10c1a-web-thresholds.js`, `tests/check-gac-s10c2-web-modes.js`, `tests/check-gac-s1-check-list.js`, `tests/check-gac-s10a2-platform-floors-and-validator-settings.js`, `tests/check-gac-s10b2b2-refresh-link-and-memo.js`, `tests/check-gac-s10c4a-gates-settings.js`, `node scripts/check-gate-list.js`, and every other file under `tests/` containing `gate-confirm` or `handlePostGateConfirm` (about 67 files today; list them with `grep -rl` at build time). A failure in a file this story did not touch is first compared with a run on current master (known flakes are recorded in the repository's notes) before it is blamed on this change.

**Rules that shape every test here:** (1) Tests read live source and never freeze a copy of a file other stories edit, so they pass on a merge with current master. (2) Any text read from a source or artefact file is normalised from CRLF to LF before it is matched (the checkout on Windows may use CRLF). (3) The file must run alone in well under 30 seconds (the suite runner stops a file after 120 seconds): the unit tests take milliseconds, the handler tests reuse one fresh `journey.js` load per group, and the only child processes are the three hygiene tests (T44 to T46, about 5 seconds together); the builder measures the file alone and, if it is over about 20 seconds, trims the handler groups before anything else. (4) Table rows are separate tests so a failure names its row.

**Proposed fixture files:** none committed. Everything is built at run time: the validator spy, the in-memory database `createFakeTestDb()`, the rules objects (a helper `rulesOf(state)` returning `{ state, class: null, reason: null, hash: 'none', schemaVersion: null, settings: null, floors: <loaded platform floors>, rejections: [], notRecognised: [], notices: [], note: null, readAt: null, appliedToVerdict: false }`), and the handler set-up copied in shape from `tests/check-gac-s10c2-web-modes.js` (a temporary root; spies installed on the module exports before `journey.js` is required; reader and product-lookup doubles).

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Each checked stage, no `rules` property: rejects with a plain `Error` and the exact message | 5 (T1 to T5) | - | - | - | - | green |
| AC2 | `rules` of `undefined`, `null`, a string, 42, `true`, `[]` and `['x']`: rejects with the same error | 7 (T6 to T12) | - | - | - | - | green |
| AC3 | No `rules`: the validator is never called (all five stages) | 1 (T13) | - | - | - | - | green |
| AC4 | No `rules`, store wired: store insert never called, no row in the table | 1 (T14) | - | - | - | - | green |
| AC5 | Fresh module, no store, `NODE_ENV=test`: rejects, does not resolve `{ ran: false }` | 1 (T15) | - | - | - | - | green |
| AC6 | Fresh module, no store, `NODE_ENV=production`: rejects with the same error, no `[gac-s4] saving check results failed` log line | 1 (T16) | - | - | - | - | green |
| AC7 | Markers in `absPath`, `tenantId`, `featureSlug`, `actor`, `storyId`: message fixed, no marker in it, no enumerable properties | 1 (T17) | - | - | - | - | green |
| AC8 | `ideate`, `design`, `review` and a name in no list, no `rules`: resolves `{ ran: false }`, no validator call, nothing saved | 4 (T18 to T21) | - | - | - | Regression guard: passes today | green |
| AC9 | Checked stage with each of five states of `rules`: records rows with that `rule_file_state` | 5 (T22 to T26) | - | - | - | Regression guard: passes today | green |
| AC10 | Handler, test mode, no reader, no product, each checked stage: object rules, HTTP 303, non-notice `Location`, no notice header, rows with `not-read-test-mode` | - | 5 (T27 to T31) | - | - | Regression guard: passes today | green |
| AC11 | Handler with reader doubles: no product, no repository, readable file, no file: HTTP 303 and rows with the four states | - | 4 (T32 to T35) | - | - | Regression guard: passes today | green |
| AC12 | Unreadable (502), malformed (422), other organisation (404): `runAndRecord` not called, body `error`, no row | - | 3 (T36 to T38) | - | - | Regression guard: passes today | green |
| AC13 | Board Advance relay at a checked stage: `advanced: true`, the `stage`, rows saved | - | 1 (T39) | - | - | Regression guard: passes today | green |
| AC14 | Handler at an unchecked stage (`review`): HTTP 303 with the next stage's `Location`, no row, no throw | - | 1 (T40) | - | - | Regression guard: passes today | green |
| AC15 | Resolver stub answering `undefined`: handler promise rejects with the error, no row, nothing written to the response | - | 2 (T41, T42) | - | - | Pins owner item E1's recommendation | green |
| AC16 | Direct `buildRows` without `rules`: product id kept, other three rule columns null | 1 (T43) | - | - | - | Regression guard: passes today | green |
| AC17 | `tests/check-gac-s4-web-check-results.js` with its one added argument passes in full | - | - | - | - | Hygiene: run as a child process | green |
| AC18 | The five other merged files, `scripts/check-gate-list.js` and every file driving the handler pass | - | - | - | 1 (verification script scenario 6) | Too slow for one file: run alone, listed above | yellow |
| AC19 | Both with and without `rules` for every checked stage on one database: no stored row has null `rule_file_state` or null `applied_settings` | 1 (T47) | - | - | - | - | green |
| AC20 | `rules` of `{}`: rows with `rule_file_state` null, hash `none`, `applied_settings` non-null | 1 (T48) | - | - | - | Regression guard: passes today | green |
| NFR | Security: fixed message (T17). Audit: T47. Performance and accessibility: not applicable | - | - | - | - | - | green |

AC17 and AC18 are exercised by hygiene tests T44 to T46 (AC17 by T46; the gate list part of AC18 by T44; the fixture hygiene rule of the review skill by T45) and by the verification script. Test counts by kind: 29 unit (T1 to T26, T43, T47, T48), 16 integration (T27 to T42, through the real handler), 3 hygiene (T44 to T46, child processes): 48 numbered tests, no end-to-end tests.

---

## The numbered tests

**Unit tests: `runAndRecord` called directly (fresh module for T15 and T16; otherwise the shared module with `wireGateCheckResults(createFakeTestDb())`). The validator is a spy returning four passing checks.**

- T1 to T5 (AC1): for `discovery`, `benefit-metric`, `definition`, `test-plan`, `definition-of-ready`, with no `rules` property, `await assert.rejects(...)` with an error whose `constructor === Error` and whose message equals exactly `runAndRecord needs rules for a checked stage: pass the resolved rules object from resolveTenantRules.`
- T6 to T12 (AC2): for `discovery`, `rules` of `undefined` (property present), `null`, `'file'`, `42`, `true`, `[]`, `['x']`; each rejects with the same error.
- T13 (AC3): across the five stages, the validator spy's call count stays 0.
- T14 (AC4): with a recording store (`insert` counts calls) wired, after a rejected call the count is 0, and `readResults` on the fake DB returns no rows.
- T15 (AC5): `delete require.cache[require.resolve(RESULTS_PATH)]`, load a fresh copy (no store wired), `NODE_ENV=test`; the call rejects with the error and does not resolve `{ ran: false }` (control: the same fresh copy with `rules` supplied resolves `{ ran: false }`, which proves the test-mode skip is still there for a call that has rules).
- T16 (AC6): fresh copy, `NODE_ENV=production` (restored in `finally`), `console.error` replaced by a recorder: the call rejects with the error, and no recorded line begins `[gac-s4] saving check results failed` and none contains `Adapter not wired`.
- T17 (AC7): arguments `absPath`, `tenantId`, `featureSlug`, `actor`, `storyId` each set to a distinctive marker (for example `MARK-ABS-9f3`, `MARK-TEN-9f3`, a token-shaped `ghp_MARK9f3`); the rejection's message equals the fixed message, contains none of the markers, `Object.keys(err)` is empty and `JSON.stringify(err)` is `{}`.
- T18 to T21 (AC8): stage `ideate`, `design`, `review`, `not-a-stage` with no `rules`: resolves deep-equal `{ ran: false }`, validator spy count 0, `readResults` empty.
- T22 to T26 (AC9): `rulesOf(state)` for `file`, `no-file`, `no-repository`, `no-product`, `not-read-test-mode` (for `file` the object carries a hash string): the outcome has `ran` true and `recorded` true and every stored row's `rule_file_state` equals the state.
- T43 (AC16): `buildRows({ checks: [{ name: 'a', result: 'pass' }], mode: 'warn', tenantId: 't1', featureSlug: 'f', stage: 'discovery', actor: 'a', productId: 'p1' })`: the row has `product_id` `p1` and `rule_file_hash`, `rule_file_state` and `applied_settings` strictly `null`.
- T47 (AC19, the audit property): for every checked stage, call once with `rulesOf('no-file')` and once without `rules` (the second rejects and is caught); then every stored row has a non-null `rule_file_state` and a non-null `applied_settings`, and the number of rows equals the number of calls that had rules times the validator's check count.
- T48 (AC20): `rules` is `{}` for `discovery`: `recorded` true; every row's `rule_file_state` is null, `rule_file_hash` is `none` and `applied_settings` is a non-null string.

**Integration tests: the real `handlePostGateConfirm`, the real resolver and validator, the fake DB, with doubles only at the reader and product-lookup seams (same set-up shape as gac-s10c2). A spy wraps `runAndRecord` and `resolveTenantRules` and is installed before `journey.js` is required. Each test confirms one stage with a passing artefact.**

- T27 to T31 (AC10): test mode, no reader wired, journey with no product, one test per checked stage (passing artefact for each; the artefacts are built as in `tests/check-gac-s4-web-check-results.js`): the spy saw one call whose `args.rules` is an object; `res` status 303; `Location` is a non-empty string not ending `/gate-notice`; no `X-Gate-Check-Notice` header; the stage's rows exist with `rule_file_state` `not-read-test-mode`.
- T32 (AC11): reader wired, journey without a product: 303 with a `Location`, rows with `no-product`.
- T33 (AC11): product whose lookup row has no repository: 303, rows with `no-repository`.
- T34 (AC11): product with a readable valid file (text from the reader double): 303, rows with `file` and a hash string.
- T35 (AC11): product whose reader answers `{ outcome: 'no-file' }`: 303, rows with `no-file`.
- T36 (AC12): reader answers unreadable class `repository-not-visible`: status 502, body `error` `rule-file-unreadable`, spy shows `runAndRecord` not called, zero rows.
- T37 (AC12): reader returns a malformed file: status 422, `error` `rule-file-malformed`, not called, zero rows.
- T38 (AC12): the journey's tenant differs from the session's (the other organisation): status 404, body `error` equals the value the existing refusal gives for `tenant-mismatch` (read it from the response and compare it with the wording table's class name in `detail`), not called, zero rows.
- T39 (AC13): the board Advance relay (`products.js`, set up in the shape of `tests/check-gac-s10b1c2-relay-wiring.js`) at `discovery` in test mode: the answer has `advanced: true` and `stage` equal to the stage advanced to; the stage's rows exist. This is the heaviest handler test; if the file runs long, it is the first to be measured.
- T40 (AC14): confirm at stage `review` (no rule checks): status 303 with the next stage's `Location`, zero rows, no throw; the spy's call for it has `args.rules` undefined and its outcome is `{ ran: false }`.
- T41 (AC15): `tenantRules.resolveTenantRules` replaced by `async () => undefined`, confirm at `discovery`: the handler promise rejects with the fixed error; zero rows; the response mock's `writeHead` was never called (nothing has been written to the response). The replacement is undone in a `finally`.
- T42 (AC15, control): the same set-up with the resolver restored (the unreplaced resolver) completes with 303, so T41 proves the stub and not the set-up.

**Hygiene tests (child processes):**

- T44 (AC18): `node scripts/check-gate-list.js` exits 0.
- T45 (review Category F): `node scripts/check-journey-fixture-usage.js tests/check-gac-s21-run-and-record-requires-rules.js` exits 0.
- T46 (AC17): `node tests/check-gac-s4-web-check-results.js` exits 0 (its test names are not compared). It also reads the file text (CRLF normalised) and asserts the `H1` test's direct call contains the property `rules:`; this reads the live file and freezes nothing.

---

### How a deliberately broken implementation is caught

| AC | Broken implementation | Test that fails |
|----|----------------------|-----------------|
| AC1 | No check at all (today's code) | T1 to T5 resolve instead of rejecting |
| AC1 | The error is a `TypeError`, a string, or has a different message | T1 to T5 compare the constructor and the exact message |
| AC2 | Only `undefined` is refused (a falsy test), so `null` passes but `'file'`, `42`, `true`, `[]` slip through, or a truthy-only test lets `[]` through | T7 to T12 |
| AC3 | The check sits after the validator call | T13 sees the spy called |
| AC4 | The check sits after the save, or catches the error and saves anyway | T14 and T47 |
| AC5 | The check sits after the test-mode skip | T15 resolves `{ ran: false }` |
| AC6 | The check is swallowed into the existing save-error path (the person is told "Not recorded" and a log line is written) | T16 sees the log line and the wrong message |
| AC7 | The message interpolates the stage, the tenant, the path or the actor | T17 finds a marker |
| AC8 | The check sits before the unchecked-stage return | T18 to T21 reject |
| AC9 | The check also refuses valid objects, for example by testing `rules.state` against a short list | T22 to T26 |
| AC10 to AC11 | The handler passes `undefined` in a state the story did not foresee | T27 to T35 reject |
| AC12 | A refusal now reaches `runAndRecord` | T36 to T38 see a call |
| AC13 | The relay's path loses `rules` | T39 |
| AC14 | The check sits before the unchecked-stage return in a way the handler reaches | T40 rejects |
| AC15 | The handler catches the error and carries on, saving a row without rules, or writes a status line first | T41 |
| AC16 | `buildRows` is changed to throw or to fill the columns | T43 |
| AC17 | The `H1` call is left unchanged | T46 fails on the missing `rules:` and the child run fails (the call now rejects) |
| AC19 | A path still writes a null-state row | T47 |
| AC20 | `{}` is refused | T48 (and the story's E2 answer would change) |

---

## Coverage gaps

No criterion is left without an automated test or an explicit run instruction. No criterion depends on browser layout, so none carries the CSS-layout-dependent gap type (rule B2 of CLAUDE.md: not applicable).

| Gap | AC | Gap type | Reason | Handling |
|-----|----|----------|--------|----------|
| The other merged files and every file driving the gate confirm handler | AC18 | External-dependency (runtime) | They take too long to run inside the new file (gac-s10b2a alone is about 27 seconds) | Run alone before the pull request, listed above and in the verification script (scenario 6); the DoR contract names them |
| What the person sees if the error ever escaped | AC15 | Untestable-by-nature without the whole server | The router's catch (`createApp` in `server.js`) answers a plain 500; loading `server.js` twice in one process is unsafe | T41 asserts the handler rejects and writes nothing; the router behaviour is existing code, stated in the story and not re-tested here |
| Stage names that are built-in properties of every object | AC1, AC8 | Out of scope (story, finding 1-M2) | The lookup is a plain property read and those names never come from the allow-listed skill names | Not tested; recorded in the story |

---

## Test Data Strategy

**Source:** Synthetic: artefacts built per test in a temporary folder (the constants of `tests/check-gac-s4-web-check-results.js` and `tests/check-gac-s10c2-web-modes.js` are the pattern: passing and failing text for each checked stage), the in-memory `createFakeTestDb()`, a validator spy, reader and product-lookup doubles.
**PCI/sensitivity in scope:** No
**Availability:** Available now (every upstream story is merged)
**Owner:** Self-contained

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1 to AC9, AC16, AC19, AC20 | Validator spy, `rulesOf(state)`, fake DB | Synthetic | None | The marker strings in T17 are invented text |
| AC10 to AC15 | Journeys, tenant and product rows, reader doubles, passing artefacts | Synthetic | None | Token strings are canaries like `tok-TOKEN-CANARY`, never real |
| AC17, AC18 | The repository's own test files | Repository files | None | Read and run only |

### PCI / sensitivity constraints

None.

---

## Environment and run notes

Run the file alone: `NODE_PATH="<repo>/node_modules" node tests/check-gac-s21-run-and-record-requires-rules.js`. It prints one `PASS` or `FAIL` line per test and a total. Expected before the build: the regression guards pass (T18 to T40, T42, T43, T48, and the child runs T44 and T45 once the file exists) and 20 fail (T1 to T17, T41, T46 and T47); the builder confirms that red set before coding. After the build: all 48 pass.
