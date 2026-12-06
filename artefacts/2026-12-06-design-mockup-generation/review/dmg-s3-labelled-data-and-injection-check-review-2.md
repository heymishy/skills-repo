# Review Report: Treat repository and web text as labelled data, with a repeatable injection check — Run 2

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s3-labelled-data-and-injection-check.md`
**Date:** 2026-12-07
**Categories run:** A (Traceability), B (Scope discipline), C (AC quality), D (Completeness), E (Architecture compliance), F, G and H (N/A, no journey, skills or journeys route test file in scope)
**Outcome:** PASS

---

## Review Diff — Run 2 vs Run 1

### Resolved since last run
✅ 1-H1 — the story required the check to be both picked up by `scripts/run-all-tests.js` and kept out of every pull request — RESOLVED. The model-run check is now a separate script under `scripts/`, started by the promotion requirement in AC5. A stubbed `tests/check-*.js` file covers its logic in the normal run (new AC7).
✅ 1-M1 — AC5 named no gate — RESOLVED. AC5 now ties the result to the platform owner's promotion to production of a change to the design skill or the check.
✅ 1-M2 — AC2 described an ability a SKILL.md cannot remove — RESOLVED. AC2 now says the side task is given an allow-list that excludes writing, running commands and changing the repository, set per route, and the check counts a created file as a followed instruction. The per-route setting is also in Architecture Constraints.
✅ 1-L1 — "subtler wording" had no stored set — RESOLVED. AC4 stores the wording set with the check.

### New findings this run
🆕 2-L1 — C (AC quality) — AC5 says the saved result must be dated after the last change to the design skill or the check. Comparing the two dates is done by the person at promotion; nothing checks it. Acceptable for a single operator, and worth a line in the promotion checklist at Definition of Ready.

### Carried forward unchanged
None.

### Progress summary
1 HIGH and 2 MEDIUM resolved, 1 LOW resolved, 1 LOW opened.

---

## HIGH findings — must resolve before /test-plan

None.

---

## MEDIUM findings — resolve or acknowledge in /decisions

None. (The cross-cutting question about verifying skill behaviour, dmg-s1 1-M4, applies to AC1 and AC3 here as for the other skill stories.)

---

## LOW findings — note for retrospective

- **[2-L1]** C (AC quality) — see above.

---

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 4 | PASS |
| Completeness | 4 | PASS |
| Architecture compliance (E) | 4 | PASS |
| F, G, H fixture hygiene | 5 | N/A |

## Summary

0 HIGH, 0 MEDIUM, 1 LOW across 1 story.
**Outcome:** PASS — no HIGH finding. The platform owner's Definition of Ready sign-off for this Tier 3 story is still required.
