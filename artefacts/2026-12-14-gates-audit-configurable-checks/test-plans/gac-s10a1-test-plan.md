## Test Plan: Read an organisation's rule file text against the platform floors with one pure function

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a1.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-18
**Review status:** PASS, run 5 (`review/gac-s10a1-review-5.md`; 0 HIGH, 1 MEDIUM 5-M1 answered in the story, 3 LOW answered)

Tests are specifications written before the code; each is expected to fail until the story is built (the module `src/enforcement/tenant-rules.js` does not exist yet, so every test fails on the missing module). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which discovers and runs every `tests/check-*.js` file; one file is run alone with `node tests/check-gac-s10a1-tenant-rules-function.js`. Files are plain Node (built-in `assert`, `crypto`, `fs`, `path`), printing a tick or cross per assertion and exiting non-zero on any failure, as the existing `tests/check-cli-outer-loop.js` does. No Playwright spec: the story has no screen.

**Proposed test file (one file for the story):** `tests/check-gac-s10a1-tenant-rules-function.js`.
**Proposed test data file named by the story:** `tests/fixtures/gac-s10a1-gwt-above-criteria.json` (exact content given under Test Data Strategy; the builder creates it with the tests).

Naming used below: the "platform fixture" is the floors object `{ acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3 }` and the platform modes read from `governance/check-modes.json` (`.stages`: discovery, benefit-metric, definition, test-plan all `warn`; definition-of-ready `block`), as the story's Test fixtures bullet says. `V1` means the smallest valid file text `{"schemaVersion":1}` plus the keys a test adds. The unit under test is `interpretTenantRules(text, floors, platformModes)` and the exported helper `hashRuleText(text)`, both from `src/enforcement/tenant-rules.js`.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | No file text (`undefined`, `null`) gives platform values, state `no-file`, hash `none`, one `no-file` notice | 3 | — | — | — | — | 🟢 |
| AC2 | A valid file's two settings apply, every other setting keeps the platform value | 1 | — | — | — | — | 🟢 |
| AC3 | A threshold below the floor and a weaker mode are rejected with exact objects, a stricter mode applies | 1 | — | — | — | — | 🟢 |
| AC4 | Table: each bad value rejects that setting alone with its exact reason | 12 | — | — | — | — | 🟢 |
| AC5 | Table: valid values (floor-equal, `1e1`, `4.0`, 20) and the note are applied | 3 | — | — | — | — | 🟢 |
| AC6 | Table: a non-object `thresholds` or `modes` is rejected whole | 2 | — | — | — | — | 🟢 |
| AC7 | Unknown keys ignored and listed in `notRecognised` | 1 | — | — | — | — | 🟢 |
| AC8 | Table: seven malformed kinds (13 rows) plus 7 tokenizer hardening rows give `malformed`, null settings, one notice with the named reason, no echo | 20 | — | — | — | — | 🟢 |
| AC9 | Size is counted in bytes: multi-byte file over the limit refused, exactly 10240 accepted | 4 | — | — | — | — | 🟢 |
| AC10 | An LF file of 10,200 bytes is accepted in both LF and CRLF form | 1 | — | — | — | — | 🟢 |
| AC11 | LF, CRLF and BOM forms give identical results and hash; `hashRuleText` agrees | 3 | — | — | — | — | 🟢 |
| AC12 | A malformed file still returns the hash of its normalised bytes | 3 | — | — | — | — | 🟢 |
| AC13 | Fixture with criteria 4 and Given/When/Then 5: only the Given/When/Then setting is rejected | — | 1 | — | — | — | 🟢 |
| AC14 | Same inputs give deeply equal results (and inputs are not mutated) | 2 | — | — | — | — | 🟢 |
| AC15 | Module requires only `crypto`; AC1 and AC2 run with the clock unusable | 3 | — | — | — | — | 🟢 |
| AC16 | Criteria 2 (rejected to 3) and Given/When/Then 4: the second is rejected against the effective 3 | 1 | — | — | — | — | 🟢 |
| NFR | Performance, security (size, forbidden and duplicate keys, nothing executed or logged), audit (hash always returned) | 4 | — | — | — | — | 🟢 |

Total: 66 tests: 61 unit (60 in the AC rows above plus T37, the note truncation rule that has no AC), 1 integration (the one fixture-file test reads a file from disk and so crosses the module and file system seam), 4 NFR tests (T63 to T66), 0 end-to-end. No criterion is browser or layout dependent, so no gap carries the `CSS-layout-dependent` type.

