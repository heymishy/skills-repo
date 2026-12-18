## Test Plan: Apply an organisation's stricter stage modes on the web

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c2.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-18
**Review status:** PASS, run 5 (`review/gac-s10c2-review-5.md`; 0 HIGH, 1 MEDIUM 5-M1 answered in the story, 3 LOW answered)

Tests are specifications written before the code; each is expected to fail until the story is built, except where marked as a regression guard or a control. Abbreviations used here: AC (acceptance criterion), NFR (non-functional requirement), HTTP (hypertext transfer protocol), JSON (JavaScript Object Notation), DoR (definition of ready), H4 (the definition-of-ready check on a blank Out of Scope section), CLI (command line), vm (the Node `vm` module, which runs the board's browser script outside a browser). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file as plain Node. **Proposed test file (one file for the story):** `tests/check-gac-s10c2-web-modes.js` (plain Node, built-in `assert`, same shape as `tests/check-gac-s4-web-check-results.js`, whose `confirm`, `boardAdvance`, `freshJourney` and artefact constants (`DISCOVERY_FAIL`, `BENEFIT_FAIL`, `STORY_BAD_SCOPE`, `PLAN_FAIL`, `DOR_HEADER`) the builder reuses). Because the file requires `src/web-ui/routes/journey.js`, it builds its requests with `journeyFixture` from `tests/helpers/journey-fixture.js` (Category F, `node scripts/check-journey-fixture-usage.js tests/check-gac-s10c2-web-modes.js`, test T50). No Playwright spec: the story names none and the board's alert is read through `vm`, the way gac-s10b1c2 does.

**Proposed fixture files:** none committed except those the test writes at run time into a temporary folder (modes files, rule files, artefacts); it reuses `tests/fixtures/gac-s10c-tenant-rules-raised.json` and the CLI story fixtures of gac-s10c1b (`tests/fixtures/gac-s10c1b/`) for the CLI regression guard.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Organisation `block` for discovery and a failing discovery: HTTP 422 `validation-failed` with mode `block` | — | 1 | — | — | — | 🟢 |
| AC2 | The same confirmation records the stage complete | — | 1 | — | — | — | 🟢 |
| AC3 | Two organisations, only one sets discovery to `block`: the other only warns and continues | — | 3 | — | — | — | 🟢 |
| AC4 | A file setting definition of ready to `warn`: still refused with 422, from the second call | — | 2 | — | — | — | 🟢 |
| AC5 | Platform and organisation mode rows give `block`, `warn`, `block` (three rows) | 3 | 3 | — | — | — | 🟢 |
| AC6 | Modes file missing or with one invalid stage value, five stages: 422, recorded mode `block`, body `mode: 'block'`, detail begins with the problem sentence (four stages) | — | 10 | — | — | Join of the problem sentence not given, see story edit 1 | 🟡 |
| AC7 | `readCheckModes` keeps the shape `{ modes, failedClosed, problem }` and its tests pass | — | 4 | — | — | Regression guard: passes today | 🟡 |
| AC8 | The recorded mode equals `outcome.mode` | — | 3 | — | — | — | 🟢 |
| AC9 | Board Advance at a `block` stage that fails: the board shows the 422 refusal as it shows others | — | 2 | — | — | — | 🟢 |
| AC10 | CLI regression guard: same failing story with organisation mode `warn` and `block` gives the same exit code and unchanged state | — | 2 | — | — | Regression guard: passes today | 🟡 |
| AC11 | No organisation file: each stage's mode equals the mode in `governance/check-modes.json` set through `setModesPath`, asserted against that file | — | 4 | — | — | — | 🟢 |
| AC12 | `check-gate-list.js` and the tests that run it pass with `governance/check-list.json` updated | — | 5 | — | — | Regression guard: partly passes today | 🟡 |
| AC13 | The 422 detail contains the "already recorded as complete" sentence | — | 1 | — | — | — | 🟢 |
| AC14 | The 422 body's `mode` and the recorded mode are the same value | — | 2 | — | — | — | 🟢 |
| Rules outside the ACs | Fallback to `readCheckModes` when `settings` is null; one modes source; the loader and `readCheckModes` agree; the warn-only page is never shown for a `block` | — | 4 | — | — | Rules stated in the architecture text | 🟢 |
| NFR | Performance, security (tenant isolation, a file never lowers a mode), audit (accessibility not applicable) | — | 3 | — | — | — | 🟢 |

Test counts by kind: 3 unit (the three AC5 rows at the pure function `interpretTenantRules`), 46 integration (real handler, resolver, validator, loader and board relay, with doubles only at the reader, the root listing and the fake database), 1 hygiene check, 3 NFR tests, 0 end-to-end. T1 to T50 are the numbered tests; the NFR tests are N1 to N3.

### How a deliberately broken implementation is caught

| AC | Broken implementation | Test that fails |
|----|----------------------|-----------------|
| AC1 | `runAndRecord` still reads `readCheckModes()` and ignores `rules.settings.modes` | T1 sees 303 (the platform mode `warn`) instead of 422 |
| AC2 | The refusal fires before the stage is recorded complete | T2 asserts the journey's `completedStages` holds the stage and the rows exist |
| AC3 | The mode is stored in a module-level variable or cached without the tenant | T3 and T4 run the two organisations in both orders; the one with no file must still warn |
| AC4 | The organisation's `warn` weakens definition of ready, or the second call is made to depend on the mode | T6 sees the 303; T7 stubs the outcome mode to `warn` and still expects the second call's 422 |
| AC5 | `max` taken the wrong way round (organisation always wins, or platform always wins) | T8 to T13 give `block`, `warn`, `block` on each of the three rows, at the surface and at the pure function |
| AC6 | One bad stage value blocks only that stage, or a missing file lets stages warn | T14 to T23 one row per stage and condition; the invalid value is on another stage so only "one bad value blocks all" passes |
| AC6 | The definition-of-ready body lacks `mode` (the review's 5-M1) | The DoR rows assert `body.mode === 'block'` |
| AC7 | `readCheckModes` changes its return shape or ignores its file argument | T24 to T26 compare the exact keys and the argument |
| AC8 | Rows saved with the platform mode while the refusal uses the organisation's | T28 to T30 compare every row's mode with `outcome.mode` |
| AC9 | The relay maps the new 422 to a generic failure | T31 reads the relay body and the text the board script builds from it |
| AC10 | The CLI starts to treat an organisation mode | T33 and T34 compare exit codes and state bytes for `warn`, `block` and no file |
| AC11 | The modes are copied (hard-coded or cached) rather than read from the file set through `setModesPath` | T36 uses a modes file with values unlike the shipped ones; T37 edits that file and sets the path again, and the result follows |
| AC12 | A cited line moves without a list update | T39, T40, T42 fail; T41 proves the guard can fail |
| AC13 | The 422 detail drops the sentence | T5 |
| AC14 | The body says `block` while the row says `warn` (or the reverse) | T44, T45 |

---

## Coverage gaps

No acceptance criterion is left without an automated test. No criterion depends on browser layout, so no gap carries the `CSS-layout-dependent` type.

| Gap | AC | Gap type | Reason | Handling |
|-----|----|----------|--------|----------|
| Exact join of the problem sentence | AC6 | Untestable-by-nature as written | The story says the detail "begins with the modes problem sentence" from the `modes-unreadable` notice in `rules.notices`, without giving the text or how it is joined to the next sentence | The test reads the notice's own text from the resolved `rules` object and asserts the detail starts with that text; it also asserts the text names `governance/check-modes.json`. Story edit 1 |
| A real organisation repository | all | External-dependency | Not reachable in a plain Node test | The reader double stands in; the real adapter is covered in gac-s10b1a and gac-s10b1c2 |

---

## Test Data Strategy

**Source:** Mixed: synthetic (modes files, rule files and artefacts written into a temporary folder by each test), the repository's shipped `governance/check-modes.json` (read only), and mocked external services (the reader and root listing are doubles, the database is the in-memory `createFakeTestDb()`)
**PCI/sensitivity in scope:** No
**Availability:** Available now (the resolver, loader and reader seams come from the earlier stories of this feature, which build first)
**Owner:** Self-contained

**Rule files written by the tests** (each begins `{"schemaVersion":1,` and the stated section):

| Name | Content of the section | Used by |
|------|------------------------|---------|
| `discovery-block` | `"modes":{"discovery":"block"}` | T1 to T5, T28, T30, T31, T44 |
| `dor-warn` | `"modes":{"definition-of-ready":"warn"}` (rejected by gac-s10a1: weaker than the platform) | T6, T7 |
| `discovery-warn` | `"modes":{"discovery":"warn"}` | T9, T11, T13 |
| none | the reader double returns `{ outcome: 'no-file' }` | T3 (second tenant), T14 to T23, T29, T35 to T38 |

**Modes files written by the tests** (to a temporary folder, set with `setModesPath(file)`, which both `platform-floors.js` and `gate-check-results.js` export as one function): *all-warn* (every stage `warn`, so a platform `warn` row exists for definition of ready, which only matters at the surface of the pure function); *discovery-block* (discovery `block`, the other four stages `warn` and definition of ready `block`); *distinct* (discovery `block`, benefit-metric `warn`, definition `block`, test-plan `warn`, definition-of-ready `block`, unlike the shipped file); *missing* (a path with no file); *invalid-on-X* (the shipped values with stage X set to `maybe`).

**Failing artefacts per stage** (from `tests/check-gac-s4-web-check-results.js`): discovery `DISCOVERY_FAIL` (`why-now` blank), benefit-metric `BENEFIT_FAIL`, definition `STORY_BAD_SCOPE` (blank Out of Scope), test-plan `PLAN_FAIL` (misses AC3), definition-of-ready `DOR_HEADER` over `STORY_BAD_SCOPE` (fails H4). A passing discovery artefact (`DISCOVERY_PASS`) is used by T30.

**How the web test is wired** (the helper is called `confirmWeb(opts)`; the same as gac-s10c1a): a temporary root; a fresh `journey.js`, `journey-store.js`, `gate-check-results.js`, `platform-floors.js` and `tenant-rules.js` per test (deleted from `require.cache`); `journey.setValidate` with a spy over the real `validate` (in `NODE_ENV=test` `server.js` wires a no-op, so the test wires the real one); `wireGateCheckResults(createFakeTestDb())`; the reader double set with `setReadTenantRulesFile` and the root listing with `setCheckRepositoryReadable` (gac-s10b1a), both in the real shapes; a journey with `productId` and `tenantId` set by `store.setJourneyFields`, the product seeded in the fake database through its own `INSERT INTO products` and `UPDATE products SET repo_provider = ...` branches and `setDbPool(pool)`; a done session returned by `setGetHtmlSession`; `setPipelineStateWriter` and `setWriteTrace` as counting stubs; a request built with `journeyFixture({ session: { accessToken: 'tok-TOKEN-CANARY', login: 'alice', tenantId, csrfToken: 'c' }, headers: {}, params: { journeyId }, body: { _csrf: 'c' } })` (no `Accept` header, so a refusal is JSON). `setModesPath(null)` runs in a `finally` after any test that set a path.

**Two tenants (AC3):** tenants `t1` and `t2`, products `p1` (owner `acme`, repo `rules1`) and `p2` (owner `globex`, repo `rules2`) each seeded for its own tenant, one journey each; the reader double is keyed by the owner it receives: `acme` gets the `discovery-block` file, `globex` gets `{ outcome: 'no-file' }`. The double records every call so isolation can be asserted.

**Spies:** `runAndRecord` on the `gate-check-results` export (records its argument and its settled return value, including `mode`), `resolveTenantRules` on the `tenant-rules` export, `readCheckModes` on the `gate-check-results` export, all installed before `journey.js` is required fresh.

### Data requirements per AC

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1, AC2, AC13, AC14 | `discovery-block` file, `DISCOVERY_FAIL` | Synthetic | None | |
| AC3 | Two tenants, two journeys, two reader results | Synthetic | None | |
| AC4 | `dor-warn` file, failing DoR | Synthetic | None | |
| AC5 | Three platform and organisation pairs | Synthetic | None | Temporary modes files |
| AC6 | Missing and invalid modes files; failing artefact per stage | Synthetic | None | Ten rows |
| AC7, AC11 | `governance/check-modes.json` (shipped), temporary modes files | Repository file, synthetic | None | |
| AC9 | A journey and relay pool as in the gac-s10b1c2 relay tests | Synthetic | None | |
| AC10 | `tests/fixtures/gac-s10c1b/` fixture root and a rule file with a `modes` section | Fixture, synthetic | None | |
| AC12 | `governance/check-list.json`, `journey.js`, `gate-check-results.js` | Repository files | None | Read only |

### PCI / sensitivity constraints

None.

### Gaps

None.

---

## Unit Tests

### T11 to T13: the effective mode at the pure function, three rows (AC5)

| Test | Platform mode | Organisation mode | Expected effective mode |
|------|---------------|-------------------|-------------------------|
| T11 | `block` (discovery) | `warn` | `block` (and one rejection for `modes.discovery`) |
| T12 | `warn` | `warn` | `warn` |
| T13 | `warn` | `block` | `block` |

- **Verifies:** AC5 at `interpretTenantRules(text, floors, platformModes)` (gac-s10a1), re-tested here by the story's own wording ("re-tested at the surface")
- **Precondition:** `platformModes` object with discovery set as in the row; the file text `{"schemaVersion":1,"modes":{"discovery":"<org>"}}`
- **Expected result:** `result.settings.modes.discovery` equals the expected value; every other stage keeps its platform mode
- **Caught if broken:** The weaker of the two applied (row T11 gives `warn`)

---

## Integration Tests

### T1: organisation `block`, failing discovery, 422 with mode `block` (AC1)

- **Verifies:** AC1
- **Precondition:** Tenant `t1` with product `p1`; reader returns the `discovery-block` file; platform modes are the shipped ones (discovery `warn`); `DISCOVERY_FAIL` is the session artefact
- **Action:** `handlePostGateConfirm` for stage `discovery`
- **Expected result:** The resolver spy's result has `state` `file` and `settings.modes.discovery` `block`; status 422; body `error` `validation-failed` and `mode` `block`
- **Caught if broken:** The platform mode still used gives a 303

### T2: the stage is recorded complete (AC2)

- **Verifies:** AC2
- **Precondition:** As T1, with the session's `_stageDone` unset so the handler's own stage block runs
- **Action:** As T1
- **Expected result:** The journey's `completedStages` includes an entry for `discovery`; the saved rows for the stage exist (the failing `why-now` row has result `fail`); the writer spy (which moves the pipeline state on) was never called
- **Caught if broken:** A refusal placed before the stage is recorded leaves no entry

### T3: two organisations, `t1` blocks first and `t2` still warns (AC3)

- **Verifies:** AC3
- **Precondition:** The two-tenant data above; a failing discovery for each
- **Action:** Confirm for `t1`, then for `t2`
- **Expected result:** `t1`: status 422 and the saved failing row has mode `block`. `t2`: status 303 (a redirect to the warning notice page for a browser request, or to the next stage for a scripted caller), the saved failing row has mode `warn`, and the notice page for `t2` says `This stage only warns, so you can continue`; the reader double was called once for `acme/rules1` and once for `globex/rules2`, never with the other's owner
- **Caught if broken:** A global mode or a cache keyed without the tenant makes `t2` block

### T4: the same, in the other order (AC3)

- **Verifies:** AC3
- **Precondition:** As T3, fresh modules
- **Action:** Confirm for `t2`, then for `t1`
- **Expected result:** The same results as T3
- **Caught if broken:** A first confirm that leaves state behind (for example a module-level `block`) makes the second differ by order

### T5: the 422 detail carries the recovery sentence (AC13)

- **Verifies:** AC13
- **Precondition:** As T1
- **Action:** As T1
- **Expected result:** `detail` contains exactly `The stage is already recorded as complete; this refusal stops the move on to the next stage.`; and, because the modes file was readable, `detail` does not begin with a modes problem sentence
- **Caught if broken:** A new 422 wording that drops the sentence

### T6: an organisation `warn` cannot weaken definition of ready (AC4)

- **Verifies:** AC4
- **Precondition:** Reader returns the `dor-warn` file; failing DoR (H4); no `Accept` header
- **Action:** Confirm `definition-of-ready`
- **Expected result:** The resolver's `settings.modes['definition-of-ready']` is `block` and its `rejections` list one entry for `modes.definition-of-ready` with given `warn`; status 422; body `error` `validation-failed`, with `exitCode`, `detail` (the H4 text) and `gateName` `Definition of ready, rule gate` (the second call's body shape); the saved rows' mode is `block`
- **Caught if broken:** The file's `warn` applied lets a 303 through

### T7: the second call refuses regardless of mode (AC4)

- **Verifies:** AC4 ("the refusal comes from the second validator call of gac-s10c1a, not from the mode")
- **Precondition:** As T6 but `runAndRecord` replaced by a stub returning `{ ran: true, mode: 'warn', failed: [], recorded: true, validation: <real> }` so the first branch cannot fire
- **Action:** Confirm `definition-of-ready`
- **Expected result:** Still status 422 with the second call's body shape (`gateName` present)
- **Caught if broken:** A refusal that depends on `_gateRun.mode` is not reached here

### T8 to T10: the effective mode through the whole web path, three rows (AC5)

| Test | Platform modes file for discovery | Organisation file | Failing discovery: expected status and saved mode |
|------|-----------------------------------|-------------------|-----------------------------------------------------|
| T8 | `block` (a temporary modes file) | `discovery-warn` | 422 and `block` (a file cannot weaken) |
| T9 | `warn` (shipped) | `discovery-warn` | 303 and `warn` |
| T10 | `warn` (shipped) | `discovery-block` | 422 and `block` |

- **Verifies:** AC5 at the surface (the saved row's mode and the status)
- **Caught if broken:** The organisation value taking precedence in either direction fails T8 or T10

### T14 to T23: a bad modes file blocks every stage (AC6)

Ten rows: each of the five stages with each of two conditions. Common: the reader returns no file; the stage's failing artefact; the modes path set as in the row; no `Accept` header.

| Tests | Stage | Condition |
|-------|-------|-----------|
| T14, T15 | discovery | missing file; shipped values with `test-plan` set to `maybe` |
| T16, T17 | benefit-metric | missing file; shipped values with `test-plan` set to `maybe` |
| T18, T19 | definition | missing file; shipped values with `test-plan` set to `maybe` |
| T20, T21 | test-plan | missing file; shipped values with `discovery` set to `maybe` |
| T22, T23 | definition-of-ready | missing file; shipped values with `discovery` set to `maybe` |

- **Verifies:** AC6
- **Expected result (every row):** status 422; the saved failing rows have mode `block`; the body has `mode` `block`. For the four stages other than definition of ready the body `detail` begins with the text of the notice of kind `modes-unreadable` found in the resolved `rules.notices` (read from the resolver spy), that text names `governance/check-modes.json`, and the detail also contains the "already recorded as complete" sentence. For definition of ready the 422 comes from the second call, so the body has `mode` `block` and the `gateName` of that call, and its `detail` is the validator's own text.
- **Caught if broken:** A file with one invalid value that blocks only that stage (the invalid value is on a different stage than the one confirmed, so only "one bad value blocks every stage" passes); a missing file that lets stages warn; a DoR body with no `mode`; a missing problem sentence

### T24: `readCheckModes` keeps its shape for a valid file (AC7)

- **Verifies:** AC7
- **Action:** `readCheckModes(path.join(root, 'governance/check-modes.json'))`
- **Expected result:** The result has exactly the keys `modes`, `failedClosed`, `problem`; `failedClosed` is false, `problem` is null, `modes` is `{ discovery: 'warn', 'benefit-metric': 'warn', definition: 'warn', 'test-plan': 'warn', 'definition-of-ready': 'block' }`
- **Caught if broken:** A renamed key or a changed shape

### T25: and for four bad files (AC7)

- **Verifies:** AC7
- **Action:** `readCheckModes(file)` for a missing file, `{ not json`, `{"stages":{"discovery":"warn"}}` and a file with `"discovery":"maybe"`
- **Expected result:** For each: exactly the three keys; `failedClosed` true; `problem` a string naming `governance/check-modes.json`; all five stages `block`

### T26: the file argument still overrides `setModesPath` (AC7)

- **Verifies:** AC7 ("its optional file argument")
- **Precondition:** `setModesPath` set to a missing file
- **Action:** `readCheckModes(<valid file>)`
- **Expected result:** The valid file's modes, `failedClosed` false (the argument wins over the setter)

### T27: the existing tests for it pass (AC7)

- **Verifies:** AC7
- **Action:** Runs `node tests/check-gac-s4-web-check-results.js` as a child process
- **Expected result:** Exit code 0 (it holds the existing modes-file tests, including the block-mode refusal test that reaches `setModesPath`)
- **Caught if broken:** Any change that breaks the old shape or seam; a regression guard that passes today

### T28 to T30: the recorded mode is the mode acted on (AC8)

| Test | Setup | Expected |
|------|-------|----------|
| T28 | Organisation `block`, failing discovery | Every saved row has mode equal to the `mode` of the `runAndRecord` spy's returned outcome (`block`) |
| T29 | No organisation file, failing discovery | Every row has mode equal to `outcome.mode` (`warn`) |
| T30 | Organisation `block`, passing discovery (`DISCOVERY_PASS`) | Every row, all `pass`, has mode equal to `outcome.mode` (`block`) and the confirm continues (303): a stricter mode is recorded even when nothing fails |

- **Verifies:** AC8
- **Caught if broken:** Rows saved with the platform mode while the outcome carries the organisation's

### T31: the board shows the new refusal as it shows others (AC9)

- **Verifies:** AC9
- **Precondition:** A journey with product and tenant as in T1; the relay called as in `boardAdvance` of the gac-s4 test (`products.handlePostBoardAdvance(req, res, null, relayPool, posthogStub)`), with `relayPool` answering the relay's own ownership query with the session's tenant; reader returns `discovery-block`; the board's script from `_renderKanbanColumns` run under `vm` so `_kbAdvanceErrorMessage` can be called
- **Action:** Press Advance for a failing discovery; then call `_kbAdvanceErrorMessage(body)` with the relay's body
- **Expected result:** The relay answers 422 with body `error` `validation-failed` and `mode` `block`; the message from the board script starts `Advance failed: ` and contains the "already recorded as complete" sentence
- **Caught if broken:** A relay that maps the 422 to something generic or drops the detail

### T32: the board message has the same shape as for another 422 (AC9)

- **Verifies:** AC9 ("as it shows others")
- **Precondition:** As T31 plus a second run that uses the existing refusal (a modes file that cannot be read, no organisation file)
- **Action:** Compute the board message for both bodies
- **Expected result:** Both start `Advance failed: ` and both contain the same recovery sentence; neither is `Advance failed.`
- **Caught if broken:** The new refusal shown through a different path

### T33: the command line ignores an organisation's mode (AC10)

- **Verifies:** AC10 (a regression guard: passes today)
- **Precondition:** A temporary copy of `tests/fixtures/gac-s10c1b/`'s fixture root; the same failing story (story B's DoR with a blank Out of Scope body so H4 fails, so the failure does not depend on the raised thresholds); a working copy rule file `{"schemaVersion":1,"modes":{"definition-of-ready":"block"}}`, then `...:"warn"` (read, rejected as weaker) and then no file, each in a fresh copy
- **Action:** `gateAdvance('f1', 'story-b', 'dor-signed-off', <dor>, ['dorStatus=signed-off'], tempRoot)`
- **Expected result:** The exit code is the same in the three runs and non-zero; the state file bytes are unchanged in each; the returned `stderr`, with the informational lines of gac-s10c1b removed, is the same in all three
- **Caught if broken:** A CLI that treats an organisation `block` differently

### T34: the same for `definition-complete` (AC10)

- **Verifies:** AC10
- **Precondition:** As T33 with a story whose Out of Scope body is blank, the gate `definition-complete`, rule files setting `modes.definition` to `warn` and to `block`, and no file
- **Expected result:** As T33

### T35: no organisation file, shipped modes (AC11)

- **Verifies:** AC11
- **Precondition:** Reader returns no file; `setModesPath(null)`; a failing artefact for each of the five stages in turn
- **Action:** Confirm each stage
- **Expected result:** The saved failing rows' modes are `warn`, `warn`, `warn`, `warn` and `block` for discovery, benefit-metric, definition, test-plan and definition-of-ready, read in the test from `governance/check-modes.json` itself, not from constants

### T36: no organisation file, a modes file unlike the shipped one (AC11)

- **Verifies:** AC11
- **Precondition:** The *distinct* modes file set through `setModesPath(file)`; reader returns no file
- **Action:** Confirm a failing artefact for each stage
- **Expected result:** The saved modes are `block`, `warn`, `block`, `warn`, `block`, equal to what the test reads from that file at assert time (a hard-coded default or a copy of the shipped file fails)
- **Caught if broken:** A hard-coded table, or the shipped file read regardless of `setModesPath`

### T37: the result follows the file after it changes (AC11)

- **Verifies:** AC11 ("asserted against that file path and not a copy")
- **Precondition:** As T36; after the first confirm the test rewrites the same file with discovery `warn` and calls `setModesPath(sameFile)` again
- **Action:** Confirm discovery again in a fresh journey
- **Expected result:** The saved discovery mode is now `warn`
- **Caught if broken:** A loader cache that `setModesPath` does not clear (gac-s10a2 states both setters clear it)

### T38: AC6 and AC11 do not depend on order (AC6, AC11)

- **Verifies:** AC6 and AC11 (the story: "do not depend on test order")
- **Action:** In one process and without resetting modules between them run: T36's setup, then a missing modes file (T14's setup), then the shipped file, then T36 again
- **Expected result:** Each step's saved modes match its own file
- **Caught if broken:** A stale cache shows the previous step's modes

