## Story: The pipeline state integrity script rejects a bad gateChecks record

**Story ID:** gac-s22
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e2-see-what-was-applied.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]

This is a new story. It answers finding M1 (MEDIUM, open) of the independent review of gac-s17a (`review/gac-s17a-implementation-review.md`, repeated in `dod/gac-s17a-dod.md`): the integrity script has no rule for the `gateChecks` record that every passing `gate-advance` now writes, so a bad hand-written record exits 0. The owner decided on 2026-12-22 (the last entries of `decisions.md`) to write this small story and to build it before gac-s17b, which reads `gateChecks` from a connected repository's state file (untrusted content). The recorded actor stays the first name `Hamish` for now; a configurable actor is a separate optional story and is not part of this one.

## User Story

As a **sceptical lead engineer**,
I want **the pipeline state integrity script to reject a `gateChecks` record that does not match its schema**,
So that **a wrong or hand-edited record is caught in the continuous integration run before a status page (gac-s5b) or a connected repository reader (gac-s17b) trusts it**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs)
**How:** gac-s17a made the command line record which checks ran, and the status pages will show that record as evidence. A record the repository's own check lets through unchecked (a result `passed`, an extra key, a text that is not a time, a list of any length) would be shown as if it were evidence. This story makes the repository refuse such a record at the one place every change already passes.

## What was found, and what is decided here (re-read against master f75aeb556 on 2026-12-22)

- **The gap, confirmed by reading the code.** `scripts/check-pipeline-state-integrity.js` (1,303 lines) has rules C1 to C29 and no rule that looks at `gateChecks`. The repository's own schema validator (the walker in `tests/check-gac-s17a-record-checks.js`) is the only thing that enforces the subschema, and the schema itself states no bound on the number of gate entries or checks.
- **Where the record lives.** `.github/pipeline-state.schema.json` defines `gateChecks` twice (flat stories at `features[].stories[]` and epic-nested stories at `features[].epics[].stories[]`, identical definitions). Each entry is keyed by the gate name as given to the command and holds `ranAt` (a date-time), `ruleVersion` (text), `actor` (text, at most 100 characters), optional `ruleFile` (`source` fixed to `working-copy`, `hash` text) and `checks` (a list of `name` and `result`, the result one of `pass`, `fail`, `not-run`), with no other properties at any level. The writer `recordGateChecks` (`src/enforcement/cli-advance.js`) refuses the names `__proto__`, `constructor` and `prototype` and replaces a non-object `gateChecks` with `{}`.
- **Existing data.** On master today 4 story entries hold `gateChecks` (1,029 story entries in all): gate names `branch-complete` and `definition-of-done`, at most 4 checks, names at most 20 characters, actor `Hamish`, rule version `ba3cd16d0557`, times written by `toISOString()`. All of them satisfy the rule below; every entry without the field must keep passing (AC1).
- **The integrity script cannot take another state file.** It reads `.github/pipeline-state.json` relative to its own folder, so the tests copy the script into a temporary folder with a temporary state file and run that copy (the pattern of `tests/check-gac-s17a-record-checks.js` T5 and `tests/check-bfl-s2-real-ci-failures.js`). Nothing in this story edits the real state file.
- **Two traps found by running Node:** a state built from an object literal cannot hold an own property named `__proto__` (the literal sets the prototype instead), so the tests write the state as JSON text, where `JSON.parse` does create the own property and the rule must find it with `Object.keys`; and `Date.parse('2026-02-30T00:00:00Z')` succeeds (it rolls over to 1 March), so "a time that parses" is not enough: the rule checks the date and time parts itself.

## Architecture Constraints

