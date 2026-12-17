## Story: Hold the platform floors as data and read an organisation's rule file text against them

**Story ID:** gac-s10a
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]

## User Story

As a **platform owner**,
I want to **keep the platform's minimum numbers and modes in one data file and have one function turn an organisation's rule file text into effective settings**,
So that **no organisation setting can ever take effect below a floor, and every surface later reads the same answer**.

## Benefit Linkage

**Metric moved:** Tier 3 metric (no edit takes effect below a platform floor); Metric 2 (the diagram matches what actually runs: the numbers the diagram and the gates view show are the numbers the validators use); Metric 5 (tenants use the configurability)
**How:** It makes the floors data rather than numbers repeated in code, and fixes in one tested function the rules that decide what an organisation's file may set. Nothing in version 1 changes behaviour until an organisation writes a file. The Tier 3 metric rows require sign-off at definition of ready (DoR): the platform owner signs, which is stated here so it does not surface late.

## Architecture Constraints

- ADR-013 (architecture decision record 13): rules are read and applied only in the shared governance package (`src/enforcement/`); no surface reimplements them. Two new modules live there. `src/enforcement/tenant-rules.js` holds the pure function `interpretTenantRules(text, floors, platformModes)`: text and two plain objects in, one result object out, with no file, network or clock access (the module does not import `fs`, `http`, `https` or `net` and does not call `Date`). `src/enforcement/platform-floors.js` holds the small loader `loadPlatformFloors(repoRoot)` that reads `governance/platform-floors.json` and `governance/check-modes.json` and returns the `floors` and `platformModes` objects the function takes. The loader is the only code in this story that touches a file.
- The format is the owner-approved one in `artefacts/2026-12-14-gates-audit-configurable-checks/reference/tenant-rules-format.md` (reading rules 1 to 4 are this story; rule 5 notices are produced here as data and shown by gac-s10b and gac-s10c; rules 6 to 8 belong to gac-s10b and gac-s10c). Where this story and that file differ, that file is the source of truth, except for the additions listed in "Format clarifications" below and the change to rule 4 (a malformed file is refused, not replaced by platform values), all accepted by the owner and recorded in `decisions.md` (2026-12-18).
- **The combination rule (one formula for every surface).** For a threshold the effective value is the larger of the platform floor and the organisation's value when that value is valid, otherwise the floor. For a mode the effective mode is the stricter of the platform mode and the organisation's mode, where `block` is stricter than `warn`. When the platform later switches a stage to `block` (gac-s6), that stage's floor for every organisation rises with it and an organisation's `warn` for that stage is then rejected as weaker than the platform mode.
- **Result object.** `{ settings: { acceptanceCriteriaMinimum, givenWhenThenMinimum, modes: { discovery, 'benefit-metric', definition, 'test-plan', 'definition-of-ready' } }, rejections: [ { setting, given, floor, reason } ], notRecognised: [ dotted key paths ], notices: [ { kind, text } ], state, hash, schemaVersion, note }`. `state` is one of `no-file` (no text given), `file` (read, possibly with rejections) or `malformed` (the file cannot be understood: the result carries no effective settings, `settings` is `null`, and every caller must refuse, see below). `kind` in a notice is one of `no-file`, `malformed`, `floors-unreadable`, `modes-unreadable`. `hash` is described below. A `malformed` result never yields settings: no caller passes it to a validator, and the platform values are not substituted (owner decision, decisions.md 2026-12-18, which changed rule 4 of the format: a malformed file is refused like an unreadable repository, never silently replaced by the platform values). `note` is the organisation's note when valid, otherwise null.
- **The hash input is defined once.** `hash` is the lower-case hexadecimal SHA-256 (Secure Hash Algorithm, 256 bit) of the file's raw bytes after exactly two normalisations: a leading UTF-8 (8-bit Unicode Transformation Format) byte order mark (BOM, the three bytes EF BB BF that some Windows editors add) is removed, and every carriage return plus line feed pair is replaced by a line feed. The function takes the file as a string or a Buffer; a string is encoded as UTF-8 first. The same committed file therefore has the same hash whether it was read as decoded text through the GitHub Contents API or from a Windows working copy with CRLF line endings, so a web result and a command line result can be compared. The hash is `none` only when no text was given, and is computed for a file that is then rejected as malformed, so the record shows what was read.
- **Size is measured on raw bytes.** The limit is 10240 bytes (10 KB), checked on the raw input before any normalisation and before parsing, so a note with multi-byte characters cannot pass a character count and fail a byte count. The note limit is 500 Unicode code points (counted with `Array.from`, not UTF-16 units).
- **Fail closed on missing platform data.** `src/enforcement/platform-floors.js` exports one constant `LAST_RESORT = { acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3, mode: 'block' }`. These are the only platform numbers left in code; a test guards that no other literal 3 is used as an acceptance criteria or Given/When/Then comparison in `src/enforcement/cli-outer-loop.js`. When `governance/platform-floors.json` is missing, unreadable, not valid JSON, not an object, or holds a floor that is not an integer from 3 to 20, the loader returns the last resort numbers (3 and 3) and a notice of kind `floors-unreadable`. When `governance/check-modes.json` is missing, unreadable, not valid JSON, or lacks a valid `warn` or `block` for a stage, every stage (or the stage with the bad value) is treated as `block` and a notice of kind `modes-unreadable` is returned, which is the fail closed rule `readCheckModes` in `src/web-ui/modules/gate-check-results.js` already follows. A floor can never be `undefined`, `NaN` or below 3 after loading.
- **How validators receive settings.** `validate(artefactPath, gateName, repoRoot, context)` in `src/enforcement/cli-outer-loop.js` keeps its signature. An optional `context.settings` object `{ acceptanceCriteriaMinimum, givenWhenThenMinimum }` carries the minimums. When it is absent the validator uses the platform values from `loadPlatformFloors(repoRoot)`. When a value in it is not an integer from 3 to 20 the validator uses the last resort 3 for that value, never `undefined`. Validators take no modes: modes are applied by the callers (gac-s10c). Passing the organisation's settings at each call site is gac-s10c; this story adds the parameter and changes no call site's behaviour. The call sites that will pass it are: `runAndRecord` in `src/web-ui/modules/gate-check-results.js` (called from `src/web-ui/routes/journey.js`), the definition-of-ready refusal path in `src/web-ui/routes/journey.js`, `src/enforcement/cli-gate-advance.js`, and `checkHGates` in `src/enforcement/governance-package.js` (used by continuous integration, CI).
- **Messages keep their text.** The three comparisons in `cli-outer-loop.js` are templated so the text for the default value is character for character what it is today: `DEFINITION_COMPLETE FAIL: minimum ${n} ACs required, found ${count}`, `H2 FAIL: minimum ${n} ACs required, found ${count}` and `H2 FAIL: fewer than ${n} ACs in Given/When/Then format (found ${count})`, with `n` equal to 3 by default.
- **Touchpoints that change as a result.** `governance/check-list.json` quotes validator lines verbatim (the H2 line appears at lines 1146 and 1189 and the definition-complete line is quoted too) and `src/enforcement/check-list.js` and `scripts/check-gate-list.js` fail when a cited line no longer holds the quoted text or has moved. Templating the numbers changes those source lines, and every other entry citing `cli-outer-loop.js` may shift line number. This story's contract therefore names: `governance/check-list.json` (updated quotes and line numbers, and the note near line 176 that says "at least 3 acceptance criteria" now saying "3 by default, raised by an organisation's rule file"), `tests/check-cli-outer-loop.js` (assertions T8c and T9c, which look for `minimum 3 ACs required` and must still pass for the default), and the test that runs `node scripts/check-gate-list.js`. The rule version recorded with results (`ruleVersion()` hashes the whole validator file) changes once this lands; every result recorded afterwards carries the new rule version, which is expected.
- Product constraints 2 (floors cannot be weakened) and 5 (files versioned and hashed): the function returns the hash so gac-s10b can record it.
- Input validation: the text is parsed as JSON only after the size check; a parse failure rejects the whole file; the function never evaluates anything from the file and never logs file text raw.
- No network, no screen, no database in this story.

