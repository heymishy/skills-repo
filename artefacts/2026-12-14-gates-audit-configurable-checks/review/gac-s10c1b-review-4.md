# Review Report: Apply an organisation's raised thresholds on the command line, advisory for its own rules — Run 4

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c1b.md`
**Date:** 2026-12-18
**Categories run:** A, B, C, D, E / F, G, H — N/A
**Outcome:** PASS (no HIGH; two MEDIUM)

## Review diff against runs 1 to 3

| Earlier finding | Status in run 4 |
|---|---|
| 1-H2 web and command line disagree | Resolved by stating the versions and printing the hash (AC6, AC7, AC11, AC13). |
| 2-M1 fifth call site `bin/skills` | Resolved. Verified `bin/skills` line 36 and `cli-gate-advance.js` line 217; `governance-package.js` 293 is CI (gac-s10c3). |
| 2-M5 under-specified, `checkGateSequencing` | Resolved (gates paragraph, AC4, test setup). |
| 2-M6 `context` flag | Resolved (AC5). |
| 3-M6 hash of committed bytes | Resolved (fixed fixture, AC8). |
| 3-M5 definition-complete not enforced outside the web | Stated and in decisions.md. |

Claimed but not resolved: none outright.

## HIGH findings

None.

## MEDIUM findings

- **[4-M1]** C — "Working copy" is not defined. `bin/skills` sets `repoRoot = path.resolve(__dirname, '..')`, the checkout that holds the command, not the directory it is run from. The owner's decision says "the working copy of the repository it is run in". For an install or a clone that differs from the current directory the file read is the install's. Say: the command's own `repoRoot`, and that this is also where the platform floors come from (so it carries the same note as gac-s10a2 4-M2).
- **[4-M2]** C — Output on failure. `gateAdvance` returns the validator's result unchanged on failure (`stdout: ''`, a `stderr` message). The "Organisation rules judged" and "Advisory" lines are said to appear for every threshold gate, but AC11 says "with a valid file" and AC6 and AC7 do not say which stream or whether they appear on failure. Say: both lines go to stdout (or stderr) on pass and on fail, and what the no-file case prints for the advisory line.

## LOW findings

- **[4-L1]** C — AC13 compares "check name": the command line prints no check name. Compare `validate().checks` in a function-level test.
- **[4-L2]** C — AC9 "permission denied" cannot be produced on Windows by `chmod`; stub `fs.readFileSync`.
- **[4-L3]** C — AC12 replays about 570 entries "through sites 3 and 4"; do it at function level, with a handful through the real `bin/skills` process.
- **[4-L4]** D — A fixture DoR for AC2 and AC3 needs a DoR file with a story reference header plus pipeline-state entries for the sequencing check; list the fixture files.
- **[4-L5]** B — A fail-closed refusal on a malformed working copy file while the command is "advisory" is deliberate (owner rule); say so in AC10 for the next reader.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 3 | PASS at the threshold |
| Completeness | 4 | PASS |

## Feasibility, sizing, isolation

Feasible: two call sites and a loader; no network. 14 ACs, rating 2; one pass. Dependency on gac-s10c1a is for AC13 only and is declared; it builds before this story is final in the stated order. No tenant data crosses.

## Readiness for /test-plan

Ready after named edits: 4-M1, 4-M2.

## Summary

0 HIGH, 2 MEDIUM, 5 LOW. **Outcome:** PASS.
