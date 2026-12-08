# Review Report: Give the approved mock-up to the stories and the coding agent, and review the built screen against it — Run 1

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s4-mockup-to-stories-and-coding-agent.md`
**Date:** 2026-12-07
**Categories run:** A (Traceability), B (Scope discipline), C (AC quality), D (Completeness), E (Architecture compliance), F, G and H (N/A, no journey, skills or journeys route test file in scope)
**Outcome:** PASS

---

## HIGH findings — must resolve before /test-plan

None.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C (AC quality) — AC6: "When the feature is counted for Metric 2, Then the count is made from the saved approval, not from a reviewer's recollection." The benefit metric counts approvals "against UI features listed in `.github/pipeline-state.json`", but nothing in the state file marks a feature as a UI feature, and `decisions.md` (2026-12-07) records the question of a new state field as undecided. The denominator of Metric 2 therefore has no source, and the AC cannot be tested.
  Risk if proceeding: Metric 2 is counted by recollection after all, which is what the AC says must not happen.
  Fix: state what marks a UI feature for counting (for example the offer record from dmg-s7, which records offers and declines) and make AC6 read from that record, or close the pipeline-state field question before /test-plan.
  To acknowledge: run /decisions, category RISK-ACCEPT.

- **[1-M2]** C (AC quality) — AC5: "the reviewer is someone other than the person who generated the mock-up where one exists, and otherwise the owner, and the record says which." The same ambiguity as dmg-s1 1-M2: with a single operator, the case that applies today is the "otherwise" branch every time. Make the record say whether the reviewer also approved the mock-up, so the figure is honest about independence.

---

## LOW findings — note for retrospective

- **[1-L1]** C (AC quality) — The story's NFR says the mock-up path is validated as inside the feature's folder before it is written into an instruction, but no AC covers it. Add one AC (a path outside the feature folder is rejected and not written).
- **[1-L2]** D (Completeness) — The story changes three skill files (`/definition`, `/definition-of-ready`, `/definition-of-done`) and is rated 2. Acceptable, but the test plan should treat each skill as its own set of checks.

---

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 3 | PASS |
| Completeness | 4 | PASS |
| Architecture compliance (E) | 4 | PASS |
| F, G, H fixture hygiene | 5 | N/A |

## Summary

0 HIGH, 2 MEDIUM, 1 LOW (plus 1 LOW on rating) across 1 story.
**Outcome:** PASS — no HIGH finding. Resolve 1-M1 first: it decides whether the pipeline-state field question blocks this story.
