## Story: Read version 2 of an organisation's rule file: added checks and declared continuous integration checks

**Defined 2026-12-22 from the owner-accepted format of `spikes/gac-s18-spike.md` (decision of 2026-12-21 in `decisions.md`). First of five stories that replace gac-s18 (gac-s18a reader, gac-s18b judge, gac-s18c web run and recording, gac-s18d view, gac-s18e command line and continuous integration lines).**

**Story ID:** gac-s18a
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]
**hasDesignSystemTrack:** false

## User Story

As a **sceptical lead engineer**,
I want to **write a version 2 rule file that lists checks my organisation adds and the continuous integration (CI) jobs it declares, and have the shared reader accept the good entries and reject each bad one with a reason**,
So that **one typo in an optional extra never stops my organisation's delivery, and a version 1 file keeps working exactly as before**.

## Benefit Linkage

**Metric moved:** Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It is the reading half of "tighten or add": nothing in the file can lower a platform value, and nothing from the file is ever run. The later stories (gac-s18b, gac-s18c, gac-s13) act on what this one returns.

## Architecture Constraints

- ADR-013 (architecture decision record 13): rules are interpreted only in the shared governance package, `src/enforcement/tenant-rules.js`. This story changes that one function and nothing else interprets the file.
- The format is exactly the accepted spike (`spikes/gac-s18-spike.md` sections 4.3, 4.5, 4.8); where this story and the spike differ, the spike governs. The accepted answers include: `schemaVersion` must be 2 before `addedChecks` or `ciChecks` act; at most 10 added checks and 20 declared CI checks; the file limit of 10240 bytes is unchanged; an invalid entry is dropped alone with a reason; an unknown key inside an entry rejects that entry.
- Pure function: no file, network, clock or environment access; nothing from the file is evaluated, turned into a pattern, used as a path or logged. Entries are copied into fresh plain objects field by field, never spread from the parsed file.
- Reasons are fixed text and never echo a value; the value given is carried in `given`, cut to 100 characters, as version 1 does.
- Fail closed: a `schemaVersion` other than 1 or 2 is malformed and every caller refuses, unchanged in kind.
- Mandatory security constraint MC-SEC-01 (no unsanitised text reaches a page) is met by later stories; this story only guarantees what is returned is plain data.
- Product constraint 2 (floors cannot be weakened): no key added here names, relaxes or replaces a platform value.

## Dependencies

- **Upstream:** gac-s10a1 (the reader), merged. The accepted spike.
- **Downstream:** gac-s18b, gac-s18c, gac-s13, gac-s11 (acceptance criterion 6), gac-s14 (reads declared entries).
- **Build order:** this story first; gac-s18b may be built in parallel (it needs only the shape of an accepted entry, stated in AC4).

## Acceptance Criteria

**AC1:** Given any version 1 file, the absent-file case or a malformed file, When it is read, Then every value that exists today (settings, rejections, `notRecognised`, notices, state, hash, note) is identical to what the reader returned before this story, and the result also holds `addedChecks` and `ciChecks`, both empty arrays, in every state; the frozen version 1 cases of `tests/check-gac-s10a1-tenant-rules-function.js` pass with only the amendments named in the test plan.

**AC2:** Given a file whose `schemaVersion` is the number 2, When it is read, Then it is read as a version 2 file and the result's `schemaVersion` is 2; Given a `schemaVersion` of 0, 3, `"2"`, `true`, `null`, a non-whole number such as 2.5, or none (the written form 2.0 is the whole number 2 and is accepted, as 4.0 is for a threshold), Then the file is malformed with the reason `schemaVersion is missing or not 1 or 2` and no settings.

**AC3:** Given a file with `schemaVersion` 1 that holds `addedChecks` or `ciChecks`, When it is read, Then each is listed in `notRecognised`, nothing acts on it and `addedChecks` and `ciChecks` are empty.

