## Test Plan: Record which rule file was in force with each check result

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b2a.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-19
**Review status:** PASS, run 7 (`review/gac-s10b2a-review-7.md`; 0 HIGH). Run 6 (`review/gac-s10b2a-review-6.md`) findings 6-H1, 6-H2, 6-M1 to 6-M4, 6-M6 answered in the story; 6-M5 (calling `runAndRecord` without `rules`) is for the owner; 7-L2, 7-L3 and 7-L5 were left for this test plan and are handled in the notes at the end.

Tests are specifications written before the code; each is expected to fail until the story is built, except where marked as a regression guard or a control. Abbreviations used here: AC (acceptance criterion), NFR (non-functional requirement), SQL (structured query language), HTTP (hypertext transfer protocol), JSON (JavaScript Object Notation), ISO 8601 (the international date and time text format), CRLF (the Windows carriage return and line feed line ending), LF (the line feed line ending), DoR (definition of ready), CLI (command line), PG (PostgreSQL, the real database). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file as plain Node. **Proposed test file (one file for the story):** `tests/check-gac-s10b2a-rule-columns.js` (plain Node, built-in `assert`, same shape as `tests/check-gac-s4-web-check-results.js` and `tests/check-gac-s10c2-web-modes.js`, whose helper shapes (`confirmWeb`, the reader doubles, the artefact constants) the builder reuses). Tests that read committed files (`governance/check-list.json`, `src/web-ui/routes/journey.js`, `src/web-ui/modules/gate-check-results.js`) normalise CRLF to LF before comparing, so Windows checkouts pass (the same `norm` helper `tests/check-gac-s10c2-web-modes.js` uses). Because the file requires `src/web-ui/routes/journey.js`, it builds every request with `journeyFixture` from `tests/helpers/journey-fixture.js` (Category F: `node scripts/check-journey-fixture-usage.js tests/check-gac-s10b2a-rule-columns.js`, test T52). No Playwright spec: the story has no screen.

**Proposed fixture files:** none committed. Everything is written at run time into a temporary folder (rule file text, artefacts) or built in memory (the rules objects, the recording pool double). The test does not write into `tests/` or `tests/fixtures/`.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Migration runs twice on an existing database and once on a fresh one: no error, table before columns, each of the four columns once | — | 4 (T1, T2, T3, T6) | — | 1 (real PG, optional) | Real PG behaviour not run by the suite, see Coverage gaps | 🟡 |
| AC2 | Rows written before the migration are unchanged and hold null in the four columns | — | 5 (T5, T7, T8, T9, T10) | — | 1 (real PG, optional) | Real PG behaviour not run by the suite | 🟡 |
| AC3 | The index on `(tenant_id, product_id, recorded_at)` exists once | — | 1 (T4) | — | 1 (real PG, optional) | Existence asserted on SQL text only | 🟡 |
| AC4 | Readable valid file: every row `rule_file_state` `file`, `rule_file_hash` equals the gac-s10a1 hash | 1 (T18) | 1 (T36) | — | — | — | 🟢 |
| AC5 | `no-file`, `no-repository`, `no-product`: state recorded, hash `none` | 2 (T19, T20) | 1 (T37) | — | — | — | 🟢 |
| AC6 | `runAndRecord` for product P: `product_id` is P on every row | 2 (T21, T22) | 2 (T38, T39) | — | — | — | 🟢 |
| AC6b | Journey with no product: `product_id` null and state `no-product` (asserted through the gate confirm, 7-L5) | 1 (T23) | 1 (T38) | — | — | — | 🟢 |
| AC7 | Rejected setting and unknown key: `applied_settings` holds settings, rejection, not recognised key, schema version | 2 (T24, T25) | 1 (T40) | — | — | — | 🟢 |
| AC8 | `floors-unreadable` notice: `applied_settings` records that kind | 1 (T26) | — | — | — | Reached with a rules double: the real loader notice is covered in gac-s10a2 | 🟡 |
| AC9 | `definition` stage with a raised minimum: `appliedToVerdict` true | 2 (T27, T28) | 1 (T41) | — | — | — | 🟢 |
| AC9b | `discovery` stage with a stricter organisation mode: `appliedToVerdict` false and the row's `mode` is the effective mode | 2 (T29, T30) | 1 (T42) | — | — | — | 🟢 |
| AC10 | Refused as unreadable and, second row, malformed: no row saved | — | 2 (T43, T44) | — | — | — | 🟢 |
| AC11 | Valid read and a failed save: page contains `Not recorded`, not `this refusal stops the move on to the next stage` | — | 2 (T45, T46) | — | — | — | 🟢 |
| AC12 | `NODE_ENV=test`, fake database wired, no reader: state `not-read-test-mode`, hash `none` | — | 1 (T47) | — | — | — | 🟢 |
| AC13 | Exported `latestRuleFileHash(tenantId, productId)` returns `{ hash, recordedAt }` of the latest row for that tenant's product only, nothing for a product with no rows | — | 7 (T11 to T17) | — | — | Real PG query not run by the suite | 🟡 |
| AC14 | `node scripts/check-gate-list.js` and the tests that run it pass with `governance/check-list.json` updated | — | 4 (T48 to T51) | — | — | Regression guard: partly passes today | 🟡 |
| AC15 | 30 unknown keys of 200 characters and a 500 character note: at most 20 `notRecognised` entries of at most 100 code points, no note | 4 (T31, T32, T33, T34) | — | — | — | Which 20 are kept and control characters: story is silent, see notes | 🟡 |
| Rules outside the ACs | Append-only (only INSERT and SELECT statements); journey passes `productId` and never reads it from `rules`; hygiene (Category F) | — | 2 (T39, T53) | — | — | — | 🟢 |
| NFR | Performance (index shape), security (tenant scope, no file text stored), audit (all four values present on every row of a file run); accessibility not applicable | — | 3 (N1, N2, N3) | — | — | EXPLAIN on a real database is a gap | 🟡 |