### Format clarifications this story adds to the owner-approved format (accepted by the owner, decisions.md 2026-12-18)

| Case | Result |
|------|--------|
| `schemaVersion` missing | The file is malformed. The format says "all keys are optional" and also that the file must have `schemaVersion` equal to 1; `schemaVersion` is the one required key (accepted by the owner). |
| `schemaVersion` present but not the number 1 (`2`, `"1"`, `null`) | The file is malformed. |
| Valid JSON that is not an object (`null`, `[]`, `"x"`, `4`) | The file is malformed. |
| A prototype pollution key (`__proto__`, `constructor`, `prototype`) at any depth | The file is malformed. The format only says "malformed"; looking at any depth and rejecting the file is stricter and is recorded as an addition. |
| A duplicate key at any depth in the same object | The file is malformed (the last duplicate would otherwise silently win and a reader could not see what the text says). |
| `thresholds` or `modes` present but not an object | That section is rejected as a whole with a reason; its settings keep the platform value. |
| Unknown key at the top level, inside `thresholds` or inside `modes` (for example `modes.deploy`, `thresholds.foo`) | Ignored and listed in `notRecognised` as a dotted path. |
| A threshold written `4.0` or `1e1` | Accepted as 4 and 10: after parsing, JSON has no separate integer type, and the hash still covers the text as written. A string (`"4"`), a boolean, `null`, a fraction (`4.5`) or a value above 20 is rejected for that setting. |
| A note that is not a string, is over 500 code points, or contains a control character (U+0000 to U+001F or U+007F, which includes a newline) | The note alone is rejected with a reason; the other settings are unaffected. |
| A Given/When/Then minimum larger than the effective acceptance criteria minimum | No story can pass (a Given/When/Then clause count cannot exceed the criteria count), so the Given/When/Then setting alone is rejected with that reason and the platform Given/When/Then value applies. An acceptance criteria minimum of 20 on its own is allowed; gac-s10c makes that case visible. |

