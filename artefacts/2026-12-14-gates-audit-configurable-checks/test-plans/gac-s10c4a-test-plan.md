## Test Plan: Show the organisation's settings beside the platform's, with rejections and the file's hash, on the gates view

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c4a.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-19
**Review status:** PASS, run 8 (`review/gac-s10c4a-review-8.md`; 0 HIGH; its 4 MEDIUM findings 8-M1 to 8-M4 were applied to the story). Run 7 (`review/gac-s10c4a-review-7.md`) findings answered in the story. The story is released together with gac-s10b2b1, gac-s10b2b2 and gac-s10c4b (all four are held with `releaseReady: false` until the whole group is ready).

Tests are specifications written before the code; each is expected to fail until the story is built, except where marked as a regression guard, a control, or a check on a fixture that already exists. Abbreviations used here: AC (acceptance criterion), NFR (non-functional requirement), ADR (architecture decision record), HTML (hypertext markup language), CSS (cascading style sheets), HTTP (hypertext transfer protocol), JSON (JavaScript Object Notation), ISO 8601 (the international date and time text format), CRLF (the Windows carriage return and line feed line ending), LF (the line feed line ending), DoR (definition of ready), SVG (scalable vector graphics), SHA-256 (the hash function behind every rule file hash), B2 (the CLAUDE.md rule that every criterion that only a browser rendering CSS layout can verify is classified at DoR), MC-SEC-01 (the mandatory security constraint on unsanitised text), D1 to D4 (owner decisions on the view, recorded in `reference/gac-s10-group2-owner-confirmations.md`). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file as plain Node. **Proposed test file (one file for the story):** `tests/check-gac-s10c4a-gates-settings.js` (plain Node, built-in `assert`, same shape as `tests/check-gac-s2-gates-view.js`, which sets `NODE_ENV=test`, defines a `test(name, fn)` list and builds page bodies by calling the route module directly). **Tests that read committed files normalise CRLF to LF before comparing** (the same `norm` helper `tests/check-gac-s10c2-web-modes.js` defines: `String(s).replace(/\r\n/g, '\n')`), so a Windows checkout with CRLF line endings passes. The rule file hash itself needs no help: the interpreter's own normaliser (`hashRuleText`, `src/enforcement/tenant-rules.js`) turns CRLF into LF and drops a leading byte order mark before hashing, so a fixture read from a CRLF checkout has the same hash as from an LF one (asserted in T38).

**Proposed fixture files (four new, two reused; listed in full under Test Data Strategy):** new `tests/fixtures/gac-s10c4a-rules-dor-warn.json`, `tests/fixtures/gac-s10c4a-rules-unknown-keys.json`, `tests/fixtures/gac-s10c4a-rules-high.json`, `tests/fixtures/gac-s10c4a-rules-note.json`; reused (verified to exist and to interpret as the story needs) `tests/fixtures/gac-s10a1-gwt-above-criteria.json` and `tests/fixtures/gac-s10c-tenant-rules-raised.json`. Everything else (the 30 unknown keys of AC3b, hostile text, recorded rows, floors doubles) is built in memory by the tests. The test does not write into `tests/` or `tests/fixtures/`.

