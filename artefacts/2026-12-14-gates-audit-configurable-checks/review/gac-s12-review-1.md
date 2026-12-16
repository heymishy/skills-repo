# Review Report: Edit an AI check's criteria only with passing test cases and an approver — Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s12.md`
**Date:** 2026-12-17
**Categories run:** A (traceability), B (scope), C (acceptance criteria quality), D (completeness), E (architecture), F, G and H (test fixture hygiene)
**Reviewer note:** The reviewer is the same AI session that wrote the story, so this is not an independent review.
**Outcome:** FAIL

---

## HIGH findings — must resolve before /test-plan

- **[1-H1]** [C/E] AC5 reads "Given a request made by an automated agent, When it tries to apply an edit, Then it is refused". The system cannot tell an agent holding a person's session or token from the person, so the AC cannot be implemented or tested as written. It carries a Tier 3 metric and product constraint 3.
  Fix: Replace it with observable controls: an edit applies only through the signed-in approval action by the named approver; no programmatic or token route can apply one; an attempt by any other route is refused and recorded.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** [C] AC4 scores five prepared edits "against a stand-in model in tests". A stand-in returns what it is told, so this says nothing about Meta Metric 3 (an edit can be scored fairly).
  Risk or action: The metric could be claimed without evidence. Add an operator step running the five edits on a real model.
- **[1-M2]** [E] Tenant-written criteria go to a model and onto a page. The story has no sanitisation or prompt-injection constraint (MC-SEC-01).
  Risk or action: A tenant could write criteria that instruct the judge to pass. Add the constraint and an AC.

---

## LOW findings — note for retrospective

None.

---

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5: story, epic, discovery, benefit metric and coverage matrix links are present | PASS |
| Scope integrity | 5: no out-of-scope work found | PASS |
| AC quality | 2: see the HIGH finding | FAIL |
| Completeness | 5: all template fields are filled | PASS |

Categories F, G and H: N/A, no test file exists yet for this story.

---

## Summary

1 HIGH, 2 MEDIUM, 0 LOW.
**Outcome:** FAIL
