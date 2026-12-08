# Review Report: Revise the chosen option exactly, with stable option names — Run 1

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s5-revise-chosen-option-exactly.md`
**Date:** 2026-12-07
**Categories run:** A (Traceability), B (Scope discipline), C (AC quality), D (Completeness), E (Architecture compliance), F, G and H (N/A, no journey, skills or journeys route test file in scope)
**Outcome:** PASS

---

## HIGH findings — must resolve before /test-plan

None.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C (AC quality) — AC1: "each has a stable name and a saved picture that stays the same for the life of the feature". "Picture" is not defined. dmg-s1 saves each option as HTML and does not say that options not chosen are saved as anything viewable; an agent following a skill has no screenshot ability unless a browser is available. The AC cannot be tested until the saved form is named.
  Risk if proceeding: the step claims a saved picture that is a description, and AC5 ("the saved copy is shown as it was") has nothing to show.
  Fix: say what is saved for an option not chosen (for example one standalone HTML file per option, named by its stable name) and use the same word in dmg-s1 AC8.
  To acknowledge: run /decisions, category RISK-ACCEPT.

- **[1-M2]** C (AC quality) — AC3: "the only differences are in the parts the request touched, and any other difference is reported". The AC does not say how "the parts the request touched" are decided, so the check is circular (the step that edits also decides what it touched).
  Risk if proceeding: an unintended change is excused by an after-the-fact description.
  Fix: define the check as a comparison of the two saved files in which every changed region must map to a line of the printed list of changes, and any region that does not is reported. That is independently testable on two sample files.

---

## LOW findings — note for retrospective

- **[1-L1]** C (AC quality) — AC4 ("does not re-run the design spike and does not re-propose the options") repeats dmg-s6 AC4. Keep one owner for it; dmg-s6 depends on this story, so dmg-s6 AC4 can point here.
- **[1-L2]** C (AC quality) — AC2 does not say how copies are named. A naming rule (option name plus a revision number) belongs in the AC, so the list printed in chat can be matched to files.

---

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 3 | PASS |
| Completeness | 4 | PASS |
| Architecture compliance (E) | 4 | PASS |
| F, G, H fixture hygiene | 5 | N/A |

## Summary

0 HIGH, 2 MEDIUM, 2 LOW across 1 story.
**Outcome:** PASS — no HIGH finding.
