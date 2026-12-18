## Story: Read an organisation's rule file text against the platform floors with one pure function

**Story ID:** gac-s10a1
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]

## User Story

As a **platform owner**,
I want to **have one pure function turn an organisation's rule file text into effective settings, never below a platform floor**,
So that **every surface later reads the same answer and no organisation setting can take effect below a floor**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It fixes in one tested, pure function the rules that decide what an organisation's file may set, so no setting can be weaker than the platform's. It changes no behaviour by itself: nothing calls it until later stories. The Tier 3 metric rows need sign-off at definition of ready (DoR): the platform owner signs.

## Architecture Constraints

- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`). `src/enforcement/tenant-rules.js` holds the pure function `interpretTenantRules(text, floors, platformModes)`: text and two plain objects in, one result object out, with no file, network or clock access (the module does not import `fs`, `http`, `https` or `net` and does not call `Date`). The loader that reads the floors and modes files is gac-s10a2.
- The format is the owner-approved one in `artefacts/2026-12-14-gates-audit-configurable-checks/reference/tenant-rules-format.md` (reading rules 1 to 4 are this story). Where this story and that file differ, that file wins, except for the clarifications below and the change to rule 4 (a malformed file is refused, never replaced by platform values), all accepted by the owner and recorded in `decisions.md` (2026-12-18).
- **The combination rule.** For a threshold the effective value is the larger of the platform floor and the organisation's value when that value is valid, otherwise the floor. For a mode the effective mode is the stricter of the platform mode and the organisation's mode, where `block` is stricter than `warn`. When the platform later switches a stage to `block` (gac-s6), an organisation's `warn` for that stage is then rejected as weaker.
- **Result object.** `{ settings, rejections, notRecognised, notices, state, hash, schemaVersion, note }`. `settings` is `{ acceptanceCriteriaMinimum, givenWhenThenMinimum, modes: { discovery, 'benefit-metric', definition, 'test-plan', 'definition-of-ready' } }`, or `null` when `state` is `malformed`. `rejections` is a list of `{ setting, given, floor, reason }`; `notRecognised` a list of dotted key paths; `notices` a list of `{ kind, text }` with kind `no-file` or `malformed`. `state` is `no-file`, `file` or `malformed`. A `malformed` result never yields settings and the platform values are not substituted (owner decision, 2026-12-18): every caller refuses.
- **The hash input is defined once.** `hash` is the lower-case hexadecimal SHA-256 (Secure Hash Algorithm, 256 bit) of the file's bytes after exactly two normalisations: a leading UTF-8 (8-bit Unicode Transformation Format) byte order mark (BOM, the three bytes EF BB BF) is removed, and every carriage return plus line feed pair becomes a line feed. The function takes a string or a Buffer; a string is encoded as UTF-8 first. A committed file has the same hash whether read as decoded text through the GitHub Contents API or from a Windows working copy with CRLF line endings. The hash is `none` only when no text was given, and is returned for a file that is then rejected as malformed.
- **Size is measured once, after normalisation.** The limit is 10240 bytes of the normalised text, checked before parsing, so a committed file has one size on every surface. Bytes, not characters, are counted. The note limit is 500 Unicode code points (`Array.from`). Input that is not valid UTF-8 (a Buffer that does not decode, or a string holding U+FFFD) is malformed.
- **Duplicate keys.** `JSON.parse` keeps the last duplicate silently and turns `__proto__` into an own property, so a small tokenizer finds duplicate and forbidden keys at any depth, comparing keys on their decoded names.
- Product constraints 2 (floors cannot be weakened) and 5 (files versioned and hashed). The function never evaluates anything from the file and never logs file text raw.
- **Format clarifications (accepted by the owner, 2026-12-18):** `schemaVersion` is the one required key and must be the number 1; valid JSON that is not an object, a prototype pollution key (`__proto__`, `constructor`, `prototype`) or a duplicate key at any depth make the file malformed; `thresholds` or `modes` that is not an object is rejected as a section with a reason; unknown keys at the top level or inside `thresholds` or `modes` are ignored and listed; a threshold written `4.0` or `1e1` is accepted as 4 and 10 (JSON has no integer type) while a string, a boolean, `null`, a fraction or a value above 20 is rejected for that setting; a note that is not a string, is over 500 code points or has a control character (U+0000 to U+001F, U+007F) is rejected alone; a Given/When/Then minimum above the effective acceptance criteria minimum is rejected for that setting because no story can meet it (an acceptance criteria minimum of 20 alone is allowed).
- **Test fixtures.** Floors object `{ acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3 }` and platform modes read from `governance/check-modes.json` (all `warn` except `definition-of-ready`, `block`). Organisation fixture files are named in each acceptance criterion.

## Dependencies

- **Upstream:** gac-s4 (done: the validators already return a result for each check and the modes file exists)
- **Downstream:** gac-s10a2, gac-s10b1a (and gac-s18 reuses the function once a version 2 format exists)

## Acceptance Criteria

**AC1:** Given no rule file text (`undefined` or `null`), When `interpretTenantRules` is called, Then `settings` equal the platform values, `state` is `no-file`, `hash` is `none` and `notices` holds one notice of kind `no-file`.

**AC2:** Given a file with `schemaVersion` 1, `thresholds.acceptanceCriteriaMinimum` 5 and `modes.discovery` `block`, When the function is called, Then those two settings are applied and every other setting keeps the platform value.

**AC3:** Given a file that sets `thresholds.acceptanceCriteriaMinimum` to 2 and `modes.definition-of-ready` to `warn`, When the function is called, Then the platform value applies for each of those two settings, each is listed in `rejections` with its setting name, the value given, the floor or platform mode and a reason, and a third valid setting in the same file is applied.

**AC4:** Given a threshold that is a string, a boolean, `null`, `4.5` or `21`, a mode that is not `warn` or `block`, or a note that is not a string, over 500 code points or holds a control character, When the function is called, Then that setting alone is rejected with its reason and the platform value applies (one table-driven test, one row per input).

**AC5:** Given thresholds written `4.0` and `1e1` (with the criteria minimum raised to 10 for the second), When the function is called, Then they are accepted as 4 and 10.

**AC6:** Given a `thresholds` section that is an array or a `modes` section that is a string, When the function is called, Then that section is rejected as a whole with a reason and its settings keep the platform values.

**AC7:** Given unknown keys `foo`, `thresholds.foo` and `modes.deploy`, When the function is called, Then they are ignored and listed in `notRecognised` as `foo`, `thresholds.foo` and `modes.deploy`.

**AC8:** Given text that is malformed in one of these ways, When the function is called, Then `state` is `malformed`, `settings` is `null`, `notices` holds one `malformed` notice with the reason named for that row, and no reason text contains a key name or value from the file (one table-driven test, one row per case): not valid JSON (`not valid JSON`); empty text (`the file is empty`); not a JSON object (`the file is not a JSON object`); `schemaVersion` missing or not the number 1 (`schemaVersion is missing or not 1`); a prototype pollution key at any depth (`the file holds a forbidden key`); a duplicate key at any depth (`the file holds a duplicate key`); not valid UTF-8 (`the file is not valid UTF-8`).

**AC9:** Given a multi-byte file that is under 10240 characters but over 10240 bytes, When the function is called, Then it is malformed with reason `the file is over 10240 bytes`; and Given a file of exactly 10240 bytes, Then it is accepted.

**AC10:** Given an LF file of 10,200 bytes whose CRLF form is over 10240 bytes, When the function is called on each form, Then both are accepted.

**AC11:** Given the same content as UTF-8 with LF line endings, with CRLF, and with a leading byte order mark, When the function is called on each, Then the three results are identical including `hash`, and the hash equals a SHA-256 value computed independently in the test over the LF form.

**AC12:** Given a malformed file, When the function is called, Then `hash` is still returned and equals the SHA-256 of its normalised bytes.

**AC13:** Given the fixture `tests/fixtures/gac-s10a1-gwt-above-criteria.json` (criteria minimum 4, Given/When/Then minimum 5), When the function is called, Then the Given/When/Then setting alone is rejected with a reason that says it can never be met, the platform value 3 applies for it, and the criteria minimum 4 is applied.

**AC14:** Given the same inputs, When the function is called twice, Then the two results are deeply equal.

**AC15:** Given the module `src/enforcement/tenant-rules.js` loaded with `fs`, `http`, `https` and `net` replaced by throwing stand-ins and `Date` frozen, When AC1 and AC2 are run, Then they pass unchanged.

## Out of Scope

- Reading the floors and modes files, the validator `settings` parameter, templated messages, the frozen fixture and the check list (gac-s10a2).
- Fetching the file from a repository, caching, recording and screens (gac-s10b and gac-s10c stories).
- Organisation-added checks (gac-s18) and the file's own text in the view (gac-s19); switching the platform's own modes (gac-s6); a version 2 file format (gac-s18-spike).

## NFRs

- **Performance:** Under 50 milliseconds for a file of 10240 bytes.
- **Security:** Size limit, forbidden keys and duplicate keys are tested; nothing from the file is executed or logged raw.
- **Accessibility:** Not applicable: no screen.
- **Audit:** The hash of the text read is always returned (`none` only when there is no text).

## Complexity Rating

**Rating:** 3
**Reason:** Well understood and pure, but it needs a small tokenizer for duplicate and forbidden keys at any depth and carries the whole combination rule, so the tests are many.
**Scope stability:** Stable

## Review findings answered

Run 1 (`review/gac-s10a-review-1.md`): 1-M2 (combination rule): the formula, the clarifications and AC2 to AC9. 1-M3 (hash input): the hash bullet and AC11, AC12. 1-L2 (pollution key depth): the clarifications and AC8. 1-L3 (several assertions): split into one outcome per AC. 1-L1, 1-L4 to 1-L6: Metric 2 added, abbreviations expanded, sign-off named, the gac-s6 relation stated.
Run 2 (`review/gac-s10a-review-2.md`): 2-M2 (size on raw bytes): "Size is measured once, after normalisation", AC9, AC10. 2-L1 (reason texts invented): AC8. 2-L2 (duplicate key tokenizer): its own bullet and the complexity of 3. 2-L7 (invalid UTF-8): AC8. 2-M1 and 2-M3 and the loader findings moved to gac-s10a2.
Run 3 (`review/gac-s10a-review-3.md`): 3-M1 (AC13 impossible): the validator ACs are in gac-s10a2 and use story shapes that can exist; this story's own scenario for the minimum conflict is AC13 with criteria 4 and Given/When/Then 5. 3-M4 (size): split into gac-s10a1 (14 ACs) and gac-s10a2. 3-L2 (tables): AC4 and AC8 say one row is one outcome. 3-M2, 3-M3, 3-L1, 3-L3, 3-L4: gac-s10a2.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
