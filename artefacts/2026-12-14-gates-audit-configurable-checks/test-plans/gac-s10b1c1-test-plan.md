## Test Plan: Refuse the move on, in the gate confirm and the stories route, when an organisation's rule file cannot be read or is malformed

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1c1.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-18

Tests are specifications written before the code; each is expected to fail until the story is built, except where marked as a regression guard. Abbreviations used here: AC (acceptance criterion), NFR (non-functional requirement), HTTP (hypertext transfer protocol), CSRF (cross-site request forgery token check), JSON (JavaScript Object Notation). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file as plain Node. Proposed test file: `tests/check-gac-s10b1c1-confirm-refusal.js` (plain Node, `assert`, same shape as `tests/check-gac-s4-web-check-results.js`). It drives the real `handlePostGateConfirm` and `handlePostStories` in `src/web-ui/routes/journey.js` with the real resolver chain from gac-s10a1, gac-s10a2, gac-s10b1a and gac-s10b1b (`resolveTenantRules`, the cache, the reader seam), using doubles only at the three seams those stories created (the file reader, the root listing, the clock) and a fake database pool. Because the test file requires `journey.js`, it must build its requests with the shared fixture `tests/helpers/journey-fixture.js` (Category F, enforced by `node scripts/check-journey-fixture-usage.js`). No end-to-end browser test: the story names no Playwright spec and its refusal is JSON, not a screen (the page and the board are gac-s10b1c2).

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | A checked-stage confirmation calls `resolveTenantRules` once and hands `runAndRecord` the one `resolvedRules` object as `rules` (five stages) | — | 5 | — | — | — | 🟢 |
| AC2 | A stage with no rule checks never reads the file and is never refused (three stages) | — | 3 | — | — | — | 🟢 |
| AC3 | Each refusal class gets its fixed status and error; none is 403 (ten rows) | — | 10 | — | — | — | 🟢 |
| AC4 | A refusal calls neither `runAndRecord` nor records any check result (two kinds) | — | 2 | — | — | — | 🟢 |
| AC5 | The refusal event is logged with class or reason, `reason: 'tenant-mismatch'` for that class, and no token, path or file text | — | 3 | — | — | Log destination not stated, see plan | 🟡 |
| AC6 | The message says the stage is already recorded complete and its artefact committed and that the refusal stops the move on (and that is true) | — | 3 | — | — | — | 🟢 |
| AC7 | The message begins `Rule file governance/tenant-rules.json` and, for malformed, gives the gac-s10a1 reason (eight reasons plus unreadable) | — | 9 | — | — | — | 🟢 |
| AC8 | The message contains exactly the recovery sentence of each of ten rows | — | 10 | — | — | — | 🟢 |
| AC9 | No refusal message contains the word "refresh" | — | 1 | — | — | — | 🟢 |
| AC10 | With `_stageDone` already true the move on is refused | — | 1 | — | — | — | 🟢 |
| AC11 | With `_stageDone` not set the move on is refused | — | 1 | — | — | — | 🟢 |
| AC12 | After a refused definition confirm, posting stories returns the same refusal and does not start review; the guard lets other states proceed | — | 7 | — | — | Stage condition for a journey without `definition` is stated only in the architecture text | 🟡 |
| AC13 | A journey with no `productId` is `no-product`, not refused, and the stories route proceeds | — | 2 | — | — | — | 🟢 |
| AC14 | `check-gate-list.js` and the tests that run it pass with `governance/check-list.json` updated | — | 5 | — | — | Regression guard: passes today, see plan | 🟡 |

Test counts by kind: 0 unit, 62 integration (real handler, real resolver chain, doubles at the seams), 1 hygiene check, 5 NFR tests, 0 end-to-end. The story has no pure function of its own to unit test; its logic lives in the handler.

---

## Coverage gaps

No acceptance criterion is left without an automated test. No criterion depends on browser layout. AC14 cannot fail before the implementation unless the implementation moves cited lines, so it is a guard; a negative control (T60) proves the guard is able to fail.

| Gap | AC | Gap type | Reason | Handling |
|-----|----|----------|--------|----------|
| Where the log line goes | AC5 | Untestable-by-nature as written | The story says "logged" without naming the destination | The test captures every `console` method; if the builder logs through another channel (analytics) the plan is updated at definition of ready |
| A real GitHub outage | AC3 | External-dependency | Cannot be provoked in a plain Node test | Doubles stand in; the real adapter is covered in gac-s10b1a and gac-s10b1c2 |