### How a deliberately broken implementation is caught

| AC | Broken implementation | Test that fails |
|----|----------------------|-----------------|
| AC1 | Returns state `file` with an empty settings object, or hash `""` | The exact-equality assertions on state, hash `none`, settings and the single notice kind |
| AC2 | Applies the organisation value but resets every other setting to a hard-coded 3 or `warn`, or applies nothing | Settings are compared whole, with one platform mode that differs from the default so a hard-coded default is visible |
| AC3 | Applies a weaker value, or rejects without the floor field, or rejects a stricter mode | Exact deep equality of both rejection objects, and discovery `block` must apply |
| AC4 | Truncates `4.5` to 4, coerces `"4"` to 4, accepts 21, accepts `strict` | One test per row; each row names its expected reason; the "alone" witness setting proves the rest still applied |
| AC5 | Rejects a value equal to the floor (off by one), rejects `1e1`/`4.0`, caps at 19 | The three rows fail on exactly the offending value |
| AC6 | Treats an array as an object (`typeof` only) | `thresholds: []` row |
| AC7 | Silently drops unknown keys, or lists only top-level ones | Exact `notRecognised` contents including the two dotted paths |
| AC8 | Falls back to platform values for a malformed file, returns `settings` rather than `null`, echoes the key into the reason, uses `JSON.parse` only (misses duplicates and `__proto__`) | One test per row; sentinel strings from the file must be absent from the whole result |
| AC9 | Counts characters not bytes; counts raw bytes before CRLF normalisation; off by one at 10240 | Multi-byte test and the exact boundary tests (10240 accepted, 10241 refused) |
| AC10 | Measures size before normalising | The LF 10,200-byte file in CRLF form (over the limit raw) must be accepted |
| AC11 | Hashes raw bytes, or strips the BOM but not CRLF, or `hashRuleText` is a second, different normaliser | Independent `crypto` SHA-256 over the LF form, compared for all three forms and for `hashRuleText` |
| AC12 | Returns `none` or nothing for a malformed file | Hash compared to an independently computed value for three malformed inputs |
| AC13 | Rejects both Given/When/Then and criteria, or neither | Fixture on disk; exactly one rejection, exact reason, applied values |
| AC14 | Uses a counter, random or clock in the result, or returns shared mutable objects | Deep equality of two calls; frozen inputs; mutation of the first result must not change the second |
| AC15 | Imports `fs` or uses `Date` | Static scan of `require` calls and of the `Date` token; the clock-unusable run throws if the clock is touched |
| AC16 | Compares Given/When/Then with the file's own criteria value 2 instead of the effective 3 (the reason text would say 2), or accepts 4 because the criteria value was rejected | The effective 3 versus 4 case: exact reason text names `3` |

---

## Coverage gaps

No acceptance criterion is left without an automated test. No criterion depends on browser layout, so no gap has the `CSS-layout-dependent` type and no end-to-end tooling is needed. Three places where the story is silent are recorded below under "Criteria that need a story edit"; none of them stops a test from being written, because the tests assert only what the story states.

---

## Criteria that need a story edit

The story is not changed by this plan. Each item says what cannot be asserted exactly and what the test does instead.

1. **`floor` and `setting` are specified only for AC3.** The result's `rejections` entries are `{ setting, given, floor, reason }`. AC3 states all four fields for a threshold below the floor and for a weaker mode. For every other rejection class (not an integer, above 20, mode `strict`, the three note classes, a section that is not an object, Given/When/Then above criteria) the story gives the reason text but not the `floor` value (a number, the platform mode, `null`, or absent) and, for notes and sections, not the `setting` name. Tests for those rows assert `reason`, `given` and the number of rejections exactly, and assert `setting` as the dotted key path the AC3 pattern implies (`thresholds.acceptanceCriteriaMinimum`, `modes.discovery`, `note`, `thresholds`, `modes`), but do not assert `floor` for them. Suggested edit: add one sentence naming `floor` for each class (for example `null` where there is none) and the `setting` for the note and sections.
2. **The truncation of a rejected note's `given` to 100 code points has no acceptance criterion.** It is stated in the "Rejection reasons (exact text)" bullet and in the review run 5 answer (5-L2) only. The plan tests it (test T37) so the rule cannot regress, but the Definition of Ready (DoR) contract has no AC to cite for it. Suggested edit: add the sentence to AC4's note rows.
3. **Values of `note` and `schemaVersion` when there is none, and of `rejections` and `notRecognised` for `no-file`, are not stated.** AC1 states settings, state, hash and notices only. Tests for `no-file` assert `rejections` and `notRecognised` are empty lists (the natural reading of "a list") and assert `note` is `null` or `undefined` and `schemaVersion` is `null` or `undefined` (loosely, so either choice passes). Suggested edit: state `note: null` and `schemaVersion: null` for `no-file` and `malformed`.

