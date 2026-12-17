# Review Report: Show the organisation's settings beside the platform's on the gates view — Run 3

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c4.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey.js, skills.js or journeys.js test file in scope; the gates view has its own route module)
**Outcome:** PASS (no HIGH; five MEDIUM)

## Review diff against runs 1 and 2

| Earlier finding | Status in run 3 |
|---|---|
| 1-H3 data source contradiction | Resolved: current settings from the cache, last hash from `latestRuleFileHash`. |
| 1-M4, 1-M6 (unreadable, lock-out) | Resolved (AC11, AC12, AC13); AC13 inherits the defect in 3-M1. |
| 1-M7 design track, objective layout assertions | Resolved: AC20 has widths and measurable assertions; DESIGN.md track set; reviewer named. |
| 2-M3 no query for the hash | Resolved by gac-s10b2 (`product_id`, `latestRuleFileHash`) with two defects noted in the run 3 report on gac-s10b2. |
| 2-M4 test-mode seam | Resolved in design (AC17, AC18); see 3-M3 for the missing touchpoint. |
| 2-M8 floors and modes notices never shown | Resolved (AC14, AC15). |
| 2-M10 size | Split, but this story is still 20 ACs, see 3-M5. |

## HIGH findings — must resolve before /test-plan

None.

## MEDIUM findings — resolve or acknowledge in /decisions

- **[3-M1]** C — AC13 uses the scenario gac-s10a rejects. "a Given/When/Then minimum above the acceptance criteria minimum" is the case gac-s10a AC9 rejects and the story asserts "the gac-s10a rejection that says the value can never be met". That is correct as a rejection case, but AC4 (a mode rejection) and AC3 do not say which file produces the rejection, and any AC here that wants an organisation value of 4 for Given/When/Then must also set the criteria minimum (see gac-s10c1 3-H1). Name the fixture file for each AC.
- **[3-M2]** C — AC1 and AC2 describe one display. "each of the two thresholds and five stage modes shows the platform value and the organisation's value side by side under the headings 'Platform' and 'Your organisation'" and "each setting states which value is in force" are one rendered table; as two ACs a test cannot fail one without the other. Merge, and state how "in force" is written (the word, per setting). AC3 and AC4 are one outcome (a rejection is listed with its setting, value and floor) with one example; merge.
- **[3-M3]** E — Touchpoints are not named. "The gates view module and `src/web-ui/routes/`" does not name the file; gac-s10b2 also edits this view (notices, selector, refresh button), so two stories edit the same render function in sequence with no stated order of insertion. Name the file and say the settings block is rendered below the notice block and above the rule diagram. The Playwright server start script that must wire the test reader (AC18) and `tests/e2e/gac-s10c4-gates-settings-view.spec.js` are not listed as touchpoints either.
- **[3-M4]** C — AC7 to AC9 depend on gac-s10b2's recording and the `product_id` column but AC9 ("a recorded hash that differs from the file now in force") needs a recorded row whose hash is not the current one; say how the test creates it (a stored row, not a second confirmation) and that rows recorded with `none` or null are labelled per gac-s10b2 AC15, not compared.
- **[3-M5]** Sizing — 20 acceptance criteria: the settings display (AC1 to AC9, AC12, AC13, AC16, AC19) and the state, fault, test-mode and layout concerns (AC10, AC11, AC14, AC15, AC17, AC18, AC20). Required: split into `gac-s10c4a` (the settings display and rejections, about 11 ACs after merging AC1 with AC2 and AC3 with AC4) and `gac-s10c4b` (states with no organisation column, platform faults, test seam, the visual test at three widths, 7 ACs). `c4b` depends on `c4a` and on gac-s10b2 states; the manual reviewer judgement against DESIGN.md and the AC20 classification stay with `c4b`, which keeps the layout-dependent AC in a small story.

## LOW findings — note for retrospective

- **[3-L1]** C — AC6 asserts "appears as escaped plain text, whole, and nothing in it runs" (two assertions); keep one (the text equals the input after unescaping) and test non-execution at MC-SEC-01 level.
- **[3-L2]** D — "Dependencies" lists gac-s10c1 as upstream for the settings in force, but the view needs only the cache (gac-s10b1) and the pure function; it does not need thresholds to be applied to verdicts. Drop gac-s10c1 or say why (the word "in force" must be true).
- **[3-L3]** C — AC19 ("read by a screen reader or as text") is checked by markup assertion only; say so, otherwise it implies a screen reader run.
- **[3-L4]** D — The RISK-ACCEPT alternative to the visual test for AC20 is left to DoR; fine, but name the decisions.md entry category now.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 3 | PASS at the threshold (3-M1, 3-M2, 3-M5) |
| Completeness | 3 | PASS at the threshold (3-M3) |

Category E: ADR-013 respected (the view computes nothing); DESIGN.md 768px rule and tokens (H-DESIGN applies because `hasDesignSystemTrack: true`); MC-SEC-01 escaping stated.

## Readiness for /test-plan

Ready after named edits: 3-M1 to 3-M4, and the split in 3-M5 recommended.

## Summary

0 HIGH, 5 MEDIUM, 4 LOW.
**Outcome:** PASS — all criteria at or above 3; split before the test plan so the layout-dependent AC is in a small story.
