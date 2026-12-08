# Review Report: Show the preview at the width the screen really has — Run 1

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s13-preview-at-real-width.md`
**Date:** 2026-12-07
**Categories run:** A (Traceability), B (Scope discipline), C (AC quality), D (Completeness), E (Architecture compliance), F, G and H (N/A, no touched test file requires the journey, skills or journeys routes)
**Outcome:** PASS

---

## HIGH findings — must resolve before /test-plan

None.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** E (Architecture compliance) — Architecture Constraints: "ADR-028: the width list is built in one place, shared by the standalone file (dmg-s1) and the pane (dmg-s9)." AC3 depends on it ("the same widths are offered" in both). The standalone file is written by an agent following skill text (dmg-s1, ADR-027) and the pane is application code, so no shared code exists for them to build the list in one place.
  Risk if proceeding: two lists, one in the skill text and one in the pane, that drift apart, which is the exact defect ADR-028 exists to prevent.
  Fix: make the saved mock-up file the single source. The file carries its width list (for example as a small data block the agent writes), and the pane reads the list from the file instead of building its own. AC3 then reduces to "the pane offers exactly the widths the file declares", which is testable.
  To acknowledge: run /decisions, category RISK-ACCEPT.

- **[1-M2]** C (AC quality) — AC1 and AC3 depend on rendering widths in a browser. As for dmg-s9 1-M2, CLAUDE.md requires each layout-dependent AC to be classified at Definition of Ready (automated visual test, or RISK-ACCEPT with a smoke script and a post-deployment action). The story names neither.
  Fix: classify at /test-plan; the width switch can be asserted by checking the frame's width in the browser test that dmg-s9 already needs.

---

## LOW findings — note for retrospective

- **[1-L1]** C (AC quality) — AC1: the real width is "known from its code, its layout rules or the person". There is no order between the three sources when they disagree. Say which wins (the person's answer, then the layout rules, then the code).
- **[1-L2]** C (AC quality) — Two NFRs have no AC: "switching width does not reload the mock-up from the server" and "the width used for the approval is saved with it". The second feeds the record dmg-s8 writes. Add one AC each, or fold the second into dmg-s8's record.
- **[1-L3]** D (Completeness) — Rated complexity 1. Finding the real width from code is a new capability with its own ambiguity (AC2 exists because of it), so 2 would be closer.

---

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 3 | PASS |
| Completeness | 4 | PASS |
| Architecture compliance (E) | 3 | PASS |
| F, G, H fixture hygiene | 5 | N/A |

## Summary

0 HIGH, 2 MEDIUM, 3 LOW across 1 story.
**Outcome:** PASS — no HIGH finding.