Test counts by kind: 18 unit (T18 to T35: `buildRows` and `runAndRecord` called directly with doubles for the validator, the rules object and the store), 30 integration (T1 to T17 on the recording pool double, the fake database and the exported store method; T36 to T47 and T53 through the real gate-confirm handler, resolver, loader, validator and fake database, with doubles only at the reader seams), 5 hygiene or regression checks (T48 to T52), 3 NFR tests (N1 to N3), 0 end-to-end. T1 to T53 are the numbered tests (18 + 30 + 5 = 53); the NFR tests are N1 to N3. One optional manual step for the real PG gap is in the verification script (scenario 11).

### How a deliberately broken implementation is caught

| AC | Broken implementation | Test that fails |
|----|----------------------|-----------------|
| AC1 | The `ALTER TABLE` statements run before the `CREATE TABLE`, so a fresh database fails | T1 asserts the statement order on the recording pool double |
| AC1 | `ADD COLUMN` without `IF NOT EXISTS`, so the second run fails on a real database | T2 asserts every column statement carries `IF NOT EXISTS`; T3 runs the migration twice and asserts the same statement list and no throw |
| AC1 | A fifth column, a missing column, or a column added twice | T2 counts each of the four column names exactly once |
| AC2 | The migration back-fills, updates or drops rows, or declares a column `NOT NULL` or with a default | T5 asserts no `UPDATE`, `DELETE`, `DROP` or `TRUNCATE`; T2 asserts no `NOT NULL` and no `DEFAULT` on the four columns |
| AC2 | The fake database's select prefix still lists eleven columns, so old rows come back without the keys | T7 asserts the four keys are present and strictly `null`; T10 asserts all fifteen keys |
| AC2 | The fake database's insert branch still reads eleven parameters per row, mapping the second row wrongly | T8 and T9 send two rows (thirty parameters) and assert each row's fifteen values |
| AC3 | Index on the wrong columns or order, wrong name, or created without `IF NOT EXISTS`, or the old index dropped | T4 asserts the exact statement text for `gate_check_results_tenant_product` and that `gate_check_results_tenant_feature` is untouched |
| AC4 | The hash recorded is the hash of the parsed settings, or of a different byte form, not the file hash | T18 and T36 compare with `hashRuleText` of the file text, and T36 with a text that has CRLF line endings |
| AC4 | State recorded as `file` for a state that is not a file | T19 and T20 give every other state |
| AC5 | `none` recorded as the state, or the hash left null, or the resolver's stale hash recorded for a state with no file | T19 asserts `rule_file_hash` is the text `none` for each of the three states |
| AC6 | `product_id` read from `resolvedRules`, or only written on the first row | T22 puts a different decoy product id in `rules` and asserts all rows carry the argument; T21 asserts every row of a multi-check run |
| AC6b | An empty string, `undefined` as text, or the journey's tenant id recorded when there is no product | T23 and T38 assert strictly `null` |
| AC6 | The handler does not pass `productId` to `runAndRecord` | T39 spies the arguments; T38 reads the saved rows |
| AC7 | `applied_settings` stores only `settings`, or a different key set, or the rejection's given value is dropped | T24 and T25 compare the exact key set and the rejection fields |
| AC8 | The notice text stored instead of its kind, or the kind not recorded | T26 asserts the kinds list and that the notice's own text is absent |
| AC9 | `appliedToVerdict` copied from `rules` before the validator call (so always false) | T28 starts from a rules object with `false` and a validator spy and asserts the row says `true` |
| AC9b | The platform's mode recorded on the row, or `appliedToVerdict` forced `true` for every stage | T29, T30, T42 compare the row's `mode` with the organisation's `block` and `appliedToVerdict` with `false` |
| AC10 | A row saved for a refused stage | T43 and T44 count rows in the fake database (zero) and assert `runAndRecord` was never called |
| AC11 | A refusal reported as "Not recorded", or a save failure reported with the refusal sentence | T45 and T46 assert both strings in both directions |
| AC12 | A test-mode row recorded as `no-file` or with a null hash | T47 asserts the state `not-read-test-mode` and hash `none` |
| AC13 | The latest row chosen by insertion order, or across tenants, or the oldest returned | T14 to T16 use rows inserted out of time order, the same product id in two tenants, and a product with no rows |
| AC13 | The exported function returns the store's answer when the store has no such method (an older double) | T12 asserts the unwired error |
| AC14 | A cited line in `check-list.json` moved by the edits and not updated | T48, T49 fail; T50 proves the check can fail |
| AC15 | No cap, a cap on the wrong count, truncation in UTF-16 units that splits a surrogate pair, or the note stored | T31 to T34 |

---

## Coverage gaps

No acceptance criterion is left without an automated test. No criterion depends on browser layout, so no gap carries the `CSS-layout-dependent` type.

