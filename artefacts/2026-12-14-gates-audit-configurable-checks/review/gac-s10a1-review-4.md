# Review Report: Read an organisation's rule file text against the platform floors with one pure function — Run 4

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a1.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey.js, skills.js or journeys.js test file in scope)
**Outcome:** PASS (no HIGH; two MEDIUM)

## Review diff against runs 1 to 3 (checked against the ACs and the real code)

| Earlier finding | Status in run 4 |
|---|---|
| 1-M2 combination rule, 1-M3 hash input, 1-L2 pollution key depth | Resolved in the ACs: AC2, AC3, AC8, AC11, AC12. |
| 2-M2 size on raw bytes | Resolved: AC9 (multi-byte), AC10 (LF 10,200 bytes whose CRLF form is over the limit). |
| 2-L1 reason texts invented | Resolved for `malformed` reasons only (AC8 lists seven). NOT resolved for rejection reasons (4-M1). |
| 2-L2 tokenizer, 2-L7 invalid UTF-8 | Resolved (own bullet, complexity 3, AC8 row). |
| 3-M1 impossible AC (two messages from one story) | Resolved in this story by AC13 (criteria 4, Given/When/Then 5: only the Given/When/Then setting is rejected). The validator ACs moved to gac-s10a2 and use shapes that can exist (verified: H2 returns at its first failure, `cli-outer-loop.js` lines 643 to 666). |
| 3-L2 tables hide outcomes | Claimed fixed ("one row is one outcome"). Partly: AC4 and AC8 still pack several assertions per row (4-L2). |

Claimed but not resolved: 2-L1 for rejection reasons (4-M1).

## HIGH findings — must resolve before /test-plan

None.

## MEDIUM findings — resolve or acknowledge in /decisions

- **[4-M1]** C — Rejection reasons are not specified, so AC3, AC4, AC6 and AC13 cannot be asserted without inventing text. AC4 is one table of at least nine inputs (string, boolean, `null`, `4.5`, `21`, a bad mode, a note that is not a string, over 500 code points, a control character) each "rejected with its reason"; AC3 says "a reason"; AC13 says "a reason that says it can never be met". Only the seven `malformed` reasons have fixed text. Scenario: the test plan invents nine strings; gac-s10c4a later displays `rejections[].reason` to people and its tests pin different words. Fix: list the reason text (or a fixed code plus sentence) for each rejection class: not an integer, above 20, below floor, weaker than platform mode, not `warn` or `block`, note not text, note too long, note has a control character, section not an object, Given/When/Then above criteria.
- **[4-M2]** C — Order of evaluation of the Given/When/Then rule is not stated. "A Given/When/Then minimum above the *effective* acceptance criteria minimum is rejected" depends on whether the criteria value was itself rejected. Scenario: a file sets `acceptanceCriteriaMinimum` 2 (rejected, floor 3 applies) and `givenWhenThenMinimum` 4. Is the Given/When/Then value rejected (effective criteria 3) or accepted? AC13 covers only a valid 4 and 5 pair. A builder decides silently and gac-s10c1a's fixtures depend on it. Fix: say the criteria minimum is resolved first, then the Given/When/Then check uses the effective value, and add one AC for the rejected-criteria pair.

## LOW findings — note for retrospective

- **[4-L1]** D — The "Format clarifications (accepted by the owner, 2026-12-18)" bullet lists more than the owner accepted. decisions.md records acceptance of three clarifications (`schemaVersion` required, duplicate and pollution keys, Given/When/Then above criteria) and the malformed change. The note control-character rule, `4.0` and `1e1` accepted as integers, and a non-object `thresholds` or `modes` rejected as a section appear in the 2026-12-18 rewrite entry as "added for the owner to confirm" and in no acceptance entry. Label them as the builder's rules awaiting confirmation, or ask the owner.
- **[4-L2]** C — AC8 is one table of seven cases and each row asserts five things (state, settings, one notice, the named reason, no echo of file text). AC4 hides nine outcomes. Acceptable as table tests; say each row's expected reason so a failure names the row (see 4-M1). AC15 specifies a technique (replacing `fs`, `http`, `https`, `net` and freezing `Date`) where a static check that the module requires only `crypto` plus the two AC1 and AC2 runs would be more robust.
- **[4-L3]** C — No AC shows the valid positive path for the note (a valid note is returned in `note`), a threshold equal to the floor, or a threshold of 20. The result object carries `note` and `schemaVersion` but no AC reads them.
- **[4-L4]** D — The story cites Metric 2 and the Tier 3 row but not ADR-025 or ADR-020 (not applicable to a pure function; no action).

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 3 | PASS at the threshold (4-M1, 4-M2) |
| Completeness | 4 | PASS |

Category E: ADR-013 respected (pure module in `src/enforcement/`, no file or network access); the Active ADR table has no further applicable ADR. Category F, G, H: N/A.

## Feasibility, sizing, isolation

- Feasibility: no existing code is touched. The platform modes fixture `governance/check-modes.json` exists and holds the five stages (verified).
- Sizing: 15 ACs, one pure module plus a small tokenizer; one pass for one builder (rating 3 is right).
- Security: the function is the Tier 3 control; forbidden key, duplicate key, size and no-echo are all asserted. No isolation concern here.

## Readiness for /test-plan

Ready after named edits: 4-M1 (reason texts) and 4-M2 (order of evaluation, one AC).

## Summary

0 HIGH, 2 MEDIUM, 4 LOW.
**Outcome:** PASS — no criterion below 3 and no HIGH finding; settle 4-M1 and 4-M2 before the test plan because they change what it asserts.