No criterion is impossible or contradictory. Items 1 to 3 are story clarifications, not blockers.

---

## Test Data Strategy

**Source:** Synthetic (every test builds its own file text, Buffer and expected values in the test), plus one small fixture file the story names, plus the repository's real `governance/check-modes.json` read for the platform modes.
**PCI/sensitivity in scope:** No
**Availability:** Available now (the one fixture file is created with the tests; its content is fixed below)
**Owner:** Self-contained

Rules for the test file:
- Build text with `JSON.stringify` of small objects, and with literal strings where the test is about the exact bytes (duplicate keys, escaped keys, CRLF, BOM).
- Compute every expected hash independently in the test with `require('crypto').createHash('sha256')` over the LF-normalised, BOM-less bytes; never by calling the module's own `hashRuleText`, except in the AC11 test that asserts `hashRuleText` equals the result's `hash`.
- Use unusual sentinel strings (for example `zzSentinelKey`, `zzSentinelValue`) for the "no echo" assertions so a leak is found by `JSON.stringify(result).includes(sentinel)`.
- Use a "witness" setting in every row of a table: a second valid setting in the same file (for example `modes.benefit-metric: "block"`) whose application proves the bad row rejected "that setting alone".

### Data requirements per AC

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1 | `undefined`, `null`; platform fixture; a second run with floors 5 and 5 and all-`block` modes | Synthetic | None | The second run proves the platform values come from the arguments, not constants |
| AC2 | `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":5},"modes":{"discovery":"block"}}` | Synthetic | None | |
| AC3 | `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":2},"modes":{"definition-of-ready":"warn","discovery":"block"}}` | Synthetic | None | |
| AC4 | One file per row, built from the bad value plus a witness | Synthetic | None | 501-code-point note built with `'x'.repeat(501)`; newline note `"a\nb"` as a JSON escape |
| AC5 | Three files, one per row | Synthetic | None | `1e1` and `4.0` written as literal text, not through `JSON.stringify` (which would print 10 and 4) |
| AC6 | `{"schemaVersion":1,"thresholds":[]}` and `{"schemaVersion":1,"modes":"strict"}` | Synthetic | None | |
| AC7 | `{"schemaVersion":1,"foo":1,"thresholds":{"foo":2},"modes":{"deploy":"block"}}` | Synthetic | None | |
| AC8 | One text per row (listed in the test) | Synthetic | None | Invalid UTF-8 row is a `Buffer` (`Buffer.from([0x7b, 0xff, 0xfe, 0x7d])`) |
| AC9, AC10 | Files built by padding a valid object with JSON whitespace and a multi-byte string value to exact byte counts | Synthetic | None | Padding recipe in the AC9 and AC10 tests; byte length asserted with `Buffer.byteLength` in the test before use, so a wrong recipe fails loudly |
| AC11, AC12 | One content in three byte forms; three malformed inputs | Synthetic | None | |
| AC13 | `tests/fixtures/gac-s10a1-gwt-above-criteria.json` | Fixture | None | Exact content: `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":5}}` followed by one line feed |
| AC14 | Any two identical calls; frozen floors and modes objects | Synthetic | None | |
| AC15 | The module's own source file | Existing code | None | Read with `fs.readFileSync` in the test |
| AC16 | `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":2,"givenWhenThenMinimum":4}}` | Synthetic | None | |
| NFR | A 10240-byte file of many keys; sentinel-bearing files | Synthetic | None | |

### PCI / sensitivity constraints

None. No real organisation data is used.

### Gaps

None. The fixture file is fully specified above.

---

## Unit Tests

All tests call the pure function or `hashRuleText` directly. Each test is named so a failure names its row. A test counts once per row.

### T1 to T3: no text gives the platform values (AC1)

