# Review Report: List defects found in the existing screen as separate work — Run 1

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s12-list-defects-as-separate-work.md`
**Date:** 2026-12-07
**Categories run:** A (Traceability), B (Scope discipline), C (AC quality), D (Completeness), E (Architecture compliance), F, G and H (N/A, no journey, skills or journeys route test file in scope)
**Outcome:** PASS

---

## HIGH findings — must resolve before /test-plan

None.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C (AC quality) — AC3: "the saved artefacts hold a neutral pointer to it rather than the details, until it is marked fixed". The story does not say where the details are kept, who marks a defect fixed, or how. If the details live only in chat, they are gone when the session ends and the defect is lost, which is the failure the story exists to prevent. AC2 sends tracked defects through `scripts/register-deferral.js` into `workspace/incidents.json`, which is committed to the repository, so a security defect tracked by AC2 would put its details in a committed file, which AC3 and the Architecture Constraints forbid. The two ACs give no rule for which wins.
  Risk if proceeding: a security defect is either lost or written into a committed file before it is fixed.
  Fix: say that a security defect is never tracked through AC2, and name the private place the details go (for example a note the platform owner keeps outside the repository, or a private security advisory), and that the neutral pointer holds only an identifier. Add an AC that the pointer is replaced by the details when the owner marks the defect fixed.
  To acknowledge: run /decisions, category RISK-ACCEPT.

---

## LOW findings — note for retrospective

- **[1-L1]** A (Traceability) — The Benefit Linkage connects defect listing to Metric 3 ("a mock-up that folds in a fix would not match the build"). That holds for the "keep it out of the design" half of the story but not for the tracking half. The tracking and the security handling serve the platform's safety and traceability rather than a named metric. State that honestly in the linkage so the matrix row does not overstate it.
- **[1-L2]** C (AC quality) — AC1: "why it looks wrong" is a judgement. Fine for a list a person reads, but the test plan should check the structure (where seen, why) and not the correctness of the finding.

---

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 3 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 3 | PASS |
| Completeness | 4 | PASS |
| Architecture compliance (E) | 4 | PASS |
| F, G, H fixture hygiene | 5 | N/A |

## Summary

0 HIGH, 1 MEDIUM, 2 LOW across 1 story.
**Outcome:** PASS — no HIGH finding. 1-M1 deserves the platform owner's attention at Definition of Ready, because it is the one place in the feature where an unfixed security finding could reach a committed file.