### Table: AC12, the check list stays true to the code

| Test | What it does |
|------|--------------|
| T39 | Runs `node scripts/check-gate-list.js` as a child process; expects exit code 0 |
| T40 | Reads `governance/check-list.json`; for every entry citing `src/web-ui/routes/journey.js` or `src/web-ui/modules/gate-check-results.js` confirms the line at the cited number of the real file contains the cited text, and at least 14 `journey.js` entries still exist |
| T41 | Negative control: inserts a blank line at the top of the real `journey.js` text in memory and applies T40's check; expects at least one entry to fail |
| T42 | Runs `node tests/check-gac-s4-web-check-results.js` and `node tests/check-gac-s1-check-list.js` as child processes; expects exit 0 for both |
| T43 | Reads the gate entries `discovery`, `benefit-metric`, `definition` and `test-plan` of the list and asserts each `note` mentions the organisation's rule file as a way to set the mode to `block` (derived from "the check list updated"; the wording is not given) |

- **Verifies:** AC12. T39, T40 and T42 pass today and are regression guards; T41 proves they can fail; T43 fails today and is the new behaviour.

### T44: the body's mode and the recorded mode are the same (AC14)

- **Verifies:** AC14
- **Precondition:** As T1
- **Action:** Confirm and read the body and the saved rows
- **Expected result:** `body.mode` equals the `mode` of every saved failing row (both `block`)
- **Caught if broken:** A body that says `block` while the rows say `warn`