- **Verifies:** AC1
- **Precondition:** The platform fixture.
- **Action:** T1 calls `interpretTenantRules(undefined, floors, modes)`. T2 calls it with `null`. T3 calls it with floors `{5,5}` and every mode `block`.
- **Expected result:** T1 and T2: `state` is `no-file`; `hash` is `none`; `settings` deep-equals `{ acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3, modes: { discovery: 'warn', 'benefit-metric': 'warn', definition: 'warn', 'test-plan': 'warn', 'definition-of-ready': 'block' } }`; `notices` has length 1 and its `kind` is `no-file`; `rejections` and `notRecognised` are empty lists. T3: settings are 5 and 5 and all five modes `block`, so the platform values come from the arguments. `note` and `schemaVersion` are `null` or `undefined`.
- **Edge case:** Yes (`undefined` and `null` are distinct inputs; T3 defeats hard-coded defaults)

### T4: a valid file applies its two settings and nothing else (AC2)

- **Verifies:** AC2
- **Precondition:** Text `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":5},"modes":{"discovery":"block"}}`; platform fixture.
- **Action:** Call the function.
- **Expected result:** `state` is `file`; `settings.acceptanceCriteriaMinimum` is 5; `settings.givenWhenThenMinimum` is 3; `settings.modes.discovery` is `block`; the other four modes equal the platform modes; `rejections` and `notRecognised` are empty; `schemaVersion` is 1; `hash` equals the independently computed SHA-256 (64 lower-case hexadecimal characters); `notices` is empty.
- **Edge case:** No

### T5: below-floor threshold and weaker mode are rejected with exact objects (AC3)

- **Verifies:** AC3
- **Precondition:** Text with criteria 2, `modes.definition-of-ready` `warn`, `modes.discovery` `block`; platform fixture.
- **Action:** Call the function.
- **Expected result:** `settings.acceptanceCriteriaMinimum` is 3; `settings.modes['definition-of-ready']` is `block`; `settings.modes.discovery` is `block`; `rejections` deep-equals, in this order, `[{ setting: 'thresholds.acceptanceCriteriaMinimum', given: 2, floor: 3, reason: 'is below the platform floor of 3' }, { setting: 'modes.definition-of-ready', given: 'warn', floor: 'block', reason: 'is weaker than the platform mode block' }]` (order follows the stated order of evaluation: thresholds, then modes).
- **Edge case:** No

### T6 to T14: one setting rejected alone, with its exact reason (AC4)

- **Verifies:** AC4
- **Precondition:** For each row a file `V1` plus the bad value plus a witness setting (a valid second setting, see Test Data Strategy); platform fixture.
- **Action:** Call the function once per row.
- **Expected result:** For every row: `rejections` has exactly one entry; its `reason` equals the row's text exactly and does not contain the offending value; its `given` equals the offending value (for a note, see T37); the platform value applies for that setting; the witness setting is applied; `state` is `file`.

| Test | Row (value and setting) | Exact reason expected |
|------|-------------------------|-----------------------|
| T6 | `thresholds.acceptanceCriteriaMinimum` is the string `"4"` | `must be a whole number` |
| T7 | `thresholds.acceptanceCriteriaMinimum` is `true` | `must be a whole number` |
| T8 | `thresholds.acceptanceCriteriaMinimum` is `null` | `must be a whole number` |
| T9 | `thresholds.acceptanceCriteriaMinimum` is `4.5` | `must be a whole number` |
| T10 | `thresholds.acceptanceCriteriaMinimum` is `21` | `must not be above 20` |
| T11 | `modes.discovery` is `"strict"` | `must be warn or block` |
| T12 | `note` is the number `42` | `the note must be text` |
| T13 | `note` is 501 code points (`'x'.repeat(501)`) | `the note is over 500 characters` |
| T14 | `note` is `"a\nb"` (a newline) | `the note contains a control character` |

- **Edge case:** Yes for each (these are the boundary values)

### T15 to T17: further rows of the same table, at the edges (AC4)

