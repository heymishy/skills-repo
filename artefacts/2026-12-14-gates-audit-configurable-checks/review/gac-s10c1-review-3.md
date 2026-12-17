# Review Report: Apply an organisation's raised thresholds to the definition checks on the web and the command line — Run 3

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c1.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F — applies (edits `journey.js`; the test files do not exist yet, so the check runs at /test-plan) / G — N/A / H — N/A
**Outcome:** FAIL (one HIGH)

## Review diff against runs 1 and 2 (gac-s10c-review-1 and gac-s10c-review-2)

| Earlier finding | Status in run 3 |
|---|---|
| 1-H1 four call sites | Resolved and verified: sites 1 to 4 exist at the lines named; the fifth (`checkHGates`) is in gac-s10c3. |
| 1-H2 surfaces disagree | Resolved in text (version per site, advisory command line). The CI half is not enforceable, see gac-s10c3 3-H1. |
| 2-M1 `bin/skills` site | Resolved (site 4, AC7). |
| 2-M5 command line gates | Resolved (seven gates paragraph, AC11, AC13 to AC17); 3-M3 notes the gate alias. |
| 2-M6 `context` truthiness | Resolved (AC12 and gac-s10a AC13b). |
| 2-M9 consolidated definition artefact | Resolved by statement and AC9, AC10. |
| 2-M10 size | Split, but this story alone still has 22 ACs, see 3-M1. |
| 2-M2 check-list touchpoint | Resolved (AC22). Verified: `cli-gate-advance.js` line 217 is cited. |

## HIGH findings — must resolve before /test-plan

- **[3-H1]** C — The thresholds scenario in AC2, AC3, AC6, AC7 (and AC4, AC8, AC20 that depend on it) cannot occur under gac-s10a's own rule. AC2 says "a file raising the Given/When/Then minimum to 4 and a story that passes at 3". gac-s10a rejects a Given/When/Then minimum larger than the effective acceptance criteria minimum (its AC9), and an unset acceptance criteria minimum is the floor 3, so a file that raises only the Given/When/Then minimum to 4 is rejected for that setting and nothing changes: the story still passes. If the fixture raises both to 4, a story with 3 criteria fails on the criteria count first (`H2 FAIL: minimum 4 ACs required, found 3`) and never reaches the Given/When/Then message, because H2 returns at its first failure. The detail string `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)` can only come from a story with at least 4 criteria of which 3 are in Given/When/Then form. Scenario: the test plan is written from AC2 and AC6, the fixture `gac-s10c-tenant-rules-raised.json` is created as the story describes, and the expected detail never appears; or the file is the wrong shape and the "raise" is silently rejected, so the whole story's headline behaviour is untested.
  Fix: state the fixture (both minimums 4) and the fixture story (4 criteria, 3 in Given/When/Then form) in AC2, AC6, AC7 and AC8, and keep a separate AC for the criteria-count message with a 3-criteria story. Carry the same correction to gac-s10c3 AC1, gac-s10c4 AC13 and gac-s10a AC13.

## MEDIUM findings — resolve or acknowledge in /decisions

- **[3-M1]** Sizing — 22 acceptance criteria across two surfaces with two file versions, four call sites and a fixture replay is not one pass for one builder and one reviewer. The web half (sites 1 and 2: AC1 to AC4, AC9, AC10, AC18, AC19, AC20) and the command line half (sites 3 and 4: AC5 to AC7, AC11 to AC17, AC21) share only the settings parameter from gac-s10a and the fixture. Required: split into `gac-s10c1a` (web thresholds: AC1 to AC4, AC9 merged with AC10, AC18, AC19, AC20, check-list AC, about 10 ACs) and `gac-s10c1b` (command line: AC5 to AC7, AC11 to AC17, AC21, the cross-surface equality AC8 and the check-list AC, about 13 ACs). `c1b` depends on `c1a` only for AC8 (equality needs both surfaces), so AC8 goes last. Merge candidates: AC9 and AC10 (one outcome, the consolidated file counts total criteria, two examples); AC5 and AC6 (one outcome per gate, as one table); AC20 and AC21 (one fixture replay on two surfaces, split by surface into the two halves).
- **[3-M2]** C — "The resolved rules once per confirmation" depends on an interface no story defines. Sites 1 and 2 must "receive the same settings object" but gac-s10b1 (3-M6 there) never names the object the handler holds after the read. Name it here or there; AC4's spy needs a name to spy on.
- **[3-M3]** C — Gate-name drift: this story reads the file for `dor-signed-off` (command line) and `definition-of-ready` (web and `bin/skills validate`); gac-s10a (3-M2 there) lists only `definition-of-ready`. Name both here and in the validator story.
- **[3-M4]** C / E — The web `runAndRecord` returns `{ ran: false }` in `NODE_ENV=test` unless the fake database is wired (`gate-check-results.js`, the first lines of `runAndRecord`), so none of AC1, AC2, AC4, AC19 can be asserted through `runAndRecord` without the store. Say the web tests wire the store through `fake-test-db.js` (and that `fake-test-db.js` must understand gac-s10b2's columns, a dependency on b2 for AC19 already listed).
- **[3-M5]** E — A fail-closed gap by design on the command line: `gate-advance` judges a working copy file, so deleting the file locally gives the platform values and `definition-complete` is judged nowhere in CI. This is stated and accepted, but the title and user story still say "our thresholds are real on the web, and the command line tells me plainly ... advisory". Confirm the owner has seen that for `definition-complete` nothing outside the web enforces an organisation minimum. Add the sentence to decisions.md so it is a recorded risk, not only story text.
- **[3-M6]** C — AC14 asserts a hash "equals the gac-s10a hash of the committed bytes whether LF or CRLF" but the AC has no way to know the "committed bytes"; use a fixture committed in a temporary git repository or say "a fixed fixture with both line-ending forms".

## LOW findings — note for retrospective

- **[3-L1]** C — AC17 asserts both an output sentence and the help text; split or merge into one.
- **[3-L2]** D — Dependencies list gac-s10b2, but decisions.md says "s10a and s10b1 to s10c1"; only AC19 needs b2. Say AC19 alone depends on it.
- **[3-L3]** C — AC13 and AC14 both state the printed output; say the exact sentence so tests do not invent it (AC13 especially).
- **[3-L4]** D — The "Failure text" example ("set by your organisation's rule file; the platform minimum is 3") is not made an exact string in AC18.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 2 | FAIL (3-H1 impossible scenario; size 3-M1) |
| Completeness | 4 | PASS |

Category E: ADR-012 and ADR-013 respected; the command line makes no network call; `context` untouched. Category F: applies at /test-plan.

## Readiness for /test-plan

Not ready until 3-H1 is fixed; after that, ready after named edits and the split in 3-M1.

## Summary

1 HIGH, 6 MEDIUM, 4 LOW.
**Outcome:** FAIL — AC quality scores 2 because the central AC scenario is rejected by gac-s10a's combination rule.