### T45: the same where the platform, not the organisation, makes the stage `block` (AC14)

- **Verifies:** AC14
- **Precondition:** The *discovery-block* platform modes file via `setModesPath`; reader returns no file
- **Action:** Confirm a failing discovery
- **Expected result:** `body.mode` and the rows' mode are both `block`
- **Caught if broken:** A body mode taken from the organisation only

### T46: with no settings, the mode falls back to `readCheckModes` (rule)

- **Verifies:** "falls back to `readCheckModes()` only when `settings` is null"
- **Precondition:** The `readCheckModes` export wrapped with a counter; `runAndRecord` called directly with a failing artefact, the real validator and a `rules` argument of `{ settings: null }`, then with `rules` holding settings whose `modes.discovery` is `block`
- **Action:** Call `runAndRecord` twice
- **Expected result:** With `settings: null` the counter is 1 and `outcome.mode` is the platform mode from the modes file; with settings the counter stays 1 (not called again) and `outcome.mode` is `block`
- **Caught if broken:** Always reading the file, or never falling back

### T47: one modes source (rule)

- **Verifies:** "One modes source"
- **Action:** Compare `require('gate-check-results').setModesPath` with `require('platform-floors').setModesPath` (strict equality); call `setModesPath(missingFile)` through the `gate-check-results` export and then `loadPlatformFloors()`
- **Expected result:** The functions are the same function; the loader's `platformModes` are all `block` and a notice of kind `modes-unreadable` is returned (the re-export reaches the one stored path and clears the cache); after `setModesPath(null)` the loader returns the shipped modes
- **Caught if broken:** Two modules each keeping their own path