- **Rule id and severity.** One new rule, `C30` (the next id after `C29`; the header comment of the script lists the ids). Its level is `fail`: a hard failure, as `C2`, `C3`, `C4`, `C6`, `C7`, `C8` and `C15` to `C29` are (data that is always wrong). It is not a warning. The header text "C15-C29 are FAIL" becomes "C15-C30 are FAIL" and the header gains the `C30` description. `C30` is reported through the same `findings` mechanism and printed by the unchanged tail of the script, as `FAIL [C30]: ...` on stderr with exit 1.
- **Where it runs.** A new function `checkGateChecks(featureSlug, story)` is called from `checkStory` for every story entry, flat or epic-nested (`collectStories` already walks both; `checkStory` is called for each). It does nothing when the story has no own `gateChecks` property. A story whose `gateChecks` is present is judged strictly to the subschema, as below.
- **What is checked (the whole list).**
  1. `gateChecks` is a plain object: not `null`, not a list, not text, not a number. (The writer replaces a non-object with `{}`; a hand edit can leave one.)
  2. At most 8 gate entries (own keys, found with `Object.keys`). The seven gated stage values of `src/enforcement/gate-map.js` plus one spare is the bound; more than eight is refused. An empty object is valid.
  3. Each gate name (own key) is 1 to 64 characters and none of `__proto__`, `constructor`, `prototype`.
  4. Each entry is a plain object whose keys are only `ranAt`, `ruleVersion`, `actor`, `ruleFile`, `checks`, with `ranAt`, `ruleVersion`, `actor` and `checks` all present.
  5. `ranAt` is text of the form `YYYY-MM-DDTHH:MM:SS`, optional fraction of a second, then `Z` or a signed `+HH:MM` offset, and its date and time parts are real (month 1 to 12, day within that month, hour 0 to 23, minute and second 0 to 59). `2026-02-30T00:00:00Z`, `2026-12-22T24:00:00Z`, `2026-12-22` and `2026-12-22 04:24:29` are refused.
  6. `ruleVersion` is text of 1 to 64 characters (the schema says only "text"; the writer produces 12 hexadecimal characters; a length bound and not a pattern is used so a later change of the digest does not break existing records: owner question Q2).
  7. `actor` is text of at most 100 characters (the schema's own bound). An empty string is allowed, as in the schema.
  8. `ruleFile`, when present, is a plain object with exactly the keys `source` (the text `working-copy`) and `hash` (text of 1 to 128 characters).
  9. `checks` is a list of at most 50 items; each item is a plain object with exactly the keys `name` (text of 1 to 100 characters) and `result` (exactly one of `pass`, `fail`, `not-run`). An empty list is valid (the schema allows it).
- **The bounds are this story's decision, not the schema's.** The schema states `maxLength` 100 for `actor` and nothing else. The bounds 8, 64, 64, 128, 50 and 100 above are chosen well above real use (at most 2 gate entries, 4 checks, names of 20 characters today; the plan of gac-s17a expected about 8 gates and 6 to 10 checks) and are stated here so a reader of untrusted state (gac-s17b) can rely on them. They are named constants in the script. Adding the same bounds to the schema is a separate, later change (owner question Q4); this story does not touch the schema.
- **Reporting.** At most one finding per failing gate entry (the first failing reason for that entry) plus at most one finding for the record as a whole (reasons 1 and 2), so a story produces at most 9 `C30` lines. Every message has the fixed shape `<feature> / <story id>: gateChecks <reason sentence>.` with the reason sentences from a fixed list in the script. The only text taken from the data is the feature slug and the story id (as every other rule prints them) and, for a failing gate entry, the gate name cut to 40 characters with every character outside printable ASCII replaced by `?`. No value of `result`, `ranAt`, `ruleVersion`, `actor`, `name` or `hash` is ever printed, and nothing from the file is evaluated, required or used as a path.
- **Prototype pollution.** Keys are read with `Object.keys` and `Object.prototype.hasOwnProperty.call`; nothing is assigned to a key taken from the data; the three reserved names are refused as gate names and, anywhere else, any key that is not in the allowed list is an extra key and is refused.
- **Backward compatibility.** The rule changes no existing rule, message or code, the constant `VALID_FEATURE_STAGES` (which `tests/check-gasb-s1-gate-advance-stage.js` reads by text) or the printed count line. The script's inline self-tests gain C30 cases and the "fully valid fixture" self-test lists `C30` among the codes that must not fire.
- **Which scripts and tests list the rules (established by search on 2026-12-22).** No test counts or enumerates the script's rule ids. The script is run by `scripts/run-all-tests.js` (its `GRANDFATHER_LIST`, line 52, so it runs under `npm test`), which the continuous integration workflows `pr-checks.yml`, `assurance-gate.yml` and `copilot-setup-steps.yml` run, so a `C30` failure fails the pull request checks like any other rule. Tests that run the script or read its text and must be re-run alone unchanged: `tests/check-gac-s17a-record-checks.js`, `tests/check-bfl-s2-real-ci-failures.js` (it reads only `FAIL [Cn]` lines), `tests/check-shr1-schema-harness.js`, `tests/check-b3-boolean-coercion.js`, `tests/check-wfe-s1-complete-feature-entries.js`, `tests/check-gasb-s1-gate-advance-stage.js`, `tests/check-pcr-s1-test-runner.js` and `tests/check-tst-s1-baseline-triage.js`. The header comment of the script is the only place the rule ids are listed.
- **Contract limits.** Files to touch: `scripts/check-pipeline-state-integrity.js`, the new `tests/check-gac-s22-state-integrity-gatechecks.js`, and the new plan `artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s22-plan.md` (plus the inner loop artefacts every story produces). Files not to touch: `.github/pipeline-state.schema.json`, `src/enforcement/cli-gate-advance.js`, `src/enforcement/cli-advance.js`, `.github/pipeline-state.json` (the real state is read, never written, by the tests; the state bookkeeping for this story is applied by the orchestrator on master after the merge) and every other existing test.
- **Lessons from this feature, applied to the tests.** No test compares any file with `origin/master` or runs `git diff` against it. Any wall-clock assertion is a hang guard of 60 seconds or more (the child process runs carry a 60 second timeout and assert no duration). The test file runs alone in well under 30 seconds (the plan batches the refusal rows into a few child process runs instead of one run per row). The tests build their bad records in a temporary operating system folder, run a copy of the script there, and never edit the real state file. Text read from files is normalised from CRLF to LF before it is matched. The repository is public, so messages and comments describe the work in neutral words (record checks, refused keys) and not as a weakness.
- Product constraint 5 (results append-only) is not involved: the story reads state and writes nothing.

## Dependencies

- **Upstream:** gac-s17a (merged: the record and its schema).
- **Downstream:** gac-s17b (reads `gateChecks` from a connected repository's state file; it is built after this story) and gac-s5b (shows the record). Neither is changed here.

## Acceptance Criteria

**AC1:** Given a state file in which no story has `gateChecks`, or whose `gateChecks` records are well formed (flat and epic-nested stories; an empty `{}`; a gate entry with an empty `checks` list; all three result words; with and without `ruleFile`; every value at its bound: 8 gate entries, a 64 character gate name, a 64 character `ruleVersion`, an actor of 100 characters, 50 checks, a check name of 100 characters, a 128 character hash; a time with and without a fraction and with `Z` or an offset), When the script runs, Then it exits 0 and prints no `C30` line; and When the script runs on the repository's own state file, Then it exits 0.

**AC2:** Given a `gateChecks` record or gate entry of a wrong shape, When the script runs, Then it exits 1 and names `C30` for that story, for each of these rows (each its own test): `gateChecks` is `null`, text, a list or a number; there are 9 gate entries; a gate name is `__proto__` (written as an own key through JSON text), `constructor`, `prototype`, empty, or 65 characters; an entry is `null`, text or a list; an entry lacks `ranAt`, `ruleVersion`, `actor` or `checks`; an entry has one extra key.

**AC3:** Given a gate entry whose single fields are wrong, When the script runs, Then it exits 1 and names `C30`, for each of these rows (each its own test): `result` is `passed`, `Pass`, empty, a number or `null`; `ranAt` is `yesterday`, `2026-12-22`, a number, `null`, `2026-12-22 04:24:29`, `2026-13-01T00:00:00Z`, `2026-02-30T00:00:00Z` or `2026-12-22T24:00:00Z`; `ruleVersion` is a number, empty, 65 characters or `null`; `actor` is a number, `null` or 101 characters; `ruleFile` is text, lacks `hash`, has an extra key, has `source` other than `working-copy`, has a numeric `hash` or a 129 character `hash`.

**AC4:** Given a gate entry whose `checks` is wrong, When the script runs, Then it exits 1 and names `C30`, for each of these rows (each its own test): `checks` is text, an object or `null`; the list holds 51 items; an item is `null` or text; an item has an extra key; an item lacks `name` or lacks `result`; a `name` is a number, empty or 101 characters.

**AC5:** Given any refused row of AC2, AC3 or AC4, When the same bad record is placed on a flat story (`features[].stories[]`) and on an epic-nested story (`features[].epics[].stories[]`) in one state file, Then the script names `C30` for both stories (each by its own id), and a well formed sibling story in the same feature is not named.

**AC6:** Given any refusal, When the script prints it, Then the line is `FAIL [C30]: <feature> / <story id>: gateChecks <a sentence from the script's fixed list>.`; no marker text planted in `result`, `ranAt`, `ruleVersion`, `actor`, a check `name` or `hash` appears anywhere in the output; a gate name longer than 40 characters, or holding characters outside printable ASCII, is shown cut to 40 characters with each such character replaced by `?`; and a story produces at most 9 `C30` lines however many gate entries are bad.

**AC7:** Given a state file whose only defect is a bad `gateChecks`, When the script runs, Then the result is a failure (exit 1, the line on the error stream, the failure count line) and not a warning; given a story with a bad `gateChecks` and another rule violation (for example C13, an invalid `prStatus`), Then both are reported; and given the same state with the `gateChecks` removed, Then the other violation alone is reported.

**AC8:** Given the schema's `gateChecks` subschema (read live from `.github/pipeline-state.schema.json`, both story shapes), When a record is built from the schema's own key list, required list, result enum, `source` enum and `actor` `maxLength`, Then the script accepts every enum value and the maximal `actor` and refuses a key the schema does not list, a value outside the enum and an `actor` one character over; and the header comment of the script lists `C30` and says it is a failure, and the script's own inline self-tests include `C30` cases and pass.

**AC9:** Given the test file runs, When it finishes, Then the real `.github/pipeline-state.json`, the schema and every other file it read are byte for byte as they were (the test hashes them before and after), nothing under `tests/` or the repository is written, the 8 other test files named above pass when run alone, and no check in the file compares anything with `origin/master`.

## Out of Scope

- Any change to `.github/pipeline-state.schema.json` (adding the same bounds to the schema is owner question Q4 and a separate change), `src/enforcement/cli-gate-advance.js`, `src/enforcement/cli-advance.js` or `.github/pipeline-state.json`.
- A configurable actor (a separate optional story); the actor is the first name `Hamish` for now, which this rule accepts like any text of up to 100 characters. Whether the actor holds control characters is not checked (owner question Q5).
- A requirement that `ruleVersion` is 12 hexadecimal characters, or that a gate name is one of the seven gated stage values (owner questions Q2 and Q3).
- A warning mode or any new command line flag for the script.
- Reading the record in gac-s17b or gac-s5b (they are built later and rely on these bounds).

## NFRs

- **Performance:** The rule is a bounded walk (at most 8 entries and 50 checks per story); no measurable cost on 1,029 stories.
- **Security:** Strict to the subschema; keys read as own keys only; reserved key names refused; messages fixed text with at most a 40 character cut of one gate name; nothing from the data is evaluated or used as a path (AC2, AC6).
- **Accessibility:** Not applicable: no screen.
- **Audit:** A failure names the feature and story, so the person fixing it can find the record; the value is never echoed.

## Complexity Rating

**Rating:** 1
**Reason:** One pure checking function of about 80 lines in an existing script, in an established pattern (C24 to C29), and a test file. Most of the work is the table of refused rows.
**Scope stability:** Stable
**Sizing:** 9 acceptance criteria and about 78 numbered tests, one build. Not split.

## Review findings answered

Run 1 (`review/gac-s22-review-1.md`): 1-M1 (bounds the schema does not state): named as this story's own decision and put to the owner as Q2 and Q4. 1-M2 (a time that "parses" accepts 30 February): the rule checks the date and time parts and AC3 lists the rows. 1-M3 (an object literal cannot hold an own `__proto__` key): the tests write the state as JSON text (stated under "What was found"). 1-M4 (the script cannot be pointed at another file): the tests run a copy in a temporary folder. 1-L1 to 1-L4: the self-tests and header, the constant read by text, the batching of rows, and the neutral wording. Run 2 (`review/gac-s22-review-2.md`): PASS, nothing open.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