## Dependencies

- **Upstream:** gac-s4 (done: the validators already return a result for each check and the modes file exists)
- **Downstream:** gac-s10b, gac-s10c (and gac-s18 reuses the function once a version 2 format exists)

## Acceptance Criteria

**AC1:** Given the platform floors file and no rule file text (`undefined`, `null`), When `interpretTenantRules` is called, Then `settings` equal the platform values (3 acceptance criteria, 3 Given/When/Then clauses and the modes in `governance/check-modes.json`), `state` is `no-file`, `hash` is `none`, and `notices` holds one notice of kind `no-file`.

**AC2:** Given a rule file of at most 10240 bytes with `schemaVersion` 1, a threshold from its floor to 20 and a mode of `warn` or `block` not weaker than the platform mode, When the function is called, Then each such setting is applied and each unset setting keeps the platform value.

**AC3:** Given a threshold below its floor, or a mode weaker than the platform mode (for example `definition-of-ready` set to `warn`), When the function is called, Then the platform value is applied for that setting alone and every other setting in the same file is applied as AC2 describes.

**AC4:** Given the rejection in AC3, When the result is read, Then `rejections` holds one entry naming the setting (for example `modes.definition-of-ready`), the value given and the floor (or the platform mode), with a reason text.

**AC5:** Given a threshold that is a string, a boolean, `null`, a fraction (`4.5`) or above 20, a mode that is not `warn` or `block`, or a note that is not a string, over 500 code points or holds a control character, When the function is called, Then that setting alone is rejected with its reason and the platform value applies; and a threshold written `4.0` or `1e1` is accepted as 4 and 10.

**AC6:** Given a `thresholds` or `modes` section that is not an object, or keys the format does not define at the top level, inside `thresholds` or inside `modes`, When the function is called, Then a bad section is rejected as a whole with a reason, the unknown keys are ignored, and each unknown key is listed in `notRecognised` as a dotted path (for example `modes.deploy`).

**AC7:** Given text that is not valid JSON, is empty, is not a JSON object, is over 10240 bytes (tested with a multi-byte file that is under 10240 characters but over 10240 bytes, which is rejected, and with a file of exactly 10240 bytes, which is accepted), has no `schemaVersion` or one that is not the number 1, or contains a prototype pollution key or a duplicate key at any depth, When the function is called, Then `state` is `malformed`, `settings` is `null` (the platform values are not substituted), `notices` holds a notice of kind `malformed` stating that the file is malformed and the reason (one reason text per case above), and `hash` is still returned.

**AC8:** Given the same file content as UTF-8 with LF line endings, with CRLF line endings, and with a leading byte order mark, When the function is called on each, Then the three results are identical including `hash`, and the hash equals a SHA-256 value computed independently in the test over the LF form; and a file that is rejected as malformed still returns its hash.

**AC9:** Given a Given/When/Then minimum larger than the effective acceptance criteria minimum (for example 5 and 4), When the function is called, Then the Given/When/Then setting alone is rejected with a reason that says it can never be met, and the platform Given/When/Then value applies.

**AC10:** Given the same text, floors and modes, When the function is called twice, Then the two results are deeply equal; and given a file in which a valid threshold changes, Then the hash changes.