| Gap | AC | Gap type | Reason | Handling |
|-----|----|----------|--------|----------|
| Real PG behaviour of the migration (second run on a real database, old rows unchanged, index exists once) | AC1, AC2, AC3 | External-dependency | The fake database treats `ALTER TABLE` and `CREATE INDEX` as no-ops (story, review finding 6-M3), so a plain Node test can only assert the SQL text sent through a recording pool double, and the rows on the fake database. The repository has a fake-versus-real differential harness (`tests/check-dfp-s1-fake-db-differential.js`, which runs only when a real PG URL is configured and prints a skip line otherwise), but it runs a fixed scenario list that does not include this migration, so no runnable real-database check exists today | Stated as a gap. DoR is asked to either accept it or name a real PG check (for example adding a scenario to the differential harness). Meanwhile the verification script has one optional manual step (scenario 11) for a person with a PG instance. Whichever the DoR picks, the SQL text tests T1 to T6 stay |
| Query plan and speed of `latestRuleFileHash` | AC13, NFR performance | External-dependency | Needs a real PG `EXPLAIN` | The SQL text is asserted to filter and order on exactly the index's columns (N1); no timing is asserted |
| Which 20 `notRecognised` entries are kept, control characters in keys | AC15 | Untestable-by-nature as written | The story does not say which 20 are kept (7-L3) or how control characters are stored (7-L2) | Tests T33 and T35 pin the reading proposed in the notes (the first 20 in file order; the JSON text escapes control characters on storage) and are flagged to the owner; if the owner chooses otherwise the two tests change, nothing else |
| `runAndRecord` called without `rules` for a checked stage | none (the story's answered-rather-than-fixed item 6-M5) | Untestable-by-nature as written | The behaviour (throw, or write legacy-looking null rows) is the owner's open decision | No test written. Once decided, one test is added (T54 reserved) |
| `floors-unreadable` and `modes-unreadable` from the real loader | AC8 | External-dependency (other story) | The loader's notices are tested in gac-s10a2 | T26 supplies the notices through the rules double in the real shape (`{ kind, text }`) |
| A real organisation repository | all | External-dependency | Not reachable in a plain Node test | The reader double stands in; the real adapter is covered in gac-s10b1a and gac-s10b1c2 |

---

## Test Data Strategy

**Source:** Mixed: synthetic (rule file text, artefacts and journeys built by each test), the in-memory `createFakeTestDb()`, a recording pool double (an object whose `query(sql, params)` appends to a list and returns an empty result), and mocked external services (the reader and root listing doubles)
**PCI/sensitivity in scope:** No
**Availability:** Available now (the resolver, loader, reader and refusal seams come from earlier stories, which build first)
**Owner:** Self-contained

**Rules objects built by the unit tests** (the thirteen fields of the resolved rules object, always present, as `tenant-rules.js` builds them): a helper `rulesOf(state, over)` returns `{ state, class: null, reason: null, hash: 'none', schemaVersion: null, settings, floors, rejections: [], notRecognised: [], notices: [], note: null, readAt: null, appliedToVerdict: false }` with `over` merged in. `settings` for these tests is a real `interpretTenantRules(null, floors, platformModes).settings` object (so the shape is the real one).

**Rule file text written by the tests** (each begins `{"schemaVersion":1,`):

| Name | Content | Used by |
|------|---------|---------|
| `valid` | `"thresholds":{"acceptanceCriteriaMinimum":4}` | T18, T36, T41 |
| `rejected-and-unknown` | `"thresholds":{"acceptanceCriteriaMinimum":1,"mystery":3},"unknownKey":true` (a value below the platform floor is rejected; two keys are not recognised) | T24, T25, T40 |
| `discovery-block` | `"modes":{"discovery":"block"}` | T29, T42 |
| `many-unknown` | 30 unknown top-level keys, each 200 characters, plus `"note":"<500 characters>"` | T31 to T34 |
| `astral-keys` | unknown keys of 200 astral code points (for example `😀` repeated), so a UTF-16 cut would split a pair | T32 |
| `control-key` | one unknown key containing a newline and a tab (JSON-escaped in the file) | T35 |
| none | the reader double returns `{ outcome: 'no-file' }` | T37 and others |

**Failing and passing artefacts:** the constants of `tests/check-gac-s4-web-check-results.js` (`DISCOVERY_FAIL`, `DISCOVERY_PASS`, `STORY_BAD_SCOPE`, a definition artefact with at least the raised count of acceptance criteria for T41).

**How the web test is wired** (the helper is `confirmWeb(opts)`, the same as gac-s10c2): a temporary root; fresh `journey.js`, `journey-store.js`, `gate-check-results.js`, `tenant-rules.js` and `platform-floors.js` per test (deleted from `require.cache`); `journey.setValidate` with the real validator; `wireGateCheckResults(createFakeTestDb())` for a database, or `setStore(store)` with a failing insert for T45; the reader double (`setReadTenantRulesFile`) and root listing (`setCheckRepositoryReadable`); a journey with `productId` and `tenantId` set by `store.setJourneyFields`, the product seeded through the fake database's own `INSERT INTO products` and `UPDATE products SET repo_provider = ...` branches; a request built only with `journeyFixture({ session: { accessToken: 'tok-CANARY', login: 'alice', tenantId, csrfToken: 'c' }, params: { journeyId }, body: { _csrf: 'c' } })`. The saved rows are read back with `readResults({ tenantId, featureSlug })` (through the store) and, for the raw columns, with the fake database's `SELECT` directly. `setModesPath(null)` runs in a `finally` after any test that set a path.

**Recording pool double (migration and store SQL tests):** `const calls = []; const pool = { query: async (sql, params) => { calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params }); return { rows: [], rowCount: 0 }; } };` The SQL text is whitespace-normalised before every assertion so the `CREATE TABLE` template's line breaks do not matter.

**Spies:** `runAndRecord` on the `gate-check-results` export (records its argument and its settled return value), installed before `journey.js` is required fresh.

### Data requirements per AC

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1 to AC3 | Recording pool double; the fake database | Synthetic | None | |
| AC4 to AC6b | `valid` file, three resolver states, a journey with and without a product | Synthetic | None | The hash is computed in the test with `hashRuleText` of the same text |
| AC7 to AC9b | `rejected-and-unknown`, `valid` with a raised minimum, `discovery-block` | Synthetic | None | |
| AC10 | Reader doubles returning an unreadable class and a malformed file | Synthetic | None | |
| AC11 | A store whose `insert` rejects | Synthetic | None | |
| AC12 | No reader wired, fake database | Synthetic | None | |
| AC13 | Rows for two products and two tenants, inserted out of time order | Synthetic | None | |
| AC14 | `governance/check-list.json`, `journey.js`, `gate-check-results.js` | Repository files | None | Read only; CRLF normalised to LF |
| AC15 | `many-unknown`, `astral-keys` | Synthetic | None | |

### PCI / sensitivity constraints

None. No test records a real token or file text; the canary token `tok-CANARY` is asserted absent from every stored column (N2).

### Gaps

The real PG gap above.

---

## Unit Tests

Each calls `buildRows` or `runAndRecord` from `gate-check-results.js` directly. The validator is a double returning `{ exitCode: 0, checks: [{ name, result, detail }...] }`; the store is the fake database wired through `wireGateCheckResults` or a `setStore` double that keeps the rows it is given.

### T18: a readable valid file records the state and the hash (AC4)

- **Verifies:** AC4
- **Precondition:** `rulesOf('file', { hash: hashRuleText(validText), settings, schemaVersion: 1 })`; `productId` `p1`; stage `discovery` with three checks
- **Action:** `runAndRecord` with `rules` and `productId`
- **Expected result:** Three saved rows; each has `rule_file_state` `file` and `rule_file_hash` equal to `hashRuleText(validText)` (computed in the test, 64 hexadecimal characters, not `none`)
- **Caught if broken:** A different hash, or the state not recorded

### T19: the three confirmed absences, one row each (AC5)

- **Verifies:** AC5
- **Precondition:** Three runs, `rulesOf('no-file')`, `rulesOf('no-repository')`, `rulesOf('no-product')`, each with one check
- **Action:** `runAndRecord` for each
- **Expected result:** `rule_file_state` is the state in each; `rule_file_hash` is the text `none`; `product_id` is the argument (or null for `no-product` with no `productId`)
- **Caught if broken:** `none` left out, or null stored in place of the text `none`

### T20: test mode (AC5 rule: `none` also for `not-read-test-mode`)

- **Verifies:** the story's statement that `none` is recorded for `not-read-test-mode`
- **Precondition:** `rulesOf('not-read-test-mode')`
- **Expected result:** `rule_file_state` `not-read-test-mode`, `rule_file_hash` `none`
- **Caught if broken:** Test-mode rows recorded as `no-file`

### T21: product id on every row (AC6)

- **Verifies:** AC6
- **Precondition:** A run of five checks, `productId` `P`
- **Expected result:** All five rows have `product_id` equal to `P`
- **Caught if broken:** Only the first row, or none

### T22: the product id never comes from the rules object (AC6, review 6-H1)

- **Verifies:** AC6 ("it is never read from `resolvedRules`")
- **Precondition:** `rulesOf('file', { productId: 'DECOY', product_id: 'DECOY' })` and `productId` `P`; then a run with `productId` omitted and the same decoys
- **Expected result:** First run: every row `P`. Second run: every row `null`
- **Caught if broken:** A read of `rules.productId`

### T23: no product (AC6b at the function)

- **Verifies:** AC6b (function level; the journey level is T38)
- **Precondition:** `productId` `undefined`, then `null`, then `''`; `rulesOf('no-product')`
- **Expected result:** `product_id` is strictly `null` in all three runs and `rule_file_state` is `no-product`
- **Caught if broken:** An empty string or the text `undefined` stored

### T24: the settings read are recorded (AC7)

- **Verifies:** AC7
- **Precondition:** `interpretTenantRules(rejectedAndUnknownText, floors, platformModes)`, its fields copied into `rulesOf('file', ...)`
- **Expected result:** `JSON.parse(row.applied_settings)`: `settings` deep-equals the rules' settings; `rejections` has one entry with the setting name, the value given and the floor (taken from the interpreter's own `setting`, `given` and `floor`); `notRecognised` contains `unknownKey` and `thresholds.mystery`; `schemaVersion` is 1
- **Caught if broken:** A missing section

