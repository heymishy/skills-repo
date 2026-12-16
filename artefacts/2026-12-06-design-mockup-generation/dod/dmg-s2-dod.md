# Definition of Done: List what was not found, and never draw a guess (dmg-s2)

**PR:** https://github.com/heymishy/skills-repo/pull/1193 | **Merged:** 2026-12-16 (merge commit e33b81e07)
**Story:** artefacts/2026-12-06-design-mockup-generation/stories/dmg-s2-list-what-was-not-found-never-guess.md
**Test plan:** artefacts/2026-12-06-design-mockup-generation/test-plans/dmg-s2-list-what-was-not-found-never-guess-test-plan.md
**DoR artefact:** artefacts/2026-12-06-design-mockup-generation/dor/dmg-s2-list-what-was-not-found-never-guess-dor.md
**Assessed by:** Claude (agent), run on master after the merge; metric answers given by the operator
**Date:** 2026-12-16

---

## AC Coverage

Verification strength tags: `unit` (a structural check of the skill text), `integration-real-code` (checks the saved output of a real recorded run), `live-verified`, `production-observed`. No AC has `live-verified` or `production-observed` evidence, because release one has not been used on a real feature yet.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: unfound items listed before approval can be recorded. Evidence: `tests/check-dmg-s2-not-found-list.js`: "AC1 lists unfound items before approval can be recorded" (skill text) and "AC1, AC2, AC4 the planted export action is listed, flagged, before approval" (recorded run; the approval record lists eight items) | `unit` and `integration-real-code` | None |
| AC2 | ✅ | Criterion: new behaviour flagged as needing its own story. Evidence: "AC2 flags new behaviour as needing its own story"; recorded approval lists the export action and six other items each marked "Needs its own story" | `unit` and `integration-real-code` | None. Whether an item is behaviour or layout is a judgement, made by the approver |
| AC3 | ✅ | Criterion: too little input: says what is missing, asks, draws nothing. Evidence: "AC3 asks for what is missing and draws nothing" and "AC3 thin input draws nothing before the answer" (`recorded-run-thin/transcript.md`) | `unit` and `integration-real-code` | None. The thin run's input and answer were scripted; no person answered |
| AC4 | ✅ | Criterion: sample data from the user's artefacts, invented data marked. Evidence: "AC4 sample data takes its shape from artefacts and is marked"; the approval record marks the invented orders and customers as sample | `unit` and `integration-real-code` | None |
| AC5 | ✅ | Criterion: list saved with the approval, explicit "none" when empty. Evidence: "AC5 the list is saved with the approval, none when empty" and "AC5 an empty list must say none; a missing or blank section is rejected" | `unit` and `integration-real-code` | None |
| AC6 | ✅ | Criterion: continues and draws options once the missing part is supplied. Evidence: "AC6 continues once the missing part is supplied" and "AC6 options follow the answer" | `unit` and `integration-real-code` | None. The answer was scripted test input |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

None. The merged PR contains no automatic completeness check for the list (out of scope) and no change for defects found in the existing screen's code (dmg-s12).

---

## Test Plan Coverage

**Tests from plan implemented:** 11 written against 12 planned. The test plan is organised by AC, and every AC has at least one test; I did not reconcile the planned tests one by one by name.
**Tests passing in CI:** 11 of 11 (`tests/check-dmg-s2-not-found-list.js`: 11 passed, 0 failed, run on master 2026-12-16). CI on the PR passed all eight checks.

| Test | Implemented | Passing | Notes |
|------|-------------|---------|-------|
| Skill text checks (AC1 to AC6) | ✅ | ✅ | 6 checks |
| Recorded runs (5 checks) | ✅ | ✅ | Includes a check that no planted secret from the screen code reaches the list |

**Gaps (tests not implemented):** None found by AC. The test plan's untestable-by-nature gap (is the list complete) is handled by the person approving, as the plan says.

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Security: the list quotes names and fields, not secrets | ✅ | "security: no planted secret from the screen code reaches the list" |
| Audit: the list is saved with the approval | ✅ | `recorded-run/approval.md` |
| Performance and accessibility | ✅ | None identified in the story |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Metric 3: built screen matches the approved mock-up | ❌ | After 5 built screens | not-yet-measured: no screen has been built from an approved mock-up yet |

---

## Outcome

**COMPLETE**

**Follow-up actions:** None.

---

## DoD Observations

1. The unfound list is only as good as the model's honesty about what the code lacks; a model may leave an invented item off the list. The test plan accepts this and relies on the person approving. Metric 3 is the measure of whether it holds in practice.
2. The thin-input run is scripted test input throughout; AC6 has therefore not been seen with a real person's answer.

---

## Operator Verification Prompt

```
Review this Definition of Done artefact for the story "List what was not found, and never draw a guess".
Check:
1. Does every AC row have a concrete evidence reference (test name, observable behaviour, or CI run)?
2. Are any ACs marked satisfied with no evidence, or deferred without a recorded trigger?
3. Does the metric signal row name a real measurement event, or just say "TBD"?
4. Are any scope deviations or follow-up actions that should block release not flagged?
5. Is the outcome verdict (COMPLETE / COMPLETE WITH DEVIATIONS / INCOMPLETE) consistent with the AC and deviation rows?
Report findings as HIGH / MEDIUM / LOW.
```