- **Verifies:** AC4 (note rules at their limits; the story's "500 Unicode code points (`Array.from`)" and "U+0000 to U+001F, U+007F")
- **Precondition:** `V1` plus a note, plus a witness.
- **Action:** T15: a note of exactly 500 astral code points (`'\u{1F600}'.repeat(500)`, 1000 UTF-16 units, 2000 bytes). T16: a note containing a tab (U+0009 written as the JSON escape `\t`). T17: a note containing U+007F (written `\u007f`).
- **Expected result:** T15 is accepted: `note` equals the 500-code-point string, no rejection (a count by UTF-16 length would wrongly reject it). T16 and T17: one rejection with reason `the note contains a control character`, the note is not returned in `note`.
- **Edge case:** Yes

### T18, T19, T20: valid values are applied (AC5)

- **Verifies:** AC5
- **Precondition:** Three files, platform fixture.
- **Action:** Call once per row; the file text for T19 is written literally with `1e1` and `4.0`.
- **Expected result:**

| Test | File | Expected |
|------|------|----------|
| T18 | criteria 3, Given/When/Then 3, note `Our rules` | settings 3 and 3; `note` is `Our rules`; `schemaVersion` is 1; no rejections |
| T19 | criteria `1e1`, Given/When/Then `4.0` | settings 10 and 4; no rejections |
| T20 | criteria 20, Given/When/Then 20 | settings 20 and 20; no rejections |

- **Edge case:** Yes (equal to the floor; exponent and trailing-zero forms; the upper bound)

### T21, T22: a section that is not an object is rejected whole (AC6)

- **Verifies:** AC6
- **Precondition:** T21: `{"schemaVersion":1,"thresholds":[]}` with `modes.discovery` `block` as the witness. T22: `{"schemaVersion":1,"modes":"strict"}` with criteria 5 as the witness.
- **Action:** Call the function.
- **Expected result:** One rejection with reason `must be an object` and `setting` `thresholds` (T21) or `modes` (T22); the settings under that section keep the platform values (T21: 3 and 3; T22: the platform modes); the witness in the other section is applied.
- **Edge case:** Yes

### T23: unknown keys are ignored and listed (AC7)

- **Verifies:** AC7
- **Precondition:** `{"schemaVersion":1,"foo":1,"thresholds":{"foo":2},"modes":{"deploy":"block"}}`.
- **Action:** Call the function.
- **Expected result:** `state` is `file`; `settings` equal the platform values (nothing applied, `modes.deploy` creates no `deploy` key in `settings.modes`); `rejections` is empty; `notRecognised`, compared as a sorted list, equals `['foo', 'modes.deploy', 'thresholds.foo']` (the story does not fix the order; see Test gaps).
- **Edge case:** No

### T24 to T36: malformed table (AC8)

AC8 is one table; each row is its own test. For every row the test asserts all of: `state` is `malformed`; `settings` is `null`; `notices` has length 1 and its `kind` is `malformed`; the notice reason text equals the row's text exactly; `JSON.stringify(result)` does not contain the row's sentinel key name or value (a leak anywhere in the result is a failure); and `hash` matches `/^[0-9a-f]{64}$/` (the SHA-256 of the normalised bytes; for the empty row it equals `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`, not `none`). The notice text is read from the notice's `text` field.

| Test | Row (text) | Exact reason expected |
|------|-----------|-----------------------|
| T24 | `{"schemaVersion":1,"zzSentinelKey": zzSentinelValue}` (not valid JSON) | `not valid JSON` |
| T25 | the empty string `''` | `the file is empty` |
| T26 | `[1,2]` | `the file is not a JSON object` |
| T27 | `"zzSentinelValue"` (a JSON string) | `the file is not a JSON object` |
| T28 | `null` (the text, not the value) | `the file is not a JSON object` |
| T29 | `{"thresholds":{}}` (no `schemaVersion`) | `schemaVersion is missing or not 1` |
| T30 | `{"schemaVersion":"1"}` (a string) | `schemaVersion is missing or not 1` |
| T31 | `{"schemaVersion":2}` | `schemaVersion is missing or not 1` |
| T32 | `{"schemaVersion":1,"__proto__":{"zzSentinelKey":1}}` (top level) | `the file holds a forbidden key` |
| T33 | `{"schemaVersion":1,"thresholds":{"constructor":1}}` (depth 2) | `the file holds a forbidden key` |
| T34 | `{"schemaVersion":1,"modes":{"prototype":"block"}}` (depth 2) | `the file holds a forbidden key` |
| T35 | `{"schemaVersion":1,"zzSentinelKey":1,"zzSentinelKey":2}` (top-level duplicate) | `the file holds a duplicate key` |
| T36 | `Buffer.from([0x7b, 0xff, 0xfe, 0x7d])` (invalid UTF-8) | `the file is not valid UTF-8` |

- **Edge case:** Yes for each row. `JSON.parse` alone would keep the last duplicate and would turn `__proto__` into an own property, so rows T32 to T35 fail unless the tokenizer exists.

### T37: a rejected note's `given` is cut to 100 code points (rule stated outside the ACs)

- **Verifies:** Architecture constraint "Rejection reasons (exact text)" (review answer 5-L2); recorded under "Criteria that need a story edit" item 2
- **Precondition:** A note of 10,000 `'y'` characters (under the 10240-byte limit once the file is built: 10,000 plus the key text stays under 10240).
- **Action:** Call the function.
- **Expected result:** One rejection, reason `the note is over 500 characters`; `Array.from(rejection.given).length` is exactly 100 and `rejection.given` equals the first 100 characters; a second case with a rejected note whose first 100 code points are astral characters proves it counts code points, not UTF-16 units (`Array.from(given).length` is 100).
- **Edge case:** Yes

### T38 to T44: more malformed rows, at depth and by escape (AC8, hardening of the tokenizer)

- **Verifies:** AC8 (the story requires "any depth" and "comparing keys on their decoded names")
- **Precondition and action:** Each is a text passed to the function.
- **Expected result:** Each is `malformed`, `settings` null, one `malformed` notice, with the reason shown, no sentinel echoed:

| Test | Text | Reason |
|------|------|--------|
| T38 | `{"schemaVersion":1,"thresholds":{"zzSentinelKey":1,"zzSentinelKey":2}}` (duplicate in a nested object) | `the file holds a duplicate key` |
| T39 | `{"schemaVersion":1,"a":1,"a":2}` (duplicate by escape: `a` and the escaped `a`) | `the file holds a duplicate key` |
| T40 | `{"schemaVersion":1,"__proto__":{}}` (forbidden key written with an escape) | `the file holds a forbidden key` |
| T41 | `{"schemaVersion":1,"thresholds":{"deep":{"deeper":{"__proto__":1}}}}` (forbidden key at depth 4) | `the file holds a forbidden key` |
| T42 | `{"schemaVersion":1}` followed by `{"x":1}` (two documents in one text) | `not valid JSON` |

Two negative tests in the same group must be accepted (state `file`, no rejections), so the tokenizer is not over-eager:
- T43: the same key name in two different objects, `{"schemaVersion":1,"thresholds":{"x":1},"modes":{"x":1}}` (not a duplicate; `x` is listed in `notRecognised` twice as `thresholds.x` and `modes.x`).
- T44: the word `__proto__` as a value, not a key: `{"schemaVersion":1,"note":"__proto__ constructor prototype"}`; the note is applied.
- **Edge case:** Yes

### T45 to T48: size is counted in bytes, after normalisation (AC9)

- **Verifies:** AC9
- **Precondition:** A valid object padded to an exact byte length. The recipe: start from `{"schemaVersion":1,"pad":"` and end with `"}`, fill the string value with `é` (two bytes each) and, where needed, one ASCII `x` to reach the exact count; assert `Buffer.byteLength(text)` in the test before calling.
- **Action and expected result:**

| Test | Text | Expected |
|------|------|----------|
| T45 | Multi-byte file of 6,000 `é` (6,000 characters, so under 10240 characters, 12,000 bytes) | `malformed`, reason `the file is over 10240 bytes` |
| T46 | Multi-byte file of exactly 10240 bytes | `state` is `file` (accepted) |
| T47 | ASCII file of exactly 10240 bytes | `state` is `file` |
| T48 | ASCII file of exactly 10241 bytes | `malformed`, reason `the file is over 10240 bytes` |

- **Edge case:** Yes (boundary at 10240 and 10241)

### T49: size is measured after normalisation, so CRLF does not push a file over (AC10)

- **Verifies:** AC10
- **Precondition:** An LF file of exactly 10,200 bytes (a valid object padded with JSON whitespace including at least 100 line feeds); its CRLF form (`replace(/\n/g, '\r\n')`) is over 10240 bytes; assert both lengths in the test.
- **Action:** Call the function on the LF text and on the CRLF text.
- **Expected result:** Both have state `file`, neither is malformed, and the two results are deeply equal.
- **Edge case:** Yes

### T50 to T52: one hash for LF, CRLF and BOM forms; `hashRuleText` agrees (AC11)

- **Verifies:** AC11
- **Precondition:** The content `{"schemaVersion":1,\n"thresholds":{"acceptanceCriteriaMinimum":4}}\n` in three forms: LF; CRLF; a leading BOM (the character U+FEFF, bytes EF BB BF) followed by LF content. `expected` is `sha256` of the LF form computed in the test with `crypto`.
- **Action and expected result:**
  - T50: call the function on each of the three forms. The three results are deeply equal to each other, each `hash` equals `expected`, and each `hashRuleText(form)` equals that result's `hash` (and equals `expected`).
  - T51: the same three forms passed as `Buffer.from(form, 'utf8')`, and as a Buffer carrying the three BOM bytes: results equal T50's. A BOM and CRLF in the same input also give `expected`.
  - T52: `hashRuleText(null)` and `hashRuleText(undefined)` are `none`; `hashRuleText('')` is `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`; a lone carriage return (not part of CRLF) is kept: the hash of `"a\rb"` differs from the hash of `"a\nb"` and equals the SHA-256 of `"a\rb"`.
- **Edge case:** Yes

### T53 to T55: a malformed file still returns its hash (AC12)

- **Verifies:** AC12
- **Precondition:** T53: invalid JSON text with CRLF line endings. T54: text with a forbidden key and a leading BOM. T55: a 10241-byte file.
- **Action:** Call the function.
- **Expected result:** `state` is `malformed`; `hash` equals the independently computed SHA-256 of the normalised bytes (BOM removed, CRLF turned to LF) of that input; it is never `none`.
- **Edge case:** Yes

### T56: Given/When/Then above the effective criteria minimum is rejected, from a fixture on disk (AC13)

(This is the integration test; it is listed under Integration Tests below and counted there.)

### T57, T58: results are deterministic and independent (AC14)

- **Verifies:** AC14
- **Precondition:** The AC3 text (it has rejections) with frozen inputs: `Object.freeze` applied to the floors object and to the modes object.
- **Action:** T57: call twice with the same arguments. T58: call, then change the first result (set `result.settings.acceptanceCriteriaMinimum = 99`, push onto `result.rejections`), then call again.
- **Expected result:** T57: `assert.deepStrictEqual` of the two results; no throw on frozen inputs (so the function does not modify its inputs). T58: the second result is unchanged by the changes to the first (no shared mutable objects).
- **Edge case:** Yes

### T59 to T61: the module touches no file, network or clock (AC15)

- **Verifies:** AC15
- **Precondition:** The source text of `src/enforcement/tenant-rules.js`.
- **Action and expected result:**
  - T59: extract every `require(...)` argument with a regular expression over the source; the set equals `['crypto']` exactly (no `fs`, `http`, `https`, `net`, no relative require).
  - T60: the source contains no `Date` token (`/\bDate\b/`), and no `Math.random`.
  - T61: replace `global.Date` with a stub whose constructor and `now` throw, run the AC1 call (T1) and the AC2 call (T4) and assert the same results as T1 and T4; restore `Date` in a `finally`. The test prints nothing while the stub is in place.
- **Edge case:** Yes. (The story's wording "with `Date` frozen" is read as "unusable": a clock fixed to one instant would not prove the clock is never read.)

### T62: order of evaluation, criteria rejected then Given/When/Then rejected (AC16)

- **Verifies:** AC16
- **Precondition:** `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":2,"givenWhenThenMinimum":4}}`; platform fixture.
- **Action:** Call the function.
- **Expected result:** `settings.acceptanceCriteriaMinimum` is 3 and `settings.givenWhenThenMinimum` is 3; `rejections` deep-equals in this order a first entry with `setting` `thresholds.acceptanceCriteriaMinimum`, `given` 2, `floor` 3, `reason` `is below the platform floor of 3`, and a second entry with `setting` `thresholds.givenWhenThenMinimum`, `given` 4 and `reason` exactly `is above the acceptance criteria minimum of 3, so no story could meet it`.
- **Edge case:** Yes (the dependency between two settings)

## Integration Tests

### T56: Given/When/Then above criteria, from the named fixture file (AC13)

- **Verifies:** AC13
- **Components involved:** The module and `tests/fixtures/gac-s10a1-gwt-above-criteria.json` read through `fs.readFileSync` (as text and as a Buffer).
- **Precondition:** The fixture file exists with the exact content given in Test Data Strategy; platform fixture.
- **Action:** Read the file; call the function on the text and, in a second call, on the Buffer.
- **Expected result:** For both: `settings.acceptanceCriteriaMinimum` is 4; `settings.givenWhenThenMinimum` is 3; `rejections` has exactly one entry for `thresholds.givenWhenThenMinimum` with `given` 5 and reason exactly `is above the acceptance criteria minimum of 4, so no story could meet it`; the two results are equal.

## NFR Tests

NFR tests assert only the stated outcome (EXP-007 scope rule).

### T63: a 10240-byte file is read in under 50 milliseconds (Performance)

- **NFR addressed:** Performance
- **Measurement method:** Build a worst-case valid file of 10240 bytes (many short unknown keys so the tokenizer and the unknown-key listing work hardest). One warm-up call, then 20 calls timed with `process.hrtime.bigint()`; take the median.
- **Pass threshold:** Median under 50 milliseconds (the maximum is also printed; the test fails on the median so a single slow run under load cannot fail it)
- **Tool:** Node

### T64: nothing from the file is executed (Security)

- **NFR addressed:** Security (nothing executed)
- **Measurement method:** Run the function over the files of T32 to T35, T40 and T41, and over a file whose note is `"constructor.constructor('return 1')()"`; afterwards check that `({}).zzSentinelKey === undefined`, that `Object.prototype` has no new own property names compared with the list taken before, and that no `global` property was added.
- **Pass threshold:** No change to `Object.prototype` or the global object; the note text is returned as a string and not evaluated.
- **Tool:** Node

### T65: nothing from the file is logged raw (Security)

- **NFR addressed:** Security (nothing logged raw)
- **Measurement method:** Replace `console.log`, `console.info`, `console.warn`, `console.error` and `process.stdout.write` and `process.stderr.write` with recorders; run all of T6 to T14, T24 to T44 inputs (each containing the sentinel strings); restore.
- **Pass threshold:** The recorded output is empty or contains no sentinel string.
- **Tool:** Node

### T66: the hash is always returned (Audit)

- **NFR addressed:** Audit
- **Measurement method:** Loop over one file input per state: `undefined` (expects `none`), a valid file, a file with rejections, and every malformed text from T24 to T36 and T38 to T42.
- **Pass threshold:** `hash` is `none` only for `undefined` and `null`; for every other input it matches `/^[0-9a-f]{64}$/`.
- **Tool:** Node

---

## Out of Scope for This Test Plan

- Reading the floors and modes files, the validator `settings` parameter, templated messages, the frozen verdict fixture and the check list (gac-s10a2).
- Fetching the file from a repository, caching, recording and screens (gac-s10b and gac-s10c stories).
- Organisation-added checks (gac-s18), the file's own text in the view (gac-s19), switching the platform's own modes (gac-s6), a version 2 file format.
- Whether any caller refuses on `malformed`: the function only returns the result; refusal is tested in the stories that call it.
- Accessibility: not applicable, no screen (stated in the story's NFRs).

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| `notRecognised` order is not stated | The story lists three paths in AC7 but says nothing about order | T23 compares a sorted list; if the owner wants a fixed order, the story must say so |
| Behaviour when several faults are present at once (for example invalid UTF-8 and over the size limit, or an empty text) is not specified | AC8 lists seven single-fault kinds | Every malformed test uses a single fault; precedence is left to the builder and should be stated in the story if gac-s10c4a needs a fixed order |
| `1.0` for `schemaVersion` (the number 1 written with a decimal point), `1e999` (parsed as infinity) and negative numbers for a threshold are not named | The story names `4.0` and `1e1` for thresholds only | Not tested; a story edit or a note in the DoR should settle them. `1e999` is expected to be `must be a whole number` |
| The hash of an input that is not valid UTF-8 has no stated byte normalisation | AC12 says "the SHA-256 of its normalised bytes" | T36 and the AC12 tests use bytes with no BOM or CRLF, so the result is unambiguous; the interaction is not tested |
| The one fixture file is created with the tests, not before | The story names a path, not content | Content is fixed in this plan; a missing or altered file fails T56 |
| A rejected note carries up to 100 code points in `given` | By design (5-L2) | T37 asserts the cut |
| Timing test T63 can be slow on a loaded machine | Median of 20 runs on a shared runner | Median rather than maximum; threshold 50 milliseconds is generous for a few kilobytes |
| Product constraint 2 (floors cannot be weakened) is proven only for the combination rule | The loader and the validators are other stories | gac-s10a2 and gac-s10c1a carry the end-to-end proofs |