### T25: exactly these keys (AC7, review 6-M1)

- **Verifies:** AC7 and the architecture bullet "JSON text with exactly these keys"
- **Expected result:** `Object.keys(JSON.parse(row.applied_settings)).sort()` equals `['appliedToVerdict', 'noticeKinds', 'notRecognised', 'rejections', 'schemaVersion', 'settings']`; the value is a string (the column is text), not an object; `note`, `hash` and `readAt` are not keys
- **Caught if broken:** Extra keys (for example the note or the notice text) or a missing key

### T26: notice kinds, never notice text (AC8)

- **Verifies:** AC8
- **Precondition:** `rulesOf('file', { notices: [{ kind: 'floors-unreadable', text: 'LONG-NOTICE-TEXT-CANARY' }, { kind: 'modes-unreadable', text: 'OTHER-TEXT-CANARY' }] })`
- **Expected result:** `noticeKinds` equals `['floors-unreadable', 'modes-unreadable']`; neither canary text appears anywhere in `applied_settings`
- **Caught if broken:** The text stored in place of the kind, or only some kinds

### T27: a raised minimum at the definition stage (AC9)

- **Verifies:** AC9
- **Precondition:** `rulesOf('file', { settings: { acceptanceCriteriaMinimum: 6, ... } })` from the `valid` text; stage `definition`; the real `definition-complete` validator over an artefact that passes
- **Expected result:** `appliedToVerdict` is `true` in the stored JSON (even though no check failed: it records that the settings were used, not the outcome)
- **Caught if broken:** `appliedToVerdict` tied to the failure of a check

### T28: `appliedToVerdict` is read after the validator call (AC9, review 6-H2)

