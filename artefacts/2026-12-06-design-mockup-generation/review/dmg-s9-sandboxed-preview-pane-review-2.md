# Review Report: Show the chosen option in a sandboxed preview beside the chat, and test it against a hostile mock-up — Run 2

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s9-sandboxed-preview-pane.md`
**Date:** 2026-12-07
**Categories run:** A, B, C, D and E; F, G and H are N/A (no journey, skills or journeys route test file in scope)
**Outcome:** PASS

---

## Review Diff — Run 2 vs Run 1

### Resolved since last run
- 1-M2 — layout-dependent ACs were unclassified — RESOLVED.
- 1-L1 — AC4 named no gate — RESOLVED (fails the pull request check).
- 1-L2 — policy not shared with the standalone file — RESOLVED (dmg-s1 AC11).

### Withdrawn
- 1-L3 — suggested complexity 3 on size. WITHDRAWN for the same reason as dmg-s1 1-L2. Rating stays 2.

### New findings this run
None.

### Carried forward
- 1-M1 — Partly resolved: AC6 is now written in account terms and AC8 covers path traversal, but where the pane reads the saved files from is still open (decisions.md, 2026-12-07, decision 2).
- 1-L4 — AC1 packs three behaviours.

---

## HIGH findings — must resolve before /test-plan

None.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C (AC quality), E (Architecture compliance) — Partly resolved: AC6 is now written in account terms and AC8 covers path traversal, but where the pane reads the saved files from is still open (decisions.md, 2026-12-07, decision 2). Action: The operator settles it before /test-plan for this story.

---

## LOW findings — note for retrospective

- **[1-L4]** C (AC quality) — AC1 packs three behaviours. Action: Split the checks in the test plan.

---

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 3 | PASS |
| Completeness | 4 | PASS |
| Architecture compliance (E) | 3 | PASS |

## Summary

0 HIGH, 1 MEDIUM, 1 LOW across 1 story.
**Outcome:** PASS — no HIGH finding.