**AC4:** Given a version 2 file with valid `addedChecks` entries, When it is read, Then each is returned as a fresh plain object with exactly the fields `name`, `stage`, `type`, `text`, `mode` and `message`, in the order of the file, where `mode` is `warn` when the entry gave none and `message` is `null` when it gave none; a valid entry has a `name` matching `^[a-z][a-z0-9-]{1,39}$` and unique among added checks, a `stage` of one of the five stages, a `type` of `heading-present`, `text-present`, `text-absent` or `field-filled`, a `text` of 1 to 120 characters with no control character, a `mode` of `warn` or `block`, and a `message` of at most 200 characters with no control character.

**AC5:** Given an `addedChecks` entry that is not an object, holds a key outside those six, has a field of the wrong type, a name that breaks the pattern or repeats an earlier entry's, a stage or type not in the lists, a text or message outside its limits, or a `mode` not `warn` or `block`, When it is read, Then that entry alone is rejected with the setting named by position and field (for example `addedChecks[2].type`), the value given cut to 100 characters, and a fixed reason; every other entry and every other setting applies; a name containing a colon is rejected by the name pattern.

**AC6:** Given a version 2 file with `ciChecks`, When it is read, Then each valid entry is returned as a fresh plain object with exactly `name`, `workflowFile`, `job`, `guards` (a stage or `null`) and `description` (text or `null`), where `name` follows the same pattern and is unique among declared checks, `workflowFile` begins `.github/workflows/`, ends `.yml` or `.yaml`, is at most 100 characters and holds no `..` and no backslash, `job` is 1 to 100 characters with no control character, `guards` when given is one of the five stages, and `description` is at most 200 characters with no control character; an invalid entry (including an unknown key, a wrong type, or a repeat of an earlier entry's `workflowFile` and `job` pair, compared exactly) is rejected alone as in AC5.

**AC7:** Given more than 10 `addedChecks` entries or more than 20 `ciChecks` entries, When the file is read, Then the first 10 or 20 are read as in AC5 and AC6 and each entry past the limit is rejected alone with the reason `more than 10 entries` or `more than 20 entries`.

**AC8:** Given a version 2 file where `addedChecks` or `ciChecks` is not an array, When it is read, Then that key is rejected as a whole (`addedChecks must be an array`) and every other part of the file applies.

**AC9:** Given a version 2 file with rejected entries and with rejected version 1 settings, When it is read, Then the rejections are in one list in this order: thresholds, modes, note, `addedChecks` entries in file order, `ciChecks` entries in file order; and a file whose entries are all rejected still applies the platform values and every valid setting (it is never weaker than the platform).

**AC10:** Given hostile values in every text field (markup, regular expression symbols, a very long string, a deeply nested array, the keys `__proto__` and `constructor` inside an entry, and an entry that looks like code), When the file is read, Then nothing is run, no pattern is built from any value, the global and `Object.prototype` are unchanged, the function never throws, and the values come back only as plain text in the fields above.

**AC11:** Given a file of the largest size (10240 bytes) full of entries, When it is read 100 times, Then the mean time is under 20 milliseconds.

## Out of Scope

- Judging any check against an artefact (gac-s18b); running or recording it (gac-s18c); showing it (gac-s18d, gac-s13).
- Editing a rule file, proposing a pull request (gac-s11), comparing declared jobs with GitHub (gac-s14).
- Patterns, scripts, paths to read or any other check type (a later format version).
- Changing the format document `reference/tenant-rules-format.md` beyond a version 2 section that states what this story reads (in this story's pull request).

## NFRs

- **Performance:** AC11.
- **Security:** pure, no code from the file run, no pattern built from the file, prototype safe, reasons fixed; no value is logged.
- **Accessibility:** None identified (no screen).
- **Audit:** every rejection is returned so a later story can store it with the result.

## Complexity Rating

**Rating:** 2
**Reason:** One pure function grows two list readers using helpers already beside `resolveThreshold`; the accepted spike fixes the format.
**Scope stability:** Stable

## Definition of Ready Pre-check

- [x] ACs are testable without ambiguity
- [x] Out of scope is declared (not "N/A")
- [x] Benefit linkage is written (not a technical dependency description)
- [x] Complexity rated
- [x] No dependency on an incomplete upstream story
- [x] NFRs identified (or explicitly "None")
- [x] Human oversight level confirmed from parent epic
