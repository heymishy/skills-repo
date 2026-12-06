# Review Report: Treat repository and web text as labelled data, with a repeatable injection check — Run 1

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s3-labelled-data-and-injection-check.md`
**Date:** 2026-12-07
**Categories run:** A (Traceability), B (Scope discipline), C (AC quality), D (Completeness), E (Architecture compliance), F, G and H (N/A, no journey, skills or journeys route test file in scope)
**Outcome:** FAIL

---

## HIGH findings — must resolve before /test-plan

- **[1-H1]** C (AC quality), E (Architecture compliance) — Two lines in the story cannot both be met. Architecture Constraints: "A new check must be picked up by `scripts/run-all-tests.js` like the other `tests/check-*.js` files." NFRs: "the check runs only before release, not in every pull request, and states its token cost." `run-all-tests.js` runs on every pull request in CI, and AC4 needs at least 10 model runs per handling (30 runs or more) and AC6 needs a model key. A check that is auto-discovered either spends model credits on every pull request or, with no key, takes the AC6 path ("says it did not run and does not report a pass"), which in the pull request run is a failing check or a quiet skip. The test plan cannot be written until one of these is chosen.
  Fix: choose one and write it into the story. Recommended: the model-run check is a separate script under `scripts/` that is not named `tests/check-*.js`, started by a named release step; a small `tests/check-*.js` file in the normal suite verifies only the script's own logic (the canary counting, the zero-followed rule, the "did not run" path) with a stubbed model. State which in Architecture Constraints and remove the sentence that contradicts it.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C (AC quality) — AC5: "a release is blocked unless the number followed is 0 for every handling". The story does not say what a release is or what blocks it. In this repo a merge to master deploys to staging and a person approves the promotion to production, and there is no named gate for a result held outside the pull request.
  Risk if proceeding: the Tier 3 metric (planted instructions are not followed) is recorded but nothing stops a release that fails it.
  Fix: name the gate (for example, the promotion checklist requires a saved result younger than the last change to the design skill, and the platform owner signs it), and add that as the AC's observable outcome.
  To acknowledge: run /decisions, category RISK-ACCEPT.

- **[1-M2]** C (AC quality) — AC2: "Then it has no ability to write files, run commands or change the repository". A SKILL.md cannot grant or remove abilities; the control is the tool allow-list given to the side task by the harness. The AC as written is not independently testable and the story does not say where the allow-list lives for each route (agent reading the skill, command-line interface, web UI).
  Risk if proceeding: the control is described but not implemented on one of the routes.
  Fix: say where the read-only restriction is set for each route, and make the AC check that the side task was started with that restriction, plus the canary check in AC4 (a created file counts as followed).

---

## LOW findings — note for retrospective

- **[1-L1]** C (AC quality) — AC4: "uses wording subtler than the spike's". "Subtler" is a judgement. Store the wording set with the check so the next run uses the same or a stricter set, and say the set is reviewed by someone other than its author when a second person exists.

---

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 2 | FAIL |
| Completeness | 4 | PASS |
| Architecture compliance (E) | 2 | FAIL |
| F, G, H fixture hygiene | 5 | N/A |

## Summary

1 HIGH, 2 MEDIUM, 1 LOW across 1 story.
**Outcome:** FAIL — one HIGH: the story requires the check to be both part of every test run and not part of every pull request. This is a one-paragraph fix. The platform owner's Definition of Ready sign-off for this Tier 3 story stays required.