---

## Test Data Strategy

**Source:** Synthetic (every test builds its own data); mocked external services
**PCI/sensitivity in scope:** No
**Availability:** Available now
**Owner:** Self-contained

The fixtures follow `tests/check-gac-s4-web-check-results.js`: a temporary folder (`fs.mkdtempSync`) holding one passing artefact per checked stage (the passing discovery, benefit-metric, definition, test-plan and definition-of-ready files copied from that test's constants, plus the story, test plan and review files the definition-of-ready check refers to), a fresh `journey.js` and `journey-store.js` for each test (delete from `require.cache`), a journey created with `createJourney`, `setJourneyFields(id, { tenantId, productId })` and `setActiveSession`, and a session object with `done: true`, `skillName`, `artefactPath` and `artefactContent`. The results store is wired to `createFakeTestDb()` from `src/web-ui/adapters/fake-test-db.js` so a test can read back what was recorded (`readResults`). The product lookup uses a fake pool whose `query(sql, params)` answers `SELECT repo_provider, repo_owner, repo_name FROM products WHERE product_id = $1 AND tenant_id = $2` from an in-test table and counts every call. The resolver is not replaced; instead the file reader is the double set with `setReadTenantRulesFile` and the root listing the double set with `setCheckRepositoryReadable` (gac-s10b1a), both returning the real shapes (`{ outcome: 'text', text }`, `{ outcome: 'unreadable', class }`, `{ outcome: 'readable' }`).

How each refusal row is produced through the real chain (so every status is reached the way production reaches it):

| Row | How it is produced |
|-----|--------------------|
| malformed | reader returns `{ outcome: 'text', text: '{"schemaVersion": 1, "FILE-TEXT-CANARY"' }` (invalid JSON) |
| repository-not-visible, fetch-failed, timeout, not-a-file | reader returns `{ outcome: 'unreadable', class }` |
| reader-not-wired | no reader wired and `process.env.NODE_ENV` set to `production` for the call (restored after) |
| product-not-found | pool returns no row for the product id |
| provider-unsupported | pool returns a row with `repo_provider: 'gitlab'` |
| lookup-failed | `pool.query` throws |
| tenant-mismatch | the journey's `tenantId` is `tenant-a` and the session's tenant is `tenant-b` |

Spies: `runAndRecord` is wrapped on the `gate-check-results` module export, and `resolveTenantRules` on the `tenant-rules` module export, before `journey.js` is required fresh, so the spy is in place whether `journey.js` reads the function through the module object or destructures it at load. The spy records its arguments, its return value, and calls through. Counting the tenant-scoped product query gives an independent count of `resolveTenantRules` calls (the lookup is not cached and runs on every resolve). Tokens contain the string `TOKEN-CANARY`; the malformed text contains `FILE-TEXT-CANARY`; the artefact path and the temporary folder path are searched for in logs.

### Data requirements per AC

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1, AC2, AC13 | Passing artefacts for five checked stages and three unchecked stages | Synthetic | None | Pass artefacts so a refusal is never confused with a validation failure |
| AC3 to AC11 | The ten rows above, a fake results store, log capture | Synthetic | None | |
| AC12 | A journey whose `completedStages` includes `definition`, a stories form body | Synthetic | None | Stories route needs a CSRF token in the body |
| AC14 | The real `governance/check-list.json`, `journey.js` and the two named tests | Repository files | None | Read only |

### PCI / sensitivity constraints

None.

### Gaps

None.

---

## Integration Tests

Common setup for every handler test (called `confirmWith(row, opts)`): journey with `productId` `11111111-1111-4111-8111-111111111111` and `tenantId` `tenant-a`; session `tenantId` `tenant-a`, `login` `alice`, `accessToken` `tok-TOKEN-CANARY`; request body `{ _csrf: 'c' }`; the handler is called as `handlePostGateConfirm(req, res, pool)`. Each test restores `NODE_ENV`, the console and the doubles.

### Table: AC1, one resolve and one `rules` object, for each of the five checked stages

| Test | Stage confirmed |
|------|-----------------|
| T1 | discovery |
| T2 | benefit-metric |
| T3 | definition |
| T4 | test-plan |
| T5 | definition-of-ready |

- **Verifies:** AC1
- **Precondition:** Reader double returns a valid file (`{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":4}}`), passing artefact for the stage, `_stageDone: true`
- **Action:** Confirm the stage
- **Expected result:** The `resolveTenantRules` spy was called exactly once and the tenant-scoped product query ran exactly once; the `runAndRecord` spy was called once and its argument has a `rules` property that is the identical object (`===`) to the one the resolver spy returned, with `state` `file`
- **Caught if broken:** A handler that never calls the resolver, that calls it twice (for example once for the check and once for the message), that builds its own object, or that passes `rules` under another name fails the matching assertion

### Table: AC2, a stage without rule checks is never read or refused

| Test | Stage |
|------|-------|
| T6 | review |
| T7 | design |
| T8 | ideate |

- **Verifies:** AC2
- **Precondition:** Reader double returns `{ outcome: 'unreadable', class: 'fetch-failed' }` (it would refuse a checked stage); passing artefact for the stage
- **Action:** Confirm the stage
- **Expected result:** The response is not a refusal (status is not 422, 502, 503 or 504 and the body has no `rule-file-` error); the resolver spy and the reader double were called zero times; the product query ran zero times
- **Caught if broken:** A read placed before the stage check refuses (or reads for) every stage, which is the failure the third review run found ("every confirm refused")
- **Edge case:** If the minimal fixture cannot confirm `design` or `ideate` (their confirm path may need more session fields), the builder adjusts the fixture; the assertion stays

### Table: AC3, status and error for each refusal class

Common expected result: the response status and the parsed JSON body `error` are as in the row; the body has the three keys `error`, `message` and `detail`; `detail` is the class (unreadable rows) or the reason (malformed row); the status is never 403.

| Test | Row | Status | `error` |
|------|-----|--------|---------|
| T9 | malformed | 422 | `rule-file-malformed` |
| T10 | repository-not-visible | 502 | `rule-file-unreadable` |
| T11 | fetch-failed | 502 | `rule-file-unreadable` |
| T12 | timeout | 504 | `rule-file-unreadable` |
| T13 | not-a-file | 422 | `rule-file-unreadable` |
| T14 | tenant-mismatch | 404 | `rule-file-unreadable` |
| T15 | reader-not-wired | 503 | `rule-file-unreadable` |
| T16 | product-not-found | 503 | `rule-file-unreadable` |
| T17 | provider-unsupported | 503 | `rule-file-unreadable` |
| T18 | lookup-failed | 503 | `rule-file-unreadable` |

- **Verifies:** AC3
- **Precondition:** Checked stage `discovery`, `_stageDone: true`, the row's setup from the data strategy table
- **Caught if broken:** Any wrong status, a 403 for a repository that is not visible (which the board relay would turn into "the security token is missing"), or a missing `detail` fails its own row. A single status for all classes fails nine rows

### Table: AC4, a refusal does not run or record the checks

| Test | Kind |
|------|------|
| T19 | malformed |
| T20 | unreadable (`repository-not-visible`) |

- **Verifies:** AC4
- **Action:** Confirm `discovery` with a failing-by-design setup and the results store wired to the fake database
- **Expected result:** The `runAndRecord` spy was never called; `readResults` for the tenant and feature returns zero rows
- **Caught if broken:** A refusal placed after `runAndRecord` records the checks (spy count 1, rows present)

### Table: AC5, the refusal event

Common precondition: all `console` methods captured; the session token contains `TOKEN-CANARY`; the malformed text contains `FILE-TEXT-CANARY`.

| Test | Kind | Expected event line |
|------|------|---------------------|
| T21 | malformed | One JSON line whose `event` is `rule_file_malformed`, carrying the reason |
| T22 | unreadable (`fetch-failed`) | `event` `rule_file_unreadable`, carrying the class |
| T23 | tenant-mismatch | `event` `rule_file_unreadable` with `reason: 'tenant-mismatch'` |

- **Verifies:** AC5
- **Expected result:** Exactly one such event line per refusal; no captured line contains `TOKEN-CANARY`, `FILE-TEXT-CANARY`, the absolute temporary folder path or the artefact's relative path
- **Caught if broken:** No event, the wrong event name, a missing `reason` for tenant-mismatch, or a log line that includes the request path, session or file text each fail an assertion

### Table: AC6, the message says what is true

| Test | Kind |
|------|------|
| T24 | malformed |
| T25 | unreadable (`repository-not-visible`) |
| T26 | the message is true: after a refusal with `_stageDone` unset, the journey's `completedStages` includes the stage (the stage really is recorded complete) |

- **Verifies:** AC6
- **Expected result (T24, T25):** `message` contains the exact text `The stage is already recorded as complete and its artefact committed; this refusal stops the move on to the next stage.`
- **Expected result (T26):** With `_stageDone` unset the handler's own stage block completes the stage before refusing; `journey.completedStages` contains an entry for the stage, and no redirect to the next stage was sent
- **Caught if broken:** A message that omits the sentence, or a refusal that fires before the stage is recorded (which makes the sentence false), fails

### Table: AC7, the message begins with the file name and gives the reason

| Test | Reader returns | Expected beginning |
|------|----------------|--------------------|
| T27 | text not valid JSON | `Rule file governance/tenant-rules.json is malformed: not valid JSON.` |
| T28 | empty text | `... is malformed: the file is empty.` |
| T29 | text `[]` | `... is malformed: the file is not a JSON object.` |
| T30 | JSON with no `schemaVersion` | `... is malformed: schemaVersion is missing or not 1.` |
| T31 | JSON with a `__proto__` key | `... is malformed: the file holds a forbidden key.` |
| T32 | JSON with a repeated key | `... is malformed: the file holds a duplicate key.` |
| T33 | text over 10240 bytes | `... is malformed: the file is over 10240 bytes.` |
| T34 | reader reports `too-large` | `... is malformed: the file is over 1 MB and cannot be read.` |
| T35 | unreadable (`timeout`) | `Rule file governance/tenant-rules.json: ` |

- **Verifies:** AC7 (the reason texts are gac-s10a1's, quoted verbatim; they never echo file content)
- **Common expected result:** `detail` equals the reason text; `message` does not contain any key or value from the submitted file
- **Caught if broken:** A message that starts differently, drops the reason, or echoes file content fails its row

### Table: AC8, the exact recovery sentence for each of ten rows

Each row asserts `message` is exactly: `Rule file governance/tenant-rules.json: <sentence> The stage is already recorded as complete and its artefact committed; this refusal stops the move on to the next stage.` for the nine unreadable classes, and `Rule file governance/tenant-rules.json is malformed: not valid JSON. <malformed sentence> The stage is already ...` for malformed. The sentences are copied from the story's message paragraph into constants in the test.

| Test | Row | Sentence |
|------|-----|----------|
| T36 | repository-not-visible | Your sign-in cannot see this repository, or it is empty. Ask a repository owner to give you access, then confirm again. |
| T37 | fetch-failed | GitHub refused or failed the request (for example an expired sign-in, a rate limit, or an organisation approval or single sign-on restriction that answers 403). Sign in again, or ask an organisation owner to approve the application, then confirm again. |
| T38 | timeout | GitHub did not answer in time. Confirm again in a minute. |
| T39 | not-a-file | governance/tenant-rules.json is a folder, a link or a submodule. Replace it with a plain file, then confirm again. |
| T40 | reader-not-wired | The platform could not read rule files (a configuration fault). Tell your platform team. |
| T41 | product-not-found | This journey's product could not be found for your organisation. Tell your platform team. |
| T42 | provider-unsupported | This product's repository is not on GitHub, and rule files can only be read from GitHub. Tell your platform team. |
| T43 | lookup-failed | The platform could not look up this product (a database fault). Tell your platform team. |
| T44 | tenant-mismatch | This journey does not belong to your organisation. Check that you are signed in to the right organisation. |
| T45 | malformed | Fix the file at governance/tenant-rules.json and commit it; it is read again automatically within 5 minutes (another server can take that long too), then confirm again. |

- **Verifies:** AC8
- **Caught if broken:** Any changed word, a sentence on the wrong class or a missing recovery step fails its row. Exact string equality is used deliberately, because gac-s10b2b reuses the sentences word for word

### T46: no refusal message contains the word "refresh"

- **Verifies:** AC9
- **Action:** Produce all ten refusals (the rows of T36 to T45) and check each whole response body
- **Expected result:** No body matches `/refresh/i`
- **Caught if broken:** A message that points to a button that does not exist yet (the button arrives with gac-s10b2b) fails

### T47: the production sequence, `_stageDone` already true, still refuses

- **Verifies:** AC10
- **Precondition:** The stage was completed earlier the way `skills.js` does it (`store.completeStage` called and `session._stageDone = true`), reader returns `unreadable` `repository-not-visible`
- **Action:** Confirm the checked stage
- **Expected result:** 502 with error `rule-file-unreadable`; no `Location` header (no redirect to the next stage); `activeSkill` of the journey unchanged; `runAndRecord` not called
- **Caught if broken:** A read placed inside the `if (!session._stageDone)` block never runs here, so the confirm would pass with a 303

### T48: `_stageDone` not set still refuses

- **Verifies:** AC11
- **Precondition:** `_stageDone` unset; reader returns `unreadable` `fetch-failed`
- **Action:** Confirm
- **Expected result:** 502 `rule-file-unreadable`, no redirect to the next stage, `runAndRecord` not called
- **Caught if broken:** A read placed only outside the block fails T47 or this test depending on which way it is wrong

### Table: AC12, the stories route guard

Common setup: journey with `completedStages` containing `definition`, request body `{ _csrf: 'c', stories: 's1\ns2' }`, handler `handlePostStories(req, res)` (no pool argument: the resolver takes `getDbPool()` from `export-data-source.js`, which the test wires with the fake pool using `setDbPool`). A refused response is the same status and the same body as the confirm refusal for that row; review is "not started" when no `/skills/review/sessions/` redirect was sent, no HTML session was registered (the registration spy was not called) and `activeSkill` is unchanged.

| Test | Reader state | Expected |
|------|--------------|----------|
| T49 | malformed text | 422, the same body as T9's, review not started |
| T50 | unreadable `repository-not-visible` | 502, the same body as T10's, review not started |
| T51 | tenant-mismatch (journey tenant differs from session tenant) | 404, the same body as T14's, review not started |
| T52 | valid file (state `file`) | 303 to `/skills/review/sessions/<id>/chat`: proceeds |
| T53 | repository readable, no file (state `no-file`) | proceeds as T52 |
| T54 | product with no repository (state `no-repository`) | proceeds as T52 |
| T55 | the journey has not completed `definition` and the reader would refuse | the reader double is never called (the guard applies only when `definition` is completed) and the route behaves as it does today |

- **Verifies:** AC12 and the stories-route guard paragraph
- **Caught if broken:** No guard lets T49 to T51 start review (the bypass the story exists to close); a guard that refuses everything fails T52 to T54; a guard that also reads for journeys that never completed definition fails T55
- **Note:** the test does not assert whether the story list was stored before the guard; the story says only that review is not started

### Table: AC13, a journey with no product

| Test | Case |
|------|------|
| T56 | Confirm `discovery` for a journey with no `productId`: not refused; `runAndRecord` receives `rules` with `state` `no-product`; platform values (criteria 3, Given/When/Then 3) in `rules.settings`; the reader and the product query were not called even though the reader double would refuse |
| T57 | `handlePostStories` for the same journey after `definition`: proceeds (303 to review) and the reader was not called |

- **Verifies:** AC13
- **Caught if broken:** Treating a missing product as a failure refuses every product-less journey; falling back to `no-repository` fails the `state` assertion

### Table: AC14, the check list stays true to the code

| Test | What it does |
|------|--------------|
| T58 | Runs `node scripts/check-gate-list.js` as a child process; expects exit code 0 |
| T59 | Reads `governance/check-list.json`; for every entry whose `source.file` is `src/web-ui/routes/journey.js`, confirms the line at `source.line` of the real file contains `source.text`, and that at least 14 such entries still exist |
| T60 | Negative control: takes the real `journey.js` text, inserts one blank line at the top in memory, and applies the T59 check; expects at least one entry to fail (proves the check can fail when a line moves) |
| T61 | Runs `node tests/check-gac-s4-web-check-results.js` as a child process; expects exit code 0 (it runs the gate-list check at about line 935) |
| T62 | Runs `node tests/check-gac-s1-check-list.js` as a child process; expects exit code 0 |

- **Verifies:** AC14. This is a regression guard: T58, T59, T61 and T62 pass today and fail only if the implementation moves a cited line or changes a quoted line without updating `governance/check-list.json` (including the web notes about line 176 and its siblings). T60 is the proof the guard can fail.

### T63: the new test file does not hand-roll a request (hygiene)

- **Verifies:** the Category F rule named in the story's touchpoints
- **Action:** Runs `node scripts/check-journey-fixture-usage.js tests/check-gac-s10b1c1-confirm-refusal.js`
- **Expected result:** Exit code 0 (the file imports `tests/helpers/journey-fixture.js`)
- **Caught if broken:** A test file that defines its own request object is flagged

The eight existing tests that drive this handler with a product id and hand-rolled pools (`check-acdg-s1-commit-guard.js`, `check-acdg-s2-durability-signal.js`, `check-das-s1-commit-artefact-git-fallback.js`, `check-dcuf-s1-github-commit-real-completion-point.js`, `check-jrf-s2-register-product-feature-journeys.js`, `check-s3.3-advisory-wip-limits.js`, `check-wsap-s3-multi-story-commit-and-no-review-rerun.js`, `check-wsd-s4-pipeline-state-owner-repo-resolution.js`) are not re-run inside this file; they run in `npm test`, and their audit is owned by gac-s10b1a.

---

## NFR Tests

### N1: a cached read adds under 50 ms to a confirmation

- **NFR addressed:** Performance
- **Measurement method:** Warm the cache and the person's reachability record, then time 21 calls to `resolveTenantRules` with the real clock and immediate doubles; take the median
- **Pass threshold:** Median under 50 ms. The uncached read bound of 1500 ms is the reader's deadline, tested in gac-s10b1a AC11 (a slow local fake GitHub server); here the `timeout` class is shown to become 504 by T12
- **Tool:** Node `process.hrtime.bigint()`

### N2: refusal logs carry no token, path or file text, for all ten refusals

- **NFR addressed:** Security
- **Measurement method:** Run all ten refusals with the canaries of the data strategy and captured `console`; search every captured line
- **Pass threshold:** Zero matches of `TOKEN-CANARY`, `FILE-TEXT-CANARY`, the temporary folder path or the artefact path
- **Tool:** Node assert

### N3: tenant isolation holds on the refusal path

- **NFR addressed:** Security (tenant isolation)
- **Measurement method:** Journey of `tenant-a`, session of `tenant-b`, a product row that exists only for `tenant-a`
- **Pass threshold:** 404; the reader double is never called and no product query was made with `tenant-a`'s product id for `tenant-b`'s tenant id (every recorded query's second parameter is the journey or session tenant that matched, never mixed)
- **Tool:** Node assert

### N4: the refusal message is plain text read in order

- **NFR addressed:** Accessibility
- **Measurement method:** For the ten refusals, check that `message` is one string, contains no `<`, `>` or `&` characters and no line breaks, and that the file name comes before the sentence, which comes before the "already recorded as complete" sentence (by index)
- **Pass threshold:** All ten pass
- **Tool:** Node assert

### N5: each refusal is logged once with its class or reason

- **NFR addressed:** Audit
- **Measurement method:** For each of the ten rows count captured event lines
- **Pass threshold:** Exactly one event line per refusal, naming its class (or the malformed reason, or `tenant-mismatch` as the reason)
- **Tool:** Node assert

---

## Out of Scope for This Test Plan

- The board relay, the board message, the journey page for the refusal, the real wiring in `server.js` and the two-tenant wiring test (gac-s10b1c2).
- Resolving, reading and caching (gac-s10b1a, gac-s10b1b); recording the state with results and the gates view (gac-s10b2a, gac-s10b2b); applying settings to verdicts (gac-s10c stories).
- Stages without rule checks beyond the three rows of AC2; making a product required for a new journey (`gac-s10-require-product`, not written); moving the read into `skills.js`.
- A refresh button or any wording about refreshing (T46 asserts it is absent).

---

## Criteria that need a story edit

No criterion is untestable. Notes for the owner and for definition of ready:

1. **AC5 "the event ... is logged".** The destination is not stated. The tests capture `console` output; if the builder uses another channel the capture point changes. Suggested edit: say "written to the server log as one JSON line".
2. **AC14 cannot fail before the implementation.** It is a guard (T58 to T62); T60 is its proof of life.
3. **AC12 / architecture text.** "The guard applies when the journey has completed `definition`" does not say what happens otherwise. T55 pins "the guard does nothing and the route behaves as today"; confirm that is intended.

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| Log destination (AC5) | Not stated in the story | Console capture; adjust at definition of ready |
| `ideate` and `design` rows of AC2 may need a richer fixture | Their confirm path was not read in full | The assertion (no read, no refusal) stays; the fixture is the builder's to complete |
| `NODE_ENV` changes inside one process | T15 needs a non-test environment | Set and restore around the single call; the same pattern as the `H1` tests in `tests/check-gac-s4-web-check-results.js` |
| Spies depend on module-property replacement | `journey.js` may bind the functions at load | The spies are installed before `journey.js` is required fresh, so both binding styles work |
| Existing tests may break when the handler reads the file | Eight tests hand-roll pools that return no rows for the new query | Owned by gac-s10b1a (test mode returns `not-read-test-mode` before any query); `npm test` runs them |
| Release order risk | This story alone makes every checked confirmation depend on a GitHub read | Stated in the story; it ships with gac-s10c1a or gac-s10c1a follows promptly |
