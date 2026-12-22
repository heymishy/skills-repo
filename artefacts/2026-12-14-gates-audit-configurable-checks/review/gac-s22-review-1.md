# Review Report: The pipeline state integrity script rejects a bad gateChecks record - Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s22.md`
**Date:** 2026-12-22
**Categories run:** A (Traceability), B (Scope), C (Acceptance criterion quality), D (Completeness), E (Architecture and constraint fit), F (Test hygiene), G (Security and untrusted input), H (Not applicable: no screen, no layout-dependent criterion)
**Reviewer note:** the reviewer is the same AI session that wrote the story, so this is not an independent review. The check was made against the real files in this worktree (master at f75aeb556): `scripts/check-pipeline-state-integrity.js`, `.github/pipeline-state.schema.json` (both `gateChecks` definitions), `src/enforcement/cli-advance.js` (`recordGateChecks`), `src/enforcement/gate-map.js`, `scripts/run-all-tests.js`, the continuous integration workflows and the tests that run the script; the real state file was measured with a short Node program.
**Outcome:** PASS (no HIGH findings; four MEDIUM findings, all applied to the story)

Terms used below: AC means acceptance criterion; GWT means Given/When/Then; ADR means architecture decision record.

## What was verified and holds

- The gap is real: the script has rules C1 to C29, none reads `gateChecks`, and the last rule is C29, so C30 is the next free id.
- Both schema definitions (flat and epic-nested) are identical, so one rule function serves both shapes through `checkStory`, which `collectStories` already calls for both.
- Existing data satisfies the proposed rule: 4 of 1,029 story entries hold `gateChecks` (two gate names, at most 4 checks, names at most 20 characters, actor `Hamish`, 12 hexadecimal rule version, times from `toISOString()`).
- No test counts or enumerates the script's rule ids; the only listing is the script's own header comment. `tests/check-bfl-s2-real-ci-failures.js` reads only `FAIL [Cn]` lines, and `tests/check-gasb-s1-gate-advance-stage.js` reads the text of `VALID_FEATURE_STAGES`, which the story leaves alone.
- The script runs under `npm test` through the grandfather list of `scripts/run-all-tests.js` and so in the pull request workflows; a failure there fails the check like every other rule.

## HIGH findings - must resolve before /test-plan

None.

## MEDIUM findings - resolve or acknowledge in /decisions

- **[1-M1]** B, E - The task's bounds (8 gate entries, a bounded checks list, a bounded actor) are not all in the schema: the schema states only `maxLength` 100 for `actor`. A rule that is stricter than the schema is a decision, and a later reader (gac-s17b) will rely on it. Fix: the story names every bound as its own decision, makes them named constants, and puts them to the owner as Q2, with the schema change as Q4. Applied.
- **[1-M2]** C - "a time that parses" is weaker than it sounds: `Date.parse('2026-02-30T00:00:00Z')` succeeds in Node (it rolls over to 1 March), as does hour 24. Fix: the rule checks the date and time parts itself, and AC3 lists 30 February, hour 24, a date without a time and a space instead of `T` as rows. Applied.
- **[1-M3]** G - A test that builds the state from an object literal cannot create an own key `__proto__` (the literal sets the prototype), so the "prototype key names refused" row would pass for the wrong reason. Fix: the tests write the state as JSON text, where `JSON.parse` creates the own property, and the rule uses `Object.keys` and `hasOwnProperty.call`. Stated in the story and the plan. Applied.
- **[1-M4]** F - The script reads `.github/pipeline-state.json` from its own folder and cannot be pointed at another file, so "the tests never edit the real state file" needs a stated technique. Fix: the tests copy the script into a temporary folder with a temporary state file (the pattern of three merged tests), and AC9 hashes the real files before and after. Applied.

## LOW findings - note for retrospective

- **[1-L1]** D - The script's inline self-tests and the "fully valid fixture" list of codes that must not fire need C30 added, or the header and self-tests drift from the rule. Added to the story (AC8) and the contract.
- **[1-L2]** E - `VALID_FEATURE_STAGES` is read by text in another test: the contract names it as untouched.
- **[1-L3]** F - One child process per refused row (about 56) would take most of the 30 seconds on Windows. The plan batches rows into one state file per group and runs the script a handful of times; each row remains its own named test.
- **[1-L4]** G - The repository is public: messages and comments use neutral words (record checks, refused keys).
- **[1-L5]** C - Several criteria use many rows; the count is 9 criteria and about 78 tests, which is large but each row is one line in a table.

## Category F - test hygiene (what the script requires)

No comparison with `origin/master`, no wall-clock assertion except a 60 second child process timeout used as a hang guard, the file runs alone in well under 30 seconds, bad records built in a temporary folder, CRLF tolerant when reading source text, real state and schema read live and never edited or frozen.

## Summary

0 HIGH, 4 MEDIUM (applied), 5 LOW. **Outcome:** PASS.

## SCORE

Traceability 5/5, Scope 5/5, AC quality 4/5 (many rows, each testable), Completeness 5/5, Architecture fit 5/5.

## VERDICT

PASS. Proceed to the test plan.