### T48: the loader and `readCheckModes` agree (rule)

- **Verifies:** the shared `readModesFile(path, Object.keys(STAGE_GATES))`
- **Action:** For the shipped file, a missing file, `{ not json`, and a file with one invalid value, set the path and compare `loadPlatformFloors().platformModes` with `readCheckModes().modes`, and the `failedClosed` flag with the presence of a `modes-unreadable` notice
- **Expected result:** Equal in all four cases
- **Caught if broken:** Two independent fail-closed readers that disagree

### T49: the warn-only page is never shown for an organisation `block` (rule)

- **Verifies:** the fixtures bullet ("`renderGateNotice` ... never shown for an organisation `block` because the 422 path precedes it")
- **Precondition:** As T1 with `Accept: text/html`
- **Action:** Confirm, then call `handleGetGateNotice`
- **Expected result:** The confirm answered 422 and sent no `Location` header; `req.session.gateNotice` is undefined; the notice page call does not render the text `This stage only warns`
- **Caught if broken:** A block that still shows the warn page

### T50: the new test file does not hand-roll a request (hygiene)

- **Verifies:** the Category F rule named in the story's touchpoints
- **Action:** Runs `node scripts/check-journey-fixture-usage.js tests/check-gac-s10c2-web-modes.js`
- **Expected result:** Exit code 0
- **Caught if broken:** A hand-rolled request object is flagged

