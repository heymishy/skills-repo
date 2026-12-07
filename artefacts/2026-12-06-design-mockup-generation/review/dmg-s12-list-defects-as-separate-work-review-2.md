# Review Report: List defects found in the existing screen as separate work — Run 2

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s12-list-defects-as-separate-work.md`
**Date:** 2026-12-07
**Categories run:** A, B, C, D and E; F, G and H are N/A (no journey, skills or journeys route test file in scope)
**Outcome:** PASS

---

## Review Diff — Run 2 vs Run 1

### Resolved since last run
- 1-M1 — security defect details had no home and could reach a committed file — RESOLVED (AC3 rewritten, new AC5).

### New findings this run
- 2-L1 — "A private note outside the repository" names no place for a user other than the platform owner.

### Carried forward
- 1-L1 — The tracking half of the story serves safety rather than Metric 3.
- 1-L2 — Whether a finding is a defect is a judgement.

---

## HIGH findings — must resolve before /test-plan

None.

---

## MEDIUM findings — resolve or acknowledge in /decisions

None.

---

## LOW findings — note for retrospective

- **[1-L1]** A (Traceability) — The tracking half of the story serves safety rather than Metric 3. Action: State it in the linkage at Definition of Ready.
- **[1-L2]** C (AC quality) — Whether a finding is a defect is a judgement. Action: Test the structure of the list, not the finding.
- **[2-L1]** C (AC quality) — "A private note outside the repository" names no place for a user other than the platform owner. Action: Say at Definition of Ready that the step asks the user where, and records only the identifier.

---

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 4 | PASS |
| Completeness | 4 | PASS |
| Architecture compliance (E) | 4 | PASS |

## Summary

0 HIGH, 0 MEDIUM, 3 LOW across 1 story.
**Outcome:** PASS — no HIGH finding.