**AC11:** Given `governance/platform-floors.json` deleted, empty, corrupt, an array, or holding a floor that is not an integer from 3 to 20 (tested one by one), When `loadPlatformFloors` runs, Then it returns the last resort numbers 3 and 3, a notice of kind `floors-unreadable`, and never `undefined` or `NaN`; and given a rule file that sets a threshold of 4 while the floors file is corrupt, Then the effective value is 4 (the organisation's stricter value still applies on top of the last resort).

**AC12:** Given `governance/check-modes.json` deleted, corrupt, or lacking a valid mode for a stage, When `loadPlatformFloors` runs, Then every affected stage is `block`, a notice of kind `modes-unreadable` is returned, and a rule file that sets that stage to `warn` has the setting rejected as weaker than `block`.

**AC13:** Given the validators accept `context.settings`, When `validate` is called with no `context.settings`, Then the minimums are the platform values; and When it is called with `{ acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4 }`, Then a story with 3 acceptance criteria fails the definition-complete check and the definition-of-ready check H2 with the messages `minimum 4 ACs required, found 3` and `fewer than 4 ACs in Given/When/Then format (found 3)`; and When a value in `context.settings` is `undefined`, `NaN` or `"4"`, Then 3 is used.

**AC14:** Given the validator messages quoted in `governance/check-list.json` and asserted in `tests/check-cli-outer-loop.js` (T8c and T9c), When the three comparisons are templated, Then with the default value the three messages are character for character unchanged (asserted for exact equality, not substring), `governance/check-list.json` quotes and line numbers match the source (`node scripts/check-gate-list.js` passes), and the existing tests pass.

**AC15:** Given a frozen fixture of old verdicts, `tests/fixtures/gac-s10a-old-verdicts.json`, generated once by a one-off script from the unchanged validators before any source edit and committed (each entry holds a stored story's path, the SHA-256 of its text, and the old overall verdict at the definition-complete gate and at definition of ready), When the comparison test runs over every stored story whose current text still has the recorded hash, Then every overall pass or fail verdict is the same as in the fixture.

**AC16:** Given the module `src/enforcement/tenant-rules.js`, When it is loaded in a test with `fs`, `http`, `https` and `net` replaced by throwing stand-ins and `Date` frozen, Then `interpretTenantRules` still returns the result of AC1 to AC10.

## Out of Scope

- Fetching the file from a repository, caching and recording (gac-s10b).
- Showing anything on a screen and passing the settings at each validator call site (gac-s10c).
- Organisation-added checks (gac-s18) and the file's own text in the view (gac-s19).
- Switching the platform's own modes (gac-s6).
- A version 2 file format (see gac-s18).

## NFRs

- **Performance:** The function returns in under 50 milliseconds for a file of 10240 bytes.
- **Security:** Size limit, prototype pollution guard and duplicate key rejection are tested; nothing from the file is executed or logged raw.
- **Accessibility:** Not applicable: no screen.
- **Audit:** The hash of the text read is always returned (`none` only when there is no text).

## Complexity Rating

**Rating:** 2
**Reason:** Well understood and pure, but it touches the hard-coded numbers that decide pass or fail, so the unchanged-verdict fixture and the fail closed rule matter.
**Scope stability:** Stable

## Review findings answered (review run 1, 2026-12-18)

- 1-H1 (floors file fail open): resolved in Architecture Constraints "Fail closed on missing platform data", AC11, AC12 and AC13.
- 1-M1 (pure function versus reading the modes; validator interface and four call sites): resolved by splitting the pure function from the loader, "How validators receive settings", and AC13.
- 1-M2 (combination rule undefined): resolved by "The combination rule", the "Format clarifications" table, AC5 to AC9. The open question about the missing `schemaVersion` case and about rule 4 (a typo silently dropping every stricter rule) is resolved by the owner's decision of 2026-12-18: the clarifications are accepted and a malformed file is refused, so AC7 now returns no settings.
- 1-M3 (hash input): resolved by "The hash input is defined once" and AC8.
- 1-M4 (AC7 not testable and two assertions): resolved by AC14 (messages) and AC15 (frozen fixture), two separate criteria.
- 1-M5 (check-list and test touchpoints, rule version): resolved by "Touchpoints that change as a result" and AC14.
- 1-L1 (Metric 2 missing): added to Benefit Linkage. 1-L2 (prototype pollution depth): any depth, recorded as an addition. 1-L3 (several assertions in one AC): AC3 and AC4 split; AC5 to AC7 each state one outcome for a listed set of inputs, which is one observable result, not several. 1-L4 (abbreviations): expanded on first use (ADR-013, SHA-256, BOM, CI, DoR; H2 is "definition-of-ready check H2, at least 3 acceptance criteria in Given/When/Then format"). 1-L5 (who signs): stated in Benefit Linkage. 1-L6 (relation to gac-s6): stated in "The combination rule".

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
