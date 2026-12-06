# Review Report: List what was not found, and never draw a guess — Run 1

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s2-list-what-was-not-found-never-guess.md`
**Date:** 2026-12-07
**Categories run:** A (Traceability), B (Scope discipline), C (AC quality), D (Completeness), E (Architecture compliance), F, G and H (N/A, no journey, skills or journeys route test file in scope)
**Outcome:** PASS

---

## HIGH findings — must resolve before /test-plan

None.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C (AC quality) — AC3: "Given the code and the description together are not enough to say what the screen does, When the step would otherwise draw options, Then it says what is missing, asks for it, and draws nothing until it has it." The trigger "not enough" is a judgement with no stated threshold, so two testers would disagree about when the refusal should fire. The refusal is also the story's main protection against a generic mock-up.
  Risk if proceeding: the refusal never fires (the step always finds enough to draw) or fires on every sparse screen, and neither can be shown to be wrong.
  Fix: give a checkable test, for example "the step cannot name the screen's purpose, its main data fields and its main action from the sources it read", and add one AC for the case where the user supplies the missing part and the step continues.
  To acknowledge: run /decisions, category RISK-ACCEPT.

- **[1-M2]** C (AC quality) — AC1: "the approval cannot be recorded until the list has been shown". This is a rule on an agent following skill text, and the story names no way to check it. See finding 1-M4 on dmg-s1 for the single decision that covers all skill-instruction stories.
  Risk if proceeding: the test plan can only check that the skill text says it.
  Fix: the same verification decision as dmg-s1 1-M4; no change to this story beyond naming the check.

---

## LOW findings — note for retrospective

- **[1-L1]** C (AC quality) — AC4: "it takes its shape from the user's own artefacts". There is no AC for the case where the project has no artefacts to take the shape from (a new project). Add one line saying what the step does then (mark all sample data as invented).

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

0 HIGH, 2 MEDIUM, 1 LOW across 1 story.
**Outcome:** PASS — no HIGH finding. Fix the AC3 threshold before /test-plan, because the test plan cannot write a failing test for "not enough" as the AC stands.