---

## NFR Tests

### N1: the mode comes from the already resolved settings

- **NFR addressed:** Performance ("no measurable addition: the mode comes from the already resolved settings")
- **Measurement method:** After warming the loader, wrap `fs.readFileSync` to count reads of the modes file path and confirm a failing discovery with the raised settings; count `readCheckModes` calls (wrapped)
- **Pass threshold:** Zero reads of the modes file and zero `readCheckModes` calls during the confirm
- **Tool:** Node assert with wrapped functions

### N2: tenant isolation holds and a file can never lower a mode

- **NFR addressed:** Security
- **Measurement method:** In the two-tenant run of T3, record every call of the reader double and of the product query; also run the pure function with `warn` for every platform `block` stage (discovery from a *discovery-block* modes file, and definition of ready from the shipped file)
- **Pass threshold:** Every reader call carries only its own tenant's owner and repository; `t2`'s rows and body never show `t1`'s mode; every weaker value is rejected and the platform's `block` is kept
- **Tool:** Node assert

### N3: the recorded mode is the mode acted on, for all five stages

- **NFR addressed:** Audit
- **Measurement method:** With an organisation file setting `block` for all five stages (definition of ready already blocks) and a failing artefact per stage, compare each stage's saved rows' mode with the body's `mode` where a body has one, and with 422
- **Pass threshold:** All five agree on `block`; each stage's status is 422
- **Tool:** Node assert

