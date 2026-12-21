# Review Report: gac-s20 - Run 2

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s20.md`
**Date:** 2026-12-21
**Categories run:** A, B, C, D, E (F, G, H not applicable)
**Numbering:** run 2, the review of the story after the three MEDIUM findings of run 1 (`review/gac-s20-review-1.md`) were applied. The story now has 23 criteria: AC1 to AC8, AC9, AC9b, AC10, AC11, AC11b, AC12 to AC21.
**Outcome:** PASS (0 HIGH, 0 MEDIUM, 3 LOW)

## Review diff against run 1

| Run 1 finding | Status in run 2 |
|---|---|
| 1-M1 AC9 held three behaviours | Resolved. Quoted: "**AC9b:** Given a `page` value that is not a single whole number from 1 to 999999 ... Then page 1 is shown; and given a page past the last, Then the status is 200 and the page shows the line `There are no results on this page.`" AC9 now holds the first page, links and the 26 row read only. |
| 1-M2 AC11 mixed unit and manual | Resolved. AC11 is the recorded statement shape; AC11b is "a real PostgreSQL database ... Then it uses `gate_check_results_tenant_feature` ... a manual step of the verification script, recorded as evidence, and is not claimed by the unit tests". |
| 1-M3 damaged `file` row | Resolved. AC7 ends: "a `file` row whose hash is null or empty shows `Organisation rule file` followed by `hash not recorded`." |
| 1-L1 to 1-L4 | Carried (1-L1 as a test plan instruction, 1-L2 as an owner question, 1-L3 and 1-L4 accepted). |

## HIGH findings - must resolve before /test-plan

None.

## MEDIUM findings

None.

## LOW findings - note for retrospective

- **[2-L1]** C - AC20 asserts the whole document at 1024, 768 and 767 and only the page's own container at 320; this is the same scope the owner accepted for gac-s10c4b (E4 (a), 2026-12-19) but is a fresh statement for this page. Listed as an owner item (recommended: accept).
- **[2-L2]** D - Abbreviation expansion: the story expands AC and ADR at first use in the architecture bullets only by reference; the test plan and the definition of ready expand them. Accept.
- **[2-L3]** C - The ten label wordings other than the two owner wordings (AC7) are new text. Recorded as an owner item (recommended: accept as written; any change is a one-line edit in the module and its test).

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 4 | PASS |
| Completeness | 4 | PASS |
| Architecture compliance | 4 | PASS |

## Sizing

23 criteria, rating 2, one page and one module, no migration. Large by count; see the owner question on splitting the layout criteria.
