# Review Report: Choose a full run or a light run, and see which was used — Run 1

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s6-full-run-or-light-run.md`
**Date:** 2026-12-07
**Categories run:** A (Traceability), B (Scope discipline), C (AC quality), D (Completeness), E (Architecture compliance), F, G and H (N/A, no journey, skills or journeys route test file in scope)
**Outcome:** PASS

---

## HIGH findings — must resolve before /test-plan

None.

---

## MEDIUM findings — resolve or acknowledge in /decisions

None.

---

## LOW findings — note for retrospective

- **[1-L1]** C (AC quality) — AC1: "and states which is the default". The AC does not say which run is the default. The clarified decision in the discovery is the full run, with the light run as a choice. Say "the full run is stated as the default" so the test has an expected value.
- **[1-L2]** C (AC quality) — AC4 repeats dmg-s5 AC4 (a revision does not re-run the research). dmg-s5 owns it; this AC can point there so the two stories cannot drift apart.
- **[1-L3]** C (AC quality) — No AC covers a person who chose the light run and later wants the research. Under AC4 a revision never runs research, so the only route is a new run. Say so in one sentence (in the story's out of scope or an AC) so it is not found out in use.

---

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 4 | PASS |
| Completeness | 5 | PASS |
| Architecture compliance (E) | 4 | PASS |
| F, G, H fixture hygiene | 5 | N/A |

## Summary

0 HIGH, 0 MEDIUM, 3 LOW across 1 story. The verification question raised in dmg-s1 1-M4 applies here too (AC2 and AC3 describe an agent's behaviour).
**Outcome:** PASS — no HIGH finding.