Accessibility: not applicable beyond the existing refusal response, so no test.

---

## Out of Scope for This Test Plan

- Thresholds (gac-s10c1a, gac-s10c1b), CI (gac-s10c3), the view (gac-s10c4a, gac-s10c4b), switching the platform's own modes (gac-s6).
- The 502 refusal for an unreadable or malformed rule file (gac-s10b1c1); it is a different path from this story's `validation-failed` 422.
- The board's layout and the browser's alert dialog; only the text the script builds is tested.
- The command line having any mode (it has no warn); only the regression guard (T33, T34).

---

## Criteria that need a story edit

No criterion is untestable. Notes for the owner and for definition of ready:

1. **AC6 says the detail "begins with the modes problem sentence".** The text of that sentence and how it is joined to the next sentence are not given. The test reads the sentence from the `modes-unreadable` notice of the resolved object and asserts the detail starts with it. Suggested edit: give the notice's text, or say the detail is `<notice text>. The stage is already recorded as complete; ...`.
2. **AC4 is hard to tell apart from AC6's definition-of-ready row.** Both end in the second call's 422; T7 pins "regardless of mode" with a stub. Suggested edit: none, but confirm that the second call's body keeps its other fields (`exitCode`, `gateName`) unchanged.
3. **AC5's table says "when the effective mode is computed" without a surface.** The plan tests it at the pure function (T11 to T13) and through the confirm (T8 to T10). Suggested edit: name the surface.
4. **AC9 says "shows the 422 refusal as it shows others" without defining "as".** T32 defines it as the same `Advance failed: ` shape and recovery sentence as the existing modes-file refusal. Suggested edit: state that.
5. **AC10 is a guard that passes today** (the command line ignores modes); it fails only if the implementation changes it. T33 and T34 are marked as such.

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| Stage list drift (`STAGE_GATES` against `STAGE_NAMES`) | Tested in gac-s10a2 (AC16) | Not repeated here |
| Folding into gac-s10c1a | The story allows one pull request with gac-s10c1a | The test file stays separate and requires nothing from the other test file |
| Reader and root-listing doubles | Their exact call shape comes from gac-s10b1a | Doubles return the real shapes named there |
| Modes file cache | `setModesPath` and `setPlatformDir` must clear the loader cache | T37, T38 and T47 fail if they do not |
| Hand-rolled requests | `journey.js` tests must use the shared fixture | T50 |
| Existing tests that set `setModesPath` | The gac-s4 web test calls it with several files in one process | T27 and T42 run it unchanged |