**Layout classification (B2): this story carries NO layout-dependent criterion.** AC13 is a markup assertion (text headings, text labels, hooks, reading order), verified on the page markup with no browser. The layout-dependent criteria (one row at 1024 pixels, stacked at 768 and below, no horizontal overflow at 320, 767, 768 and 1024) are AC9 to AC12 of gac-s10c4b, which classifies them as an automated visual test, `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` (Playwright), and which calls this story's `buildSettingsView` so neither assembles the view by hand. The structural compliance of the markup and CSS against the 768px rule of `DESIGN.md` is the platform owner's manual review at DoR (design-system structural compliance is manual reviewer judgment, not automated); it is a step in the verification script (scenario 14). The colour check is automated (T37).

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | One table, headings `Setting`, `Platform`, `Your organisation`, seven rows in order; platform value, effective organisation value, `In force: your organisation` when different and `In force: platform` when not | 2 (T1, T4) | 2 (T26, T27) | - | - | - | Low |
| AC1b | Raised fixture: both thresholds 4 and `In force: your organisation`, every mode row `In force: platform`; dor-warn fixture: `modes.discovery` reads `block` and `In force: your organisation`, `modes.definition-of-ready` reads `block` and `In force: platform` | 2 (T2, T3) | 1 (T26) | - | - | - | Low |
| AC2 | dor-warn fixture lists a rejection with setting `modes.definition-of-ready`, value `warn`, platform mode `block` | 1 (T5) | 1 (T26) | - | - | - | Low |
| AC3 | unknown-keys fixture lists `foo`, `thresholds.foo`, `modes.deploy` under `Not recognised` | 1 (T7) | 1 (T35) | - | - | - | Low |
| AC3b | 30 unknown keys of 200 characters: 20 entries of at most 100 code points, then `and 10 more not shown` | 2 (T8, T9) | - | - | - | - | Low |
| AC4 | note fixture: note text equals the input after unescaping; markup escaped in the page | 2 (T10, T11) | 1 (T35) | - | - | - | Low |
| AC5 | Never confirmed: settings show; hash line `No result recorded for this product yet` | 1 (T17) | 1 (T33) | - | - | - | Low |
| AC6 | Stored hash equals the file now in force: `Last recorded hash: <hash>, recorded <ISO 8601 time>` | 1 (T18) | 1 (T31) | - | - | - | Low |
| AC7 | Stored hash differs: `The rule file changed since the last confirmation.` with both hashes and both labels | 1 (T19) | 1 (T31) | - | - | - | Low |
| AC8 | Null recorded hash: `Last recorded hash: recorded before rule files existed`, not compared | 1 (T20) | - | - | - | - | Low |
| AC8b | Recorded `none` and a file now in force: changed notice with `Last recorded hash: none` | 1 (T21) | - | - | - | - | Low |
| AC8c | States `unreadable`, `no-repository`, `malformed` (over 1 MB) with a real stored hash: `Last recorded hash` shown, never the changed notice or `Hash now in force` | 1 (T22) | 1 (T36) | - | - | - | Low |
| AC8d | Hash query throws: table and CI note shown, line `The last recorded hash could not be read.`, status 200 | 1 (T23) | 1 (T32) | - | - | - | Low |
| AC9 | gwt-above-criteria fixture: the gac-s10a1 rejection text listed and Given/When/Then minimum 3 in force (the platform's) | 1 (T6) | - | - | - | - | Low |
| AC10 | high fixture (both 10): two separate notices with the exact text; below 10 neither | 2 (T12, T13) | - | - | - | - | Low |
| AC11 | Two organisations see only their own settings; resolver double called once per page | - | 2 (T28, T29) | - | - | - | Low |
| AC12 | Cached for one person, second person fails own reachability check: no note, no organisation column, no rejections, the `Could not read` notice shown | - | 1 (T30) | - | - | Uses the real resolver and cache with reader doubles (no real repository) | Medium |
| AC13 | Markup: `Platform` and `Your organisation` headings are text in reading order, per row labels are text (not CSS `content`), hooks present, no state by colour alone | 1 (T24) | - | - | 1 (DoR structural review, scenario 14) | Markup only; the 768px structural review is manual and is classified in the B2 statement above | Low |
| AC14 | Every state (readable file, no repository, unreadable, malformed, no product): the exact CI note exactly once | 2 (T15, T25) | 1 (T34) | - | - | - | Low |
| Builder contract (8-M1) | Minimal platform-only table for `unreadable`, `malformed`, `no-file`, `no-repository`, `not-read-test-mode`, unknown state and `resolved` null; platform fault blocks; hash line absent with no product | 3 (T14, T16, T25) | - | - | - | The wording of those states belongs to gac-s10c4b, which tests it line by line | Low |
| Source rules (ADR-013, seams, MC-SEC-01) | Platform column from `loadPlatformFloors()`; hash from `latestRuleFileHash` seam; file text escaped; token never in the page; view computes no rule | - | 3 (T27, T31, T35) | - | - | - | Low |
| Hygiene | Design tokens, fixtures, check list, regression, ADR-013 scan, token field name | - | 6 hygiene (T37 to T42) | - | - | - | Low |
| NFR | Performance, security, accessibility, audit | - | 4 (N1 to N4) | - | - | Timing is asserted against doubles only | Low |

Test counts by kind: 25 unit (T1 to T25: `buildSettingsView` called directly with `resolved` objects built by the real `interpretTenantRules` and a `platform` built by the real `loadPlatformFloors`), 11 integration (T26 to T36: the real `handleGetGates` with a fake pool and the three seams `deps.resolveTenantRules`, `deps.loadPlatformFloors`, `deps.latestRuleFileHash`; T30 uses the real resolver and cache with reader doubles), 6 hygiene or regression checks (T37 to T42), 4 NFR tests (N1 to N4), 0 end-to-end (the browser spec is gac-s10c4b's). T1 to T42 are the numbered tests (25 + 11 + 6 = 42); the NFR tests are N1 to N4.

### How a deliberately broken implementation is caught

| AC | Broken implementation | Test that fails |
|----|----------------------|-----------------|
| AC1 | The Platform column is hard-coded in the module (3, 3 and the stage modes) instead of read from `loadPlatformFloors()` | T27 passes a floors double of 5 and 6 and asserts those values, so a constant fails; T1 asserts the platform values against the real governance files read in T38 |
| AC1 | `In force` decided by "the file set the key" instead of "the effective value differs from the platform value" | T4: a file that sets the threshold equal to the platform's must read `In force: platform`, and a rejected value must too |
| AC1 | Row order changed (modes before thresholds, or alphabetical) | T1 compares the seven labels in exact order |
| AC1b | A mode row compared with the raw file value, so the rejected `warn` for definition-of-ready reads `In force: your organisation` | T3 asserts `block` and `In force: platform` for that row |
| AC1b | The raised fixture's mode rows labelled `In force: your organisation` because the file exists | T2 asserts every mode row `In force: platform` |
| AC2 | The rejection list built from the platform's floor field rather than the resolver's `setting`, `given` and `reason`; or the three parts joined with a different separator | T5 compares the exact line `modes.definition-of-ready: warn is weaker than the platform mode block` |
| AC3 | `thresholds.foo` listed as `foo`, or the prefix dropped | T7 asserts all three names exactly and under the `Not recognised` heading |
| AC3b | No cap, a cap on the count only or on the length only, truncation in UTF-16 units that splits a pair, or a wrong remainder | T8, T9: 20 entries, each at most 100 code points, `and 10 more not shown`; 21 gives `and 1 more not shown`; 20 gives no tail line |
| AC4 | The note placed in the page unescaped, or escaped twice | T10 decodes the page text and compares it with the input; T35 asserts no raw `<i>` from the fixture in the whole page |
| AC5 | The view rebuilt from recorded rows so an organisation that never confirmed sees no settings | T33 returns `null` from the hash seam and asserts the table is complete |
| AC6, AC7 | The hash compared with a recomputed hash of a different byte form, or with the resolver's stale hash | T31 reads a CRLF file and compares with `hashRuleText` of the same text; a mismatch shows the changed notice |
| AC7 | Only one of the two hashes or labels shown | T19 asserts both labels and both hash values |
| AC8 | A null hash treated as different from the file in force, so the changed notice shows | T20 asserts the exact line and the absence of the changed notice and of `Hash now in force` |
| AC8b | `none` treated as "nothing recorded" and not compared | T21 asserts the changed notice with `Last recorded hash: none` |
| AC8c | The comparison runs in a state with no usable file (the false changed notice of finding 7-H1) | T22 and T36 assert, for each state, that neither `The rule file changed since the last confirmation.` nor `Hash now in force` is in the page |
| AC8d | The hash query failure becomes a 500, or the table is withheld | T32 throws from the seam and asserts status 200, the table, the CI note and the exact fallback line |
| AC9 | The rejected Given/When/Then 5 shown in the organisation column | T6 asserts that row reads 3 and `In force: platform`, and the rejection line is listed |
| AC10 | A single combined notice, a threshold of 11 instead of 10, or a notice for the raised fixture | T12 asserts two separate notices at 10; T13 asserts none at 4 and at 9, and only the first when only the criteria minimum is 10 |
| AC11 | A second resolver call for the hash, the selector or the notice block | T28 counts the double's calls (exactly 1 per page) |
| AC11 | The organisation's values cached across tenants, or taken from the wrong tenant | T29 runs two tenants with different files and asserts each page holds only its own values |
| AC12 | The note or rejections rendered from the cache entry without the viewer's own reachability result | T30 asserts the note canary, the organisation column and the rejection line are absent and the `Could not read` notice is present for the second person |
| AC13 | `Your organisation:` label supplied by CSS `content`, a heading drawn as an image, or the hooks missing | T24 asserts the text in the markup, the hooks, the reading order and that the module's CSS has no `content:` rule |
| AC14 | The CI note missing in the no-product, `unreadable` or `malformed` state, or shown twice | T15, T25 and T34 count occurrences of the exact string (exactly 1) in every state |
| Seam | The handler calls the real `resolveTenantRules` and ignores `deps` | T26 to T36 all rely on the doubles and fail on the real resolver (no reader wired in test mode, so a different state shows) |
| ADR-013 | The module interprets or hashes rules itself | T41 scans the module source for `interpretTenantRules(` and `hashRuleText(` |

---

## Coverage gaps

**Untested seam default (found at DoR drafting).** No numbered test pins that `deps.latestRuleFileHash` defaults to the real exported function of `gate-check-results.js` (every test passes a double). The DoR contract carries a build rule that the default is that real function called at request time and never a stub, and the builder adds one test to the planned file that calls `handleGetGates` with no hash seam and a wired store and asserts the stored hash appears (recorded as test T43, added at build; the numbered count in the plan and the state entry stay 42 plus 4 non-functional until then).

No acceptance criterion is left without an automated test. No criterion depends on browser layout, so no gap carries the `CSS-layout-dependent` type; the criteria that do (AC9 to AC12 of gac-s10c4b) are classified in that story.

| Gap | AC | Gap type | Reason | Handling |
|-----|----|----------|--------|----------|
| Real repository read and real database | AC12, AC5 to AC8 | External-dependency | A plain Node test cannot reach a real organisation repository or a database | The reader double and the fake database stand in; the real adapters are covered in gac-s10b1a, gac-s10b1c2 and gac-s10b2a |
| Structural 768px review of the markup and CSS | AC13 | Manual by nature (not layout-measured here) | `DESIGN.md` structural compliance is reviewer judgment | Platform owner's manual review at DoR (verification scenario 14); the colours are automated (T37) |
| `view.settings` return type | all | Story is silent | The story says the builder "returns the `view.settings` field" but not whether it is an HTML string or an object (gac-s10c4b treats `view.notices` as a string) | The tests treat it as the HTML string, the same as `view.notices`; if the builder returns an object, only the helper `textOf(view.settings)` in the test changes (see Criteria that need a story edit) |
| Friendlier date format | AC6 | Out of scope | The story shows the ISO 8601 string unchanged and leaves a friendlier format to the owner | T18 asserts the ISO string exactly, so adopting another format later changes only that test |
| Platform fault wording and the state lines | builder contract | Other story | gac-s10c4b specifies and tests them line by line | T14 and T16 assert only what this story ships (headings, rows, the two exact fault strings) |

---

## Test Data Strategy

**Source:** Mixed: committed JSON fixtures (the rule files below), synthetic in-memory objects (resolver results from the real `interpretTenantRules`, recorded hash rows, floors doubles, a fake pool), and doubles for the three seams and the two reader seams. The real `loadPlatformFloors()` reads `governance/platform-floors.json` and `governance/check-modes.json` of the install.
**PCI/sensitivity in scope:** No
**Availability:** Available now except the four new fixture files and the modules under test (the story builds them)
**Owner:** Self-contained

**Platform values the expected rows depend on (checked against the files, 2026-12-19).** `governance/platform-floors.json` holds `acceptanceCriteriaMinimum` 3 and `givenWhenThenMinimum` 3. `governance/check-modes.json` holds `discovery` warn, `benefit-metric` warn, `definition` warn, `test-plan` warn, `definition-of-ready` block. T38 re-reads these two files and fails with a clear message if they ever change, so every literal expected row below stays honest.

**Fixture files (every file under `tests/fixtures/`, exact content; each was run through the real `interpretTenantRules` with floors 3 and 3 and the modes above to confirm the expected rows):**

| File | Status | Exact content | Real interpretation (`state` `file` in every case) |
|------|--------|---------------|---------------------------|
| `gac-s10c-tenant-rules-raised.json` | Exists (gac-s10c1a); verified | `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":4}}` | settings 4, 4, modes unchanged (warn, warn, warn, warn, block); no rejection; no unknown key |
| `gac-s10a1-gwt-above-criteria.json` | Exists (gac-s10a1); verified | `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":5}}` | settings 4 and 3 (the 5 is rejected); one rejection `{ setting: 'thresholds.givenWhenThenMinimum', given: 5, floor: 4, reason: 'is above the acceptance criteria minimum of 4, so no story could meet it' }`; modes unchanged |
| `gac-s10c4a-rules-dor-warn.json` | New | `{"schemaVersion":1,"modes":{"discovery":"block","definition-of-ready":"warn"}}` | settings 3, 3; `modes.discovery` block (platform warn, so it differs); `modes.definition-of-ready` stays block; one rejection `{ setting: 'modes.definition-of-ready', given: 'warn', floor: 'block', reason: 'is weaker than the platform mode block' }`; no unknown key |
| `gac-s10c4a-rules-unknown-keys.json` | New | `{"schemaVersion":1,"foo":1,"thresholds":{"foo":1},"modes":{"deploy":"block"}}` | settings all equal to the platform's; no rejection; `notRecognised` is `['foo', 'thresholds.foo', 'modes.deploy']` in that order |
| `gac-s10c4a-rules-high.json` | New | `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":10,"givenWhenThenMinimum":10}}` | settings 10, 10 (10 is at most 20 and the Given/When/Then 10 is not above the criteria 10); no rejection |
| `gac-s10c4a-rules-note.json` | New | A JSON object with `"schemaVersion":1` and a `"note"` of exactly 500 code points: the ten character text `<i>&"'</i>` (written in the file as `<i>&\"'</i>`) repeated 50 times, with no control character | settings equal to the platform's; no rejection (a note of exactly 500 code points is accepted; 501 is rejected); `note` is the 500 code point text, which the view must show escaped as `&lt;i&gt;&amp;&quot;&#x27;&lt;/i&gt;` repeated |

**Run time data (not committed):**

| Name | Content | Used by |
|------|---------|---------|
| `many-unknown` | 30 unknown top-level keys named `k01`.. `k30` padded to 200 characters each (for example `k01` followed by `a` to length 200), values `1`; passed through the real interpreter, so `notRecognised` has 30 entries | T8, T9 |
| `astral-keys` | 21 unknown keys each made of 200 astral code points (for example the emoji U+1F600 repeated, written as a JSON escape pair `😀` in the text) | T9 |
| `equal-to-platform` | `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":3}}` (a valid value equal to the platform's) | T4 |
| `criteria-only-high` | `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":10}}` | T13 |
| `criteria-nine` | `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":9,"givenWhenThenMinimum":9}}` | T13 |
| `hostile` | `{"schemaVersion":1,"hostileKey<img src=x onerror=1>":1,"modes":{"discovery":"<script>alert(1)</script>"}}` (an unknown key with markup, a rejected mode whose given text is markup; the interpreter cuts `given` to 100 code points and lists the reason `must be warn or block`) | T35 |
| `note-canary` | `{"schemaVersion":1,"modes":{"definition-of-ready":"warn"},"note":"NOTE-CANARY-7f3a"}` (a note and a rejection together) | T30 |
| `recorded rows` | `{ hash: <64 hex>, recordedAt: '2026-12-19T10:00:00.000Z' }`, `{ hash: null, recordedAt: ... }`, `{ hash: 'none', recordedAt: ... }`, `null` | T17 to T23, T31 to T36 |
| `platform double` | `{ floors: { acceptanceCriteriaMinimum: 5, givenWhenThenMinimum: 6 }, platformModes: { discovery: 'block', 'benefit-metric': 'warn', definition: 'warn', 'test-plan': 'warn', 'definition-of-ready': 'block' }, notices: [] }` | T27 |

**Helpers the test file builds (the builder reuses nothing from the module under test):**
- `resolvedOf(text, extra)`: runs the real `interpretTenantRules(text, floors, modes)` with the real `loadPlatformFloors()` floors and modes, and returns the thirteen fields of the resolved object exactly as `src/web-ui/modules/tenant-rules.js` `build()` makes them for state `file`: `{ state: 'file', class: null, reason: null, hash, schemaVersion, settings, floors, rejections, notRecognised, notices, note, readAt: <number>, appliedToVerdict: false }`; for other states `resolvedFor(state, fields)` returns the same thirteen fields with `settings: null` for `unreadable` and `malformed` (the real resolver gives null there), `hash` `'none'` unless stated, and `reason` set for `malformed`.
- `textOf(html)`: strips tags and decodes the five escapes, to compare visible text; `attr(html, name)` counts hook attributes.
- `pageFor(opts)`: calls `handleGetGates(req, res, pool, deps)` with a fake pool that answers the product lists the way gac-s10b2b1's tests do (one tenant product with an owner and a repository, or none), a request built with a session `{ accessToken: 'tok-CANARY', login: 'alice', tenantId: 't1', csrfToken: 'c' }`, `deps.listPath` and `deps.repoRoot` pointing at a small fixture list as `tests/check-gac-s2-gates-view.js` does, and the three seams. It returns `{ status, body }`; the response double captures `writeHead` and `end`.
- The platform's two fault strings, built from the exported constants of `src/enforcement/platform-floors.js` when exported, otherwise the literal strings of gac-s10c4b.

### Data requirements per AC

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1, AC1b | raised and dor-warn fixtures, real platform values | Committed fixtures and governance files | None | |
| AC2 | dor-warn fixture | Committed | None | |
| AC3, AC3b | unknown-keys fixture; `many-unknown`, `astral-keys` | Committed and synthetic | None | |
| AC4 | note fixture | Committed | None | The 500 code point text with markup |
| AC5 to AC8d | recorded rows; resolver results per state | Synthetic | None | The hash values are 64 hexadecimal characters computed by `hashRuleText` of test text |
| AC9 | gwt-above-criteria fixture | Committed | None | |
| AC10 | high, `criteria-only-high`, `criteria-nine`, raised fixture | Committed and synthetic | None | |
| AC11 | two tenants' files (raised; dor-warn); resolver double that records arguments | Synthetic | None | |
| AC12 | `note-canary`, two sessions (`alice`, `bob`), reader and readable doubles, real cache | Synthetic | None | The canary text is checked absent from the second person's page |
| AC13 | A page or builder output | Synthetic | None | |
| AC14 | One resolver result per state; a tenant with no product | Synthetic | None | |

### PCI / sensitivity constraints

None. No real token or file text is used; the canary token `tok-CANARY` is asserted absent from every page (T35).

### Gaps

The real repository and database gap above.

---

## Unit Tests

Each calls `buildSettingsView({ resolved, platform, hashRow, hashError })` from `src/web-ui/modules/gates-settings.js` directly, with `platform` from the real `loadPlatformFloors()` unless stated. Unless a test says otherwise, `hashRow` is `null` (a product, no row) and the output is the HTML string of `view.settings`.

### T1: one table, three headings, seven rows in order (AC1)

- **Verifies:** AC1
- **Precondition:** `resolved` from the dor-warn fixture, `platform` real
- **Action:** `buildSettingsView({ resolved, platform, hashRow: null })`
- **Expected result:** One `<table`; exactly three `<th scope="col">` cells whose text is `Setting`, `Platform`, `Your organisation` in that order; exactly seven elements with `data-gv-row`, whose first cell texts are, in order, `thresholds.acceptanceCriteriaMinimum`, `thresholds.givenWhenThenMinimum`, `modes.discovery`, `modes.benefit-metric`, `modes.definition`, `modes.test-plan`, `modes.definition-of-ready`; each row has one `data-gv-value="platform"` and one `data-gv-value="organisation"`; the block carries `data-gv="settings"`; the platform values in order are 3, 3, `warn`, `warn`, `warn`, `warn`, `block`
- **Caught if broken:** A wrong row order, a missing row, a hard-coded platform value, a missing heading

### T2: raised fixture (AC1b, first half)

- **Verifies:** AC1b
- **Precondition:** `resolved` from `gac-s10c-tenant-rules-raised.json`
- **Expected result:** The two threshold rows read platform 3 and organisation 4 and carry the text `In force: your organisation`; each of the five mode rows reads the same value in both columns and carries `In force: platform`
- **Caught if broken:** The label decided by the existence of the file, or the thresholds not marked

### T3: dor-warn fixture (AC1b, second half)

- **Verifies:** AC1b
- **Precondition:** `resolved` from `gac-s10c4a-rules-dor-warn.json`
- **Expected result:** The `modes.discovery` row reads platform `warn`, organisation `block`, `In force: your organisation`; the `modes.definition-of-ready` row reads platform `block`, organisation `block`, `In force: platform`; both threshold rows read 3 and 3 with `In force: platform`
- **Caught if broken:** The rejected `warn` shown as the organisation value, or the discovery row marked as the platform's

### T4: the in-force rule is "the effective value differs" (AC1, owner decision D1)

- **Verifies:** AC1 and the architecture bullet "In force (D1)"
- **Precondition:** `resolved` from `equal-to-platform` (a valid value equal to the platform's) and, second, from the dor-warn fixture (a rejected value)
- **Expected result:** In the first, the criteria row reads 3 and 3 and `In force: platform` (the resolver cannot tell the file set it); in the second, the `modes.definition-of-ready` row reads `In force: platform` (the rejection is listed separately, T5)
- **Caught if broken:** A label that follows the file's keys instead of the effective value

### T5: the rejection list line (AC2)

- **Verifies:** AC2
- **Precondition:** `resolved` from the dor-warn fixture
- **Expected result:** A heading with the exact text `Rejected`; under it exactly one entry, whose text is `modes.definition-of-ready: warn is weaker than the platform mode block` (setting, given and reason from the resolver, one space between); the entry is an escaped text list item; no `Rejected` heading when there is no rejection (a control built from the raised fixture)
- **Caught if broken:** A different join, the `floor` shown instead of the reason, or the heading shown with nothing under it

### T6: the gac-s10a1 rejection (AC9)

- **Verifies:** AC9
- **Precondition:** `resolved` from `gac-s10a1-gwt-above-criteria.json`
- **Expected result:** The `Rejected` list contains `thresholds.givenWhenThenMinimum: 5 is above the acceptance criteria minimum of 4, so no story could meet it`; the Given/When/Then row reads platform 3 and organisation 3 and `In force: platform`; the criteria row reads platform 3, organisation 4 and `In force: your organisation`
- **Caught if broken:** The rejected 5 shown as effective, or a reworded reason

### T7: not recognised keys (AC3)

- **Verifies:** AC3
- **Precondition:** `resolved` from `gac-s10c4a-rules-unknown-keys.json`
- **Expected result:** A heading with the exact text `Not recognised`; under it exactly three entries with the texts `foo`, `thresholds.foo`, `modes.deploy`, in that order; no `and ... more not shown` line; no `Not recognised` heading for the raised fixture
- **Caught if broken:** A prefix dropped or added, or a heading shown for an empty list

### T8: 30 keys of 200 characters (AC3b, owner decision D4)

- **Verifies:** AC3b
- **Precondition:** `resolved` from `many-unknown` (30 entries in `notRecognised`, each 200 characters)
- **Expected result:** Exactly 20 entries under `Not recognised`; each entry's visible text has at most 100 code points (`Array.from(text).length`) and equals the first 100 code points of its key; the first entry is the first key in file order; one extra line with the exact text `and 10 more not shown`
- **Caught if broken:** No cap, 30 shown, a 200 character entry, a wrong remainder

### T9: the cap's edges and the cut by code point (AC3b)

- **Verifies:** AC3b at its boundaries
- **Precondition:** Resolved objects with 20, 21 and 25 short unknown keys (`k01`..); then one key of exactly 100 code points and one of 101; then `astral-keys`
- **Expected result:** 20 keys give 20 entries and no tail line; 21 give 20 entries and `and 1 more not shown`; 25 give `and 5 more not shown`; the 100 code point key is unchanged and the 101 code point key is cut to 100; each astral entry has exactly 100 code points (200 UTF-16 units) and no lone surrogate half
- **Caught if broken:** An off-by-one, `.slice(0, 100)` on UTF-16 units (50 code points or a split pair)

### T10: the note, escaped, equal after unescaping (AC4)

- **Verifies:** AC4 and MC-SEC-01
- **Precondition:** `resolved` from `gac-s10c4a-rules-note.json`
- **Expected result:** A heading with the exact text `Note from your organisation`; the markup string contains `&lt;i&gt;&amp;&quot;&#x27;&lt;/i&gt;` and does not contain `<i>` anywhere in the note's block; the visible text decoded from the escapes equals `resolved.note` exactly (500 code points)
- **Caught if broken:** Unescaped note, double escaping (the decoded text would then differ), or a truncated note

### T11: no note, no heading (AC4, control)

- **Verifies:** AC4 (control)
- **Precondition:** `resolved` from the raised fixture (note `null`)
- **Expected result:** The text `Note from your organisation` is absent
- **Caught if broken:** An empty note block shown

### T12: the high minimum notices (AC10, owner decision D2)

- **Verifies:** AC10
- **Precondition:** `resolved` from `gac-s10c4a-rules-high.json`
- **Expected result:** Two separate notice blocks with the exact texts `Stories need 10 acceptance criteria to pass, and stories with fewer will fail` and `Stories need 10 Given/When/Then criteria to pass, and stories with fewer will fail`
- **Caught if broken:** One merged notice, a different number, or a missing second notice

### T13: below 10, and only one of the two (AC10)

- **Verifies:** AC10 ("Given an effective minimum below 10 ... neither notice is shown")
- **Precondition:** Resolved objects from the raised fixture (4 and 4), `criteria-nine` (9 and 9) and `criteria-only-high` (criteria 10, Given/When/Then still the platform's 3)
- **Expected result:** The raised and nine cases show neither text; `criteria-only-high` shows the `acceptance criteria` text and not the `Given/When/Then criteria` text
- **Caught if broken:** A threshold of 9 or lower, a notice for an unrelated number, or the second notice tied to the first

### T14: the states with no organisation column (builder contract 8-M1)

- **Verifies:** the builder bullet "this story ships that minimal platform-only rendering"
- **Precondition:** One call for each of: `resolvedFor('unreadable')`, `resolvedFor('malformed', { reason: 'the file holds a duplicate key' })`, `resolvedFor('no-file')` (settings present), `resolvedFor('no-repository')`, `resolvedFor('not-read-test-mode')`, an object with state `surprise`, and `resolved: null`
- **Expected result:** In every case one table with exactly two column headings `Setting` and `Platform`, the same seven rows with the platform values, no `Your organisation` text, no `data-gv-value="organisation"`, no `In force:` text, no `Rejected`, `Not recognised` or `Note from your organisation` heading, and no throw
- **Caught if broken:** An empty organisation column, an organisation value invented from the platform's, a throw on an unknown state

### T15: the CI note in every state (AC14)

- **Verifies:** AC14
- **Precondition:** The seven calls of T14, the raised fixture, the high fixture, and a call with `hashError: true`
- **Expected result:** In every output the exact text `Continuous integration only reports organisation rules on a pull request; it does not block the pull request.` occurs exactly once, after the table (or alone when there is no table)
- **Caught if broken:** The note missing in a state, repeated per row, or reworded

### T16: the platform fault blocks (builder contract)

- **Verifies:** the builder bullet "platform fault blocks (from `loadPlatformFloors().notices`, as `role="alert"` blocks with the two exact strings of gac-s10c4b)"
- **Precondition:** `platform` double with `notices: [{ kind: 'floors-unreadable', text: <the floors text> }, { kind: 'modes-unreadable', text: <the modes text> }]`, once with a usable `resolved` (raised fixture) and once with `resolvedFor('unreadable')`
- **Expected result:** Two `role="alert"` blocks with the exact texts `Platform fault: the platform's own floors file could not be read; the last resort values 3, 3 and block are in force.` and `Platform fault: the platform's own modes file could not be read; every stage is block.` in both outputs; with `notices: []` neither text appears
- **Caught if broken:** Faults shown only in usable states, or the notice's own text shown without the prefix

### T17: no recorded row (AC5)

- **Verifies:** AC5
- **Precondition:** The raised fixture, `hashRow: null`
- **Expected result:** The table is complete (seven rows, organisation column) and the hash line reads `No result recorded for this product yet`; the page has neither `Last recorded hash` nor the changed notice
- **Caught if broken:** The settings withheld for lack of a row, or a null shown as a hash

### T18: the hash equals the file in force (AC6)

- **Verifies:** AC6
- **Precondition:** `hashRow: { hash: resolved.hash, recordedAt: '2026-12-19T10:00:00.000Z' }`, raised fixture
- **Expected result:** The hash line text is `Last recorded hash: <resolved.hash>, recorded 2026-12-19T10:00:00.000Z` exactly (the ISO string unchanged); neither `The rule file changed since the last confirmation.` nor `Hash now in force` is present
- **Caught if broken:** A reformatted date, a missing label, a false changed notice

### T19: the hash differs (AC7)

- **Verifies:** AC7
- **Precondition:** `hashRow: { hash: <a different 64 hex>, recordedAt: ... }`, raised fixture
- **Expected result:** The text `The rule file changed since the last confirmation.` is present; `Last recorded hash` is followed by the stored hash; `Hash now in force` is followed by `resolved.hash`; both 64 character values appear
- **Caught if broken:** One hash missing, labels swapped, no notice

### T20: a null recorded hash (AC8)

- **Verifies:** AC8
- **Precondition:** `hashRow: { hash: null, recordedAt: ... }`, raised fixture
- **Expected result:** The hash line contains `Last recorded hash: recorded before rule files existed`; no changed notice and no `Hash now in force`; the text `null` does not appear
- **Caught if broken:** Null compared and reported as a change, or printed as `null`

### T21: a recorded `none` (AC8b)

- **Verifies:** AC8b
- **Precondition:** `hashRow: { hash: 'none', recordedAt: ... }` with the raised fixture (a file now in force); second, the same row with `resolvedFor('no-file')` whose hash is `none`; third, a real stored hash with `resolvedFor('no-file')`
- **Expected result:** First: the changed notice with `Last recorded hash: none` and `Hash now in force` followed by the real hash. Second: no changed notice (both are `none`, an unchanged confirmed absence) and the line `Last recorded hash: none`. Third: the changed notice with `Hash now in force: none` (a file recorded earlier, absent now)
- **Caught if broken:** `none` treated as "nothing recorded", so a file appearing after a confirmed absence is not reported

### T22: no comparison without a usable file (AC8c, finding 7-H1)

- **Verifies:** AC8c
- **Precondition:** A stored row with a real hash; `resolved` for `unreadable`, `no-repository`, `not-read-test-mode`, and `malformed` with the reason `the file is over 1 MB and cannot be read` and hash `none` (an over 1 MB file is never hashed)
- **Expected result:** For each, the hash line shows `Last recorded hash: <hash>` with the recorded time, and the output contains neither `The rule file changed since the last confirmation.` nor `Hash now in force`. A control: `malformed` with reason `the file holds a duplicate key` and a real resolver hash (a file the interpreter read) that differs from the stored hash DOES show the changed notice and `Hash now in force`
- **Caught if broken:** The comparison run in every state, which reports a false change during an outage

### T23: the hash query threw (AC8d)

- **Verifies:** AC8d at the builder
- **Precondition:** `hashRow` not given, `hashError: true`, raised fixture
- **Expected result:** The table, the platform fault blocks and the CI note are present; the hash line reads exactly `The last recorded hash could not be read.`; no `Last recorded hash` and no changed notice; the output has no stack text or error message
- **Caught if broken:** A throw out of the builder, an error message echoed, the settings dropped

### T24: the markup (AC13)

- **Verifies:** AC13
- **Precondition:** The raised fixture output
- **Expected result:** `Platform` and `Your organisation` are the text of `<th scope="col">` cells, in that reading order; inside every row the block form carries `<span>Platform:</span>` before the platform value and `<span>Your organisation:</span>` before the organisation value in the page text (the platform value first in source order); the labels are in the HTML, not in a CSS `content` rule: the module's exported CSS (the string the page embeds) contains no `content:` declaration naming a label, and no `::before` or `::after` rule carrying `Platform` or `Your organisation`; a class that hides the spans above 768 pixels is visually hidden (a clip rule, not `display:none`, so they stay in the reading order); every `In force` state is carried by text (`In force: your organisation` or `In force: platform`), never by a class name or colour alone (the markup has the text in each row whatever the class); the hooks `data-gv="settings"`, seven `data-gv-row`, and per row `data-gv-value="platform"` and `data-gv-value="organisation"`; notice blocks (T12, T16) carry `role="alert"`; the block's nearest ancestor `div.gv` exists when the page is built (checked in T26)
- **Caught if broken:** A label drawn by CSS, a hidden label removed from the page, a state shown by colour only, a missing hook that gac-s10c4b's visual spec needs

### T25: no product, no hash line (AC14 and builder contract)

- **Verifies:** AC14 for a viewer with no product; the hash line rule "every state that has a product"
- **Precondition:** `resolved: null`, `hashRow` not given, `hashError` not given
- **Expected result:** The platform-only table, the CI note exactly once, and no `Last recorded hash`, `No result recorded for this product yet` or `The last recorded hash could not be read.` line
- **Caught if broken:** A hash line shown to a tenant that has no product with a connected repository

---

## Integration Tests

Each calls `handleGetGates(req, res, pool, deps)` from `src/web-ui/routes/gates.js` with `pageFor`. The three seams are doubles: `deps.resolveTenantRules` returns a resolved object (and records its arguments), `deps.loadPlatformFloors` returns `{ floors, platformModes, notices }`, `deps.latestRuleFileHash` returns `{ hash, recordedAt }`, `null` or throws. gac-s10b2b1's `deps.mayConfirm` and its other seams are given as that story's tests give them.

### T26: the settings block on the page, in place (AC1, AC1b, AC2)

- **Verifies:** AC1, AC1b, AC2 end to end, and the touchpoint "after gac-s10b2b1's notice block and before the legend and diagrams"
- **Precondition:** The resolver double returns `resolvedOf` of the dor-warn fixture; the product selection of gac-s10b2b1 selects one product
- **Action:** `handleGetGates`
- **Expected result:** Status 200; the page contains `data-gv="settings"` exactly once; its position is after the page's notice and selector area of gac-s10b2b1 (after the product selector when there is one, and after any `role="alert"` notice) and before the first `<svg` (the diagrams) and before `Stages in order`; the settings block is inside the `<div class="gv">` of the page (the nearest ancestor is `div.gv`); the rows, values and labels of T3 and the rejection line of T5 are in the page
- **Caught if broken:** The block placed after the diagrams, outside `div.gv`, or built by a second path from the builder

### T27: the Platform column comes from `loadPlatformFloors()` (AC1, ADR-013)

- **Verifies:** AC1 and the source rule "The Platform column comes from `loadPlatformFloors()`; the Your organisation column from `resolvedRules.settings`"
- **Precondition:** The `platform double` (floors 5 and 6; discovery `block`), and a resolver double whose `settings` are 5, 6, `block` for discovery (the platform's own) with one organisation value raised to 7 for the criteria minimum and `warn` modes unchanged
- **Expected result:** The Platform column reads 5, 6, `block`, `warn`, `warn`, `warn`, `block`; the organisation column reads the resolver's `settings` (7, 6, `block`, ...); the criteria row says `In force: your organisation` and the Given/When/Then row `In force: platform`; the real platform values 3 and 3 appear nowhere
- **Caught if broken:** Constants in the module, the seam ignored, or the organisation column taken from the floors

### T28: one resolver call per page, with the viewer's own identity (AC11)

- **Verifies:** AC11 ("the resolver double is called once per page") and the Source bullet
- **Precondition:** A resolver double that counts calls and records its argument; session login `alice`, tenant `t1`, token `tok-CANARY`; a product selected by gac-s10b2b1's selection
- **Expected result:** Exactly 1 call per page, even though the page shows the selector, the notice block, the settings block and the hash line; the argument carries the product id, the viewer's login and token, and the session tenant as `sessionTenantId`; `journeyTenantId` is `null` or absent; the hash seam is called once with `('t1', <product id>)`
- **Caught if broken:** A second resolver call for the hash comparison, the notice or the selector

### T29: two organisations, two views (AC11)

- **Verifies:** AC11 ("each sees only its own settings")
- **Precondition:** Two sessions, tenant `t1` (resolver returns the raised fixture) and tenant `t2` (returns the dor-warn fixture); the double returns by the `sessionTenantId` it receives, and throws for a tenant it does not expect
- **Expected result:** Page one holds 4 and 4 and no `block` as the organisation value of `modes.discovery`; page two holds `block` for `modes.discovery`, no 4, and the rejection line; neither page contains any text that appears only in the other's resolver result (a distinct note canary in each file)
- **Caught if broken:** A module-level cache of the view, or values from the wrong tenant

### T30: a person whose own reachability check fails sees no colleague's text (AC12)

- **Verifies:** AC12 and the Security NFR
- **Precondition:** The real resolver (`deps.resolveTenantRules` not given) and the real cache, `resetRulesCache()` first; reader doubles (`setReadTenantRulesFile` returning `{ outcome: 'text', text: <note-canary> }`, `setCheckRepositoryReadable` returning `{ outcome: 'readable' }` for alice's token and `{ outcome: 'unreadable', class: 'repository-not-visible' }` for bob's), `NODE_ENV=test`, a fake pool answering the product queries with one product with an owner and repository in tenant `t1`
- **Action:** alice opens the view (the file is read and cached); then bob, in the same tenant, opens it within 60 seconds
- **Expected result:** alice's page shows `NOTE-CANARY-7f3a`, the organisation column and the rejection line `modes.definition-of-ready: warn is weaker than the platform mode block`; bob's page shows the gac-s10b2b1 `Could not read` notice and contains none of: `NOTE-CANARY-7f3a`, `data-gv-value="organisation"`, `Rejected`, `In force: your organisation`; the setters and cache are reset to `null` in a `finally`
- **Caught if broken:** The cached entry served to bob without his own reachability check (the colleague's text leaks)

### T31: the hash line from the seam, through the page (AC6, AC7)

- **Verifies:** AC6 and AC7 end to end
- **Precondition:** The resolver double returns `resolvedOf(crlfText)` where `crlfText` is the raised fixture text with CRLF line endings; the hash seam returns `{ hash: hashRuleText(lfText), recordedAt: '2026-12-19T10:00:00.000Z' }` (the LF form of the same text); then a second page whose seam returns a different hash
- **Expected result:** First page: `Last recorded hash: <hash>, recorded 2026-12-19T10:00:00.000Z` and no changed notice (the interpreter normalises CRLF, so the two are equal); second page: the changed notice, both labels, both hashes; in both, the seam was called once with `(tenant, product)`
- **Caught if broken:** A hash recomputed in the view from different bytes, or the stored hash compared with the CRLF form

### T32: the hash query throws (AC8d)

- **Verifies:** AC8d end to end
- **Precondition:** The hash seam throws `new Error('SECRET-DB-MESSAGE')`; a usable resolver double
- **Expected result:** Status 200; the table and the exact CI note are in the page; the hash line reads `The last recorded hash could not be read.`; the page does not contain `SECRET-DB-MESSAGE`; no stack text
- **Caught if broken:** A 500, the settings withheld, an error message shown

### T33: an organisation that never confirmed a stage (AC5)

- **Verifies:** AC5 end to end
- **Precondition:** The hash seam returns `null`; a usable resolver double (raised fixture)
- **Expected result:** The table and organisation column are complete; the hash line reads `No result recorded for this product yet`
- **Caught if broken:** The view rebuilt from recorded rows, so a new organisation sees nothing

### T34: the CI note on every page, once (AC14)

- **Verifies:** AC14 end to end
- **Precondition:** Pages for: a readable file, `no-repository`, `unreadable`, `malformed`, a tenant with no product that has a connected repository (no resolver call, no hash call), and a resolver double that throws
- **Expected result:** In each page the exact CI note occurs exactly once; for the tenant with no product the resolver double and the hash seam were called 0 times and the page has no hash line; status 200 in every case
- **Caught if broken:** The note tied to the usable state, or the resolver called for a viewer with no product

### T35: hostile and large text, escaped, token absent (AC3, AC4, MC-SEC-01)

- **Verifies:** AC3, AC4 and MC-SEC-01 through the page; Security NFR (token)
- **Precondition:** Resolver doubles from the `hostile` text, the unknown-keys fixture and the note fixture; the session token `tok-CANARY`
- **Expected result:** In the hostile page neither `<img src=x`, `<script>` nor `onerror=1` is present as live markup (the escaped forms `&lt;img` and `&lt;script&gt;` are), the unknown key and the rejected `given` text each appear escaped, and the key is cut to 100 code points; the unknown-keys page lists `foo`, `thresholds.foo`, `modes.deploy` under `Not recognised`; the note page contains the escaped repetition of T10 and no raw `<i>`; no page contains `tok-CANARY`
- **Caught if broken:** A path that writes file text without `escapeText`, or a token in a link or comment

### T36: no false change after an outage (AC8c)

- **Verifies:** AC8c end to end
- **Precondition:** The hash seam returns a stored row with a real hash; resolver doubles for `unreadable` (class `timeout`), `no-repository`, and `malformed` with the reason `the file is over 1 MB and cannot be read` (hash `none`)
- **Expected result:** In each page the line `Last recorded hash: <hash>, recorded ...` is present and the page contains neither `The rule file changed since the last confirmation.` nor `Hash now in force`
- **Caught if broken:** The 7-H1 defect: a false "changed" notice whenever a read fails

---

## Hygiene and regression tests

| Test | Kind | What it does |
|------|------|--------------|
| T37 | Hygiene (design tokens, required because `hasDesignSystemTrack` is true) | Runs `node scripts/check-design-tokens.js <file>` as a child process for each changed file that holds CSS or markup colours: `src/web-ui/modules/gates-settings.js` and `src/web-ui/routes/gates.js`; expects exit code 0 for each (no hardcoded colour outside the `DESIGN.md` palette; new CSS uses `var(--...)` only). Fails if either file is missing, so it cannot pass before the build |
| T38 | Hygiene (fixtures and platform values) | Reads the six fixtures (CRLF normalised to LF) and the two governance files; asserts the platform values the tests assume (3, 3; warn, warn, warn, warn, block); runs each fixture through the real `interpretTenantRules` and asserts the interpretation table in Test Data Strategy exactly (settings, rejections, `notRecognised`, note length 500, state `file`); asserts a CRLF copy of each fixture gives the same hash as the LF text. The two existing fixtures pass today (a control); the four new ones fail until created |
| T39 | Hygiene (check list) | Runs `node scripts/check-gate-list.js` as a child process; expects exit code 0 and the last line `OK`. `governance/check-list.json` cites no line of the edited files, so it should pass unchanged; this is a DoR check recorded here so a surprise shows |
| T40 | Regression | Runs `node tests/check-gac-s2-gates-view.js` and `node tests/check-gac-s3-gate-panel.js` as child processes (the gates view and the panel, both passing today), plus the gac-s10b2b1 test file once it exists; expects exit 0 for each, so adding `view.settings` and the module breaks neither |
| T41 | Hygiene (ADR-013 and structure) | Reads `src/web-ui/modules/gates-settings.js` and `src/web-ui/routes/gates.js` (CRLF normalised); asserts `gates-settings.js` exports `buildSettingsView`, does not contain `interpretTenantRules(` or `hashRuleText(` or `crypto` (the view computes no rule and no hash), requires its escaping function from the one shared place (`escHtml` of `utils/html-shell.js`, the function `routes/gates.js` exports as `escapeText`), and that `routes/gates.js` calls `buildSettingsView(` once and calls `resolveTenantRules` (through `deps`) at most once in `handleGetGates` |
| T42 | Hygiene (token field name) | Scans `src/web-ui/` for `req.session.token` not followed by `A` (the `req.session.accessToken` rule); expects zero matches, and the new module contains no `session` access at all |

- **Verifies:** the hygiene rules of CLAUDE.md for web-ui stories (design tokens, one canonical session field, ADR-013) and the DoR check named in the story
- **Caught if broken:** A hardcoded colour, a view that interprets rules, a second route to the resolver, a mistyped session field, or a missing fixture

---

## NFR Tests

### N1: performance, one cached read and no extra repository request

- **NFR addressed:** Performance ("under 100 milliseconds when cached; a view within 60 seconds of a successful read by the same person adds no repository request beyond gac-s10b2b1's")
- **Measurement method:** With the real resolver and cache and a counting reader double, the same person opens the view twice; count the reader and repository-readable calls; time `buildSettingsView` on the raised fixture over 100 calls
- **Pass threshold:** The reader is called once in total (the second view is served by the cache) and the readable check once per view as gac-s10b2b1 defines; the builder's mean time is under 100 ms (a generous bound against a double; no query plan or network is measured)
- **Tool:** Node assert and `process.hrtime`

### N2: security, tenant isolation and escaping

- **NFR addressed:** Security (tenant isolation, file-derived text escaped, no colleague's text)
- **Measurement method:** Covered by T29 (two tenants), T30 (reachability) and T35 (escaping and the token); N2 additionally asserts the hash seam is called with the session tenant and never with a tenant taken from the query string (`?tenant=t2` is ignored)
- **Pass threshold:** No page holds another tenant's value, no raw markup from file text, no token
- **Tool:** Node assert

### N3: accessibility, text headings and no colour-only state

- **NFR addressed:** Accessibility
- **Measurement method:** On the raised and dor-warn outputs, assert every one of the three headings is a `<th scope="col">`, every row's state is a text string (`In force: ...`), and every notice (`Platform fault`, the high minimum notices) is inside `role="alert"`; strip all `class` and `style` attributes and assert the page text still carries each state. This is a markup assertion, not a screen reader run
- **Pass threshold:** No state is lost when styling is removed
- **Tool:** Node assert on the markup string

### N4: audit, the hash shown is the one recorded

- **NFR addressed:** Audit
- **Measurement method:** With a seam row built from the hash the confirm path would record (`hashRuleText` of the file text), assert the page's `Last recorded hash` value equals the seam's value byte for byte (no case change, no truncation, no abbreviation) for a 64 character hash, and that the recorded time string is shown unchanged
- **Pass threshold:** Exact equality of the displayed and recorded values
- **Tool:** Node assert

---

## Out of Scope for This Test Plan

- The states with no organisation column in their final wording, the platform fault wording line by line, the test mode line and the visual test (gac-s10c4b); the state notices and refresh (gac-s10b2b1, gac-s10b2b2); the continuous integration report (gac-s10c3a, gac-s10c3b).
- The hash line in states without a product; the date in a friendlier format.
- Applying settings to verdicts (gac-s10c1a, gac-s10c1b, gac-s10c2); the file's own text (gac-s19); editing (gac-s11, gac-s12); listing recorded results by feature (gac-s20); recording the hash (gac-s10b2a, merged first).

---

## Criteria that need a story edit

No criterion is untestable. Notes for the reviewer and for DoR:

1. **Return type of the builder.** The story says `buildSettingsView` "returns the `view.settings` field" but never says whether that is an HTML string or an object. The tests assume a string, as gac-s10c4b assumes for `view.notices`. Suggested edit: say "returns the HTML string for `view.settings`".
2. **AC8: is the recorded time shown for a null hash row?** The expected line `Last recorded hash: recorded before rule files existed` has no time. The tests assert only that line. Suggested edit: say whether the time follows.
3. **AC8b, a recorded `none` and no file now (both `none`).** The story says `none` is a real confirmed absence and is compared, so equal values give no changed notice; T21 pins that reading, and also pins that a real stored hash with `no-file` now is a change. Suggested edit: one sentence in the hash rules.
4. **AC10 notices carry no stated role.** T12 asserts the exact texts only; T16 and N3 assume the platform fault blocks are `role="alert"` (stated in the story) but the high minimum notices have no role stated. Suggested edit: say whether they are `role="alert"` or `role="status"`.
5. **AC3 heading text.** `Not recognised` appears only in AC3 and AC3b, not in the Exact text bullet with `Rejected` and `Note from your organisation`. Suggested edit: add it to the Exact text bullet so DoR confirms it with the other display words.
6. **Wording for the owner.** The display words (`Rejected`, `Note from your organisation`, `Not recognised`, the labels `In force: ...`) are proposed in review run 6 and confirmed or amended by the owner at DoR; every one of them is a literal in the tests, so an amended word changes only the matching assertions.
7. **Release together.** The story, gac-s10b2b1, gac-s10b2b2 and gac-s10c4b share one release; T26 and T40 depend on gac-s10b2b1's selector and notice block being built first.

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| Real repository and database | Not reachable in a plain Node test | Reader doubles and the fake pool; the real adapters are covered in gac-s10b1a, gac-s10b1c2 and gac-s10b2a |
| CSS layout at 320, 767, 768 and 1024 pixels | A browser is needed | gac-s10c4b's automated visual spec (AC9 to AC12 there); this story has no layout-dependent criterion |
| Structural 768px review | `DESIGN.md` compliance is manual | Platform owner's review at DoR (verification scenario 14) |
| Windows line endings | A committed file read on Windows may carry CRLF | Every test that reads a committed file normalises CRLF to LF first; T38 proves the fixture hashes agree |
| Platform values change | A change in `governance/*.json` would silently shift the expected rows | T38 fails with a clear message |
| Hand-assembled views | gac-s10c4b's visual spec could build the view itself | T41 asserts the route calls the one exported builder |