- **Verifies:** AC9
- **Precondition:** A validator spy that records `rules.appliedToVerdict` at the moment it is called; a rules object that starts `false`; stage `definition`, then `definition-of-ready`
- **Expected result:** The stored value is `true` for both stages and matches the object's value after the call; for a validator that throws, no row is saved (existing `validatorError` path)
- **Caught if broken:** A copy of the field taken before `settingsForGate` sets it

### T29: a stricter organisation mode at discovery, settings not applied to a verdict (AC9b)

- **Verifies:** AC9b
- **Precondition:** Settings from `discovery-block` (discovery mode `block`, the platform's `warn`); stage `discovery`
- **Expected result:** `appliedToVerdict` is `false`; every row's `mode` is `block`
- **Caught if broken:** `appliedToVerdict` true for a stage whose validator ignored the settings

### T30: the same for benefit-metric and test-plan (AC9b)

- **Verifies:** AC9b ("discovery, benefit-metric and test-plan rows stay false")
- **Precondition:** As T29 for stages `benefit-metric` and `test-plan`
- **Expected result:** `appliedToVerdict` `false`; `mode` equals the effective mode
- **Caught if broken:** A stage list that includes more stages than `THRESHOLD_GATES` reaches

### T31: at most 20 unknown keys, each at most 100 code points (AC15)

- **Verifies:** AC15
- **Precondition:** `many-unknown` interpreted by the real interpreter (30 keys of 200 characters)
- **Expected result:** `notRecognised` length is 20; every entry's `Array.from(entry).length` is at most 100; entries are the first 100 code points of their keys
- **Caught if broken:** No cap, or a cap on only one of the two numbers

### T32: truncation is by code point (AC15)

- **Verifies:** AC15 ("100 code points")
- **Precondition:** `astral-keys` (each key 200 astral code points, 400 UTF-16 units)
- **Expected result:** Each stored entry has exactly 100 code points (200 units) and no lone surrogate (the JSON text round-trips through `JSON.parse` and `Array.from` with no unpaired half)
- **Caught if broken:** `.slice(0, 100)` on UTF-16 units, which gives 50 code points or splits a pair

### T33: the boundary and which keys are kept (AC15, note 7-L3)

- **Verifies:** AC15 at its edges
- **Precondition:** Files with 19, 20 and 21 short unknown keys named `k01`..`k21`, in that order; one key of exactly 100 code points and one of 101
- **Expected result:** 19 and 20 keep all; 21 keeps the first 20 in file order (`k01`..`k20`) and does not record the dropped count (there is no key for it); the 100 code point key is unchanged and the 101 code point key is cut to 100
- **Caught if broken:** An off-by-one on either number, or the last 20 kept. This test pins the proposed reading of 7-L3 and is changed if the owner decides otherwise

### T34: the note and the file text are not stored (AC15)

- **Verifies:** AC15 ("does not contain the note"); Security NFR
- **Precondition:** `many-unknown` with a note of 500 characters containing a canary string `NOTE-CANARY-...`; also the whole rule file text
- **Expected result:** `applied_settings` does not contain `NOTE-CANARY`; no saved column of any row contains the file text or the note
- **Caught if broken:** `note` copied into the stored settings

### T35: control characters in a key are stored escaped (note 7-L2)

- **Verifies:** the `decisions.md` entry "Unrecognised keys are tenant text" read as "stored as JSON text, which escapes control characters"
- **Precondition:** `control-key`
- **Expected result:** The stored text contains no raw newline or tab character; `JSON.parse` gives back the original key
- **Caught if broken:** Raw control characters in the stored text. Pins the reading proposed in the notes; a different owner decision (replace them) changes only this test

---

## Integration Tests

### T1: the table is created before the columns are added (AC1)

- **Verifies:** AC1
- **Precondition:** The recording pool double
- **Action:** `await migrateGateCheckResultsSchema(pool)`
- **Expected result:** The first recorded statement starts `CREATE TABLE IF NOT EXISTS gate_check_results`; every `ALTER TABLE gate_check_results` statement comes after it; both indexes come after the `ALTER TABLE` statements (the index on `product_id` needs the column)
- **Caught if broken:** Columns added first, which fails on a fresh database

### T2: each of the four columns once, nullable, with `IF NOT EXISTS` (AC1, AC2)

- **Verifies:** AC1, AC2
- **Action:** As T1; read the `ALTER TABLE` statements
- **Expected result:** Exactly four column additions: `product_id` (type `TEXT`), `rule_file_hash`, `rule_file_state` and `applied_settings` (each a text type), each in a statement containing `ADD COLUMN IF NOT EXISTS <name>`; each name appears in exactly one statement; none contains `NOT NULL` or `DEFAULT`
- **Caught if broken:** A missing `IF NOT EXISTS`, a duplicate, a required column

### T3: running it twice, and on a fresh database (AC1)

- **Verifies:** AC1
- **Action:** Run the migration twice on one recording pool and once on a new one; then run it twice on the fake database's pool
- **Expected result:** No throw in any run; the second run's statement list equals the first's (the same statements again, so every one of them is safe to repeat); the fresh run's list equals the first run's
- **Caught if broken:** A statement that is not repeatable

### T4: the index, once (AC3)

- **Verifies:** AC3
- **Expected result:** Exactly one statement matches `CREATE INDEX IF NOT EXISTS gate_check_results_tenant_product ON gate_check_results (tenant_id, product_id, recorded_at)`; the existing `gate_check_results_tenant_feature` statement is still present and unchanged
- **Caught if broken:** A wrong column order, a duplicate statement, the old index changed

### T5: the migration never touches existing rows (AC2)

- **Verifies:** AC2
- **Expected result:** None of the migration's statements starts with or contains `UPDATE`, `DELETE`, `DROP` or `TRUNCATE` (checked as whole words, case-insensitive)
- **Caught if broken:** A back-fill or clean-up of old rows

### T6: production wiring runs the migration (AC1)

- **Verifies:** AC1 with the injectable adapter rule (`wireGateCheckResults` must reach the migration)
- **Action:** `await wireGateCheckResults(pool)` on the recording pool; then once on a pool whose `query` rejects
- **Expected result:** The recorded statements are the migration's (first the `CREATE TABLE`); `isWired()` is true; for the rejecting pool the returned promise rejects (a failed migration is reported, the store is still set)
- **Caught if broken:** A migration that is no longer part of the wiring

### T7: old rows come back with null in the four columns (AC2)

- **Verifies:** AC2
- **Precondition:** The fake database; a row inserted through its pool with fifteen parameters whose last four are `undefined` (a row saved without the four values)
- **Action:** `readResults`, and the raw `SELECT` with the fifteen-column prefix
- **Expected result:** The returned row has the keys `product_id`, `rule_file_hash`, `rule_file_state` and `applied_settings`, each strictly `null` (not `undefined`, not missing); the other eleven values are unchanged
- **Caught if broken:** A select prefix of eleven columns, or `undefined` leaking out

### T8: the insert reads fifteen parameters per row (AC2)

- **Verifies:** the architecture bullet "its insert branch reads fifteen parameters per row"
- **Action:** `pgStore.insert` on the recording pool with two rows
- **Expected result:** One statement; the column list is the fifteen names in order (`id, tenant_id, feature_slug, story_id, stage, check_id, result, mode, rule_version, actor, recorded_at, product_id, rule_file_hash, rule_file_state, applied_settings`); the placeholders run `$1` to `$30` in two groups of fifteen; the params list has thirty values
- **Caught if broken:** A column left out of the list or a stride of eleven

### T9: two rows keep their own values on the fake database (AC2)

- **Verifies:** the fake database's insert branch
- **Action:** Insert two different rows with all fifteen values through the fake database; read both back
- **Expected result:** Each row has its own fifteen values (the second row's `product_id` is not the first's; no value is shifted)
- **Caught if broken:** A wrong stride in the fake database

### T10: the select returns all fifteen columns (AC2)

- **Verifies:** the fake database's select prefix and `pgStore.select`
- **Expected result:** The SQL sent by `select` lists the fifteen column names in the `COLUMNS` order; `readResults` returns rows with all fifteen keys, and the tenant filter and the feature filter work as before
- **Caught if broken:** A prefix mismatch, which on the fake database returns no rows

### T11: the exported method exists and passes the tenant and product (AC13)

- **Verifies:** AC13 ("the exported `latestRuleFileHash(tenantId, productId)`")
- **Expected result:** `typeof results.latestRuleFileHash === 'function'`; with a store double whose method records its arguments, the call `latestRuleFileHash('t1', 'p1')` reaches it with exactly `('t1', 'p1')` and returns the store's answer unchanged
- **Caught if broken:** Not exported, or arguments swapped

### T12: unwired and older doubles throw the unwired error (AC13)

- **Verifies:** AC13 and the Injectable adapter rule (stub defaults must throw)
- **Precondition:** The default store (no `setStore`); then `setStore({ insert, select })` (an older double with no `latestRuleFileHash`)
- **Expected result:** Both calls reject or throw with a message matching `Adapter not wired: gateCheckResultsStore`; neither returns `undefined` or `null`
- **Caught if broken:** A silent default that returns nothing, which would read as "the product has no row"

### T13: the SQL and its parameters (AC13)

- **Verifies:** AC13 ("sends ...")
- **Action:** `pgStore(pool).latestRuleFileHash('t1', 'p1')` on the recording pool
- **Expected result:** The normalised statement equals `SELECT rule_file_hash, recorded_at FROM gate_check_results WHERE tenant_id = $1 AND product_id = $2 ORDER BY recorded_at DESC LIMIT 1` and the params are `['t1', 'p1']` in that order
- **Caught if broken:** Product only, or an unordered query

### T14: the most recent row of that tenant's product only (AC13)

- **Verifies:** AC13
- **Precondition:** The fake database, wired; rows for product `p1` of tenant `t1` (two rows at different times), product `p1` of tenant `t2` (a later row with a different hash), product `p2` of tenant `t1` (a different hash)
- **Action:** `latestRuleFileHash('t1', 'p1')` and `('t2', 'p1')` and `('t1', 'p2')`
- **Expected result:** Each returns only its own tenant's and product's latest hash and time; the later row of the other tenant never leaks
- **Caught if broken:** A missing tenant filter

### T15: latest by time, not by insertion order (AC13)

- **Verifies:** AC13 (`recorded_at` is the time column)
- **Precondition:** Three rows for one product inserted with times out of order (middle time inserted last)
- **Expected result:** The result is the row with the greatest `recorded_at`
- **Caught if broken:** The last inserted or the first row returned

### T16: nothing for a product with no rows (AC13)

- **Verifies:** AC13 ("nothing for a product with no rows")
- **Expected result:** `null` (strictly, not `undefined`, not `{ hash: 'none' }`) for a product with no rows, for a product that has rows only under another tenant, and for an empty product id
- **Caught if broken:** `none` returned for a product that was never recorded, which would look like a confirmed absence

### T17: `recordedAt` is an ISO 8601 string (AC13, review 7-M2)

- **Verifies:** AC13
- **Precondition:** The store double returns `recorded_at` as a `Date` (as the real database driver does); the fake database returns the stored ISO text
- **Expected result:** In both cases `recordedAt` is a string equal to `new Date(value).toISOString()`; the keys are exactly `hash` and `recordedAt`
- **Caught if broken:** A `Date` object returned to the caller. See the notes: the story does not say whether the store method or the exported function converts

### T36: the real hash through the gate confirm (AC4)

- **Verifies:** AC4 end to end
- **Precondition:** `confirmWeb`: the reader returns the `valid` file text with CRLF line endings; a failing or passing discovery artefact; a product `p1`
- **Action:** `handlePostGateConfirm` for stage `discovery`
- **Expected result:** Every saved row has state `file` and `rule_file_hash` equal to the resolver's `hash` and to `hashRuleText` of the same text (the hash is over the normalised text, so the CRLF form and the LF form give the same value)
- **Caught if broken:** A hash of different bytes, or one computed a second time in the handler

### T37: the absences through the gate confirm (AC5)

- **Verifies:** AC5 end to end
- **Precondition:** Three journeys: product with the reader returning `no-file`; a product with no repository set; a journey with no product
- **Expected result:** Saved rows carry `no-file`, `no-repository`, `no-product` and hash `none` respectively
- **Caught if broken:** A state mapped to the wrong word

### T38: product id and no product through the gate confirm (AC6, AC6b, review 7-L5)

- **Verifies:** AC6 and AC6b at the handler
- **Precondition:** One journey with product `p1`, one with none
- **Expected result:** First journey: every row `product_id` `p1`. Second journey: every row `product_id` strictly `null` and `rule_file_state` `no-product`
- **Caught if broken:** The handler not passing `journey.productId || null`

### T39: the handler passes `productId` as its own argument (AC6, review 6-H1)

- **Verifies:** AC6 and the touchpoint on `journey.js`
- **Precondition:** The `runAndRecord` spy
- **Expected result:** The spy's argument has `productId` equal to the journey's product id (`p1`), or `null` for a journey with none; `rules` is the resolver's object and carries no product id field the handler could have used instead
- **Caught if broken:** The product id taken from anywhere else

### T40: the rejected setting and unknown key through the confirm (AC7)

- **Verifies:** AC7 end to end
- **Precondition:** The reader returns `rejected-and-unknown`
- **Expected result:** The saved `applied_settings` has the rejection (setting, value given, floor), the not recognised keys and `schemaVersion` 1, exactly the six keys
- **Caught if broken:** A recording that does not reach the real resolver's output

### T41: a raised minimum at the definition stage through the confirm (AC9)

- **Verifies:** AC9 end to end
- **Precondition:** The reader returns a file raising `acceptanceCriteriaMinimum`; a definition artefact; stage `definition`
- **Expected result:** `appliedToVerdict` `true` in every row
- **Caught if broken:** The flag lost between the resolver and the recording

### T42: a stricter mode at discovery through the confirm (AC9b)

- **Verifies:** AC9b end to end
- **Precondition:** The reader returns `discovery-block`; stage `discovery`; a failing artefact
- **Expected result:** `appliedToVerdict` `false` and every row's `mode` `block` (the effective mode); the 422 is returned as in gac-s10c2
- **Caught if broken:** The platform mode recorded, or the flag true

### T43: an unreadable file records nothing (AC10, first row)

- **Verifies:** AC10
- **Precondition:** The reader returns an unreadable result (for example the class `fetch-failed`)
- **Expected result:** The refusal status and body of gac-s10b1c1; zero rows in the fake database; the `runAndRecord` spy was never called
- **Caught if broken:** A row saved with a state such as `unreadable`

### T44: a malformed file records nothing (AC10, second row)

- **Verifies:** AC10
- **Precondition:** The reader returns `{ not json`
- **Expected result:** As T43 with the malformed refusal
- **Caught if broken:** A row saved for a malformed file

### T45: a failed save says Not recorded and not the refusal sentence (AC11)

- **Verifies:** AC11
- **Precondition:** A valid read; the store's `insert` rejects; request with `Accept: text/html`
- **Action:** Confirm, then `handleGetGateNotice` for the held notice
- **Expected result:** The confirm redirects to the notice page; the page body contains `Not recorded` (the existing text `Not recorded: the results of the rule checks for this stage could not be saved.`) and does not contain `this refusal stops the move on to the next stage`
- **Caught if broken:** The two messages confused

### T46: the refusal does not say Not recorded (AC11, the other direction)

- **Verifies:** AC11 (the refusal message contains `this refusal stops the move on to the next stage`; the Not recorded notice never does)
- **Precondition:** A modes-blocked failing discovery (gac-s10c2's 422), and an unreadable-file refusal
- **Expected result:** Both bodies contain the refusal sentence (the blocked one the sentence from gac-s10c2; the unreadable one the phrase in `_RULE_FILE_TAIL`'s family as built) and neither contains the text `Not recorded`
- **Caught if broken:** A merged message
- **Note:** If the unreadable refusal text in the built code does not contain the exact phrase, only the blocked 422 is asserted and the owner is told (see notes)

### T47: test mode, fake database, no reader (AC12)

- **Verifies:** AC12
- **Precondition:** `NODE_ENV=test`; the fake database wired; the reader not wired; a product `p1`
- **Action:** Confirm discovery
- **Expected result:** Every row's `rule_file_state` is `not-read-test-mode` and `rule_file_hash` is `none`; with the store unwired and the same environment `runAndRecord` still returns `{ ran: false }` and saves nothing
- **Caught if broken:** A different state, or rows saved with no store

### T53: results stay append-only (rule, product constraint 5)

- **Verifies:** the append-only rule
- **Action:** Run a confirm, `readResults`, `latestRuleFileHash` and the migration on the recording pool
- **Expected result:** Every statement starts with `SELECT`, `INSERT`, `CREATE` or `ALTER`; none contains `UPDATE`, `DELETE` or `TRUNCATE`; the store object has no update or delete method
- **Caught if broken:** A statement that changes or deletes a result

### Table: AC14, the check list stays true to the code (hygiene and regression)

| Test | Kind | What it does |
|------|------|--------------|
| T48 | Hygiene | Runs `node scripts/check-gate-list.js` as a child process; expects exit code 0 and the last line `OK` |
| T49 | Hygiene | Reads `governance/check-list.json`; for every entry citing `src/web-ui/routes/journey.js` or `src/web-ui/modules/gate-check-results.js` confirms the line at the cited number of the real file (read with CRLF normalised to LF) contains the cited text; at least 14 `journey.js` entries still exist |
| T50 | Hygiene (control) | Inserts one line near the top of the real `journey.js` text in memory and applies T49's check; expects at least one entry to fail, so the check can fail |
| T51 | Regression | Runs `node tests/check-gac-s4-web-check-results.js`, `node tests/check-gac-s1-check-list.js`, `node tests/check-gac-s10c2-web-modes.js` and `node tests/check-gac-s10b1c1-confirm-refusal.js` as child processes; expects exit 0 for each, so the new columns, the extra argument and the moved lines break none of them |
| T52 | Hygiene (Category F) | Runs `node scripts/check-journey-fixture-usage.js tests/check-gac-s10b2a-rule-columns.js`; expects exit code 0 |

- **Verifies:** AC14 (T48, T49, T51 pass today as regression guards and fail if the build moves a cited line without updating the list; T50 proves they can fail; T52 is a hygiene check on the new test file itself)
- **Caught if broken:** Edits to `journey.js` (the `productId` argument) or `gate-check-results.js` shift cited lines in `governance/check-list.json`

---

## NFR Tests

### N1: the lookup uses the new index

- **NFR addressed:** Performance ("the hash lookup uses the new index")
- **Measurement method:** From the recording pool, read the lookup statement and the index statement; confirm the lookup filters by `tenant_id` and `product_id` and orders by `recorded_at`, which are the index's three columns in order. No timing is measured
- **Pass threshold:** The filter columns and the order column match the index's columns exactly
- **Tool:** Node assert on SQL text (a real query plan is the stated gap)

### N2: tenant scope and no file text stored

- **NFR addressed:** Security
- **Measurement method:** `latestRuleFileHash`'s SQL carries `tenant_id = $1` and the call passes the tenant first; across a full confirm with a canary token `tok-CANARY` in the session and the canary note of T34 in the file, scan every column of every saved row
- **Pass threshold:** Neither canary appears in any column; no row holds the file text; another tenant's rows are never returned (T14)
- **Tool:** Node assert

### N3: every row of a file run is fully described

- **NFR addressed:** Audit
- **Measurement method:** Confirm a stage with a readable file for a product, then read every saved row
- **Pass threshold:** Every row has non-null `product_id`, `rule_file_hash` (not `none`), `rule_file_state` `file` and a parseable `applied_settings`; the `rule_version` and `actor` columns of the earlier story are still present
- **Tool:** Node assert

Accessibility: not applicable (no screen), so no test.

---

## Out of Scope for This Test Plan

- Reading, caching and refusing (gac-s10b1a to gac-s10b1c2); the view and its notices (gac-s10b2b, gac-s10c4a); using the settings in verdicts (gac-s10c1a); the stricter modes themselves (gac-s10c2).
- Rows written by the board's Advance relay (it calls the same handler; the relay's own tests are in gac-s10b1c2).
- Writing or choosing a real PG test instance (see the gap).

---

## Criteria that need a story edit

No criterion is untestable. Notes for the owner and for definition of ready:

1. **Real PG proof (AC1 to AC3).** The suite cannot run the migration on a real database. DoR must accept the gap or name a real PG check. Suggested edit: either name a scenario in the differential harness that DoR will add, or state "stated gap, accepted".
2. **AC15, which 20 are kept (7-L3).** T33 pins "the first 20 in file order, dropped count not recorded". Suggested edit: say so in AC15.
3. **AC15, control characters (7-L2).** T35 pins "stored as JSON text, which escapes them". Suggested edit: one sentence in the Security NFR, so gac-s10c4a knows whether it receives raw or replaced text.
4. **AC13, who converts `recordedAt` (T17).** The real driver returns a `Date`; the story says the exported function returns an ISO 8601 string. Suggested edit: say whether `pgStore.latestRuleFileHash` or the exported function converts (the test checks only the exported function's result).
5. **AC11 and the refusal sentence (T46).** The story says the refusal message contains `this refusal stops the move on to the next stage`. That phrase is certain for the gac-s10c2 blocked 422; the gac-s10b1c1 unreadable and malformed refusal texts must be checked against the built wording at build time. If they do not contain it, the story's statement is wrong for them and needs an edit.
6. **AC6b is asserted through the gate confirm (7-L5).** T38 does this; T23 is the function-level companion.
7. **6-M5 stays open.** `runAndRecord` without `rules`: no test until the owner decides (T54 reserved).

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| Real PG behaviour of the migration and the lookup | The fake database treats the new statements as no-ops | SQL text tests T1 to T6, T13, N1; optional manual step in the verification script; DoR decision |
| Cited lines in `check-list.json` | The edits move lines in `journey.js` and `gate-check-results.js` | T48 to T51 |
| Hand-rolled requests | `journey.js` tests must use the shared fixture | T52 |
| Windows line endings | A committed file read on Windows may carry CRLF | Every test that reads a committed file normalises CRLF to LF first |
| Fake and real insert shapes differing | The fake database edits (fifteen parameters, fifteen columns) must match `pgStore` | T8 to T10 compare the SQL text and the fake database's behaviour on the same rows |
| Existing tests that count columns or parameters | The older gac-s4 test passes eleven-column rows | T51 runs it unchanged |
