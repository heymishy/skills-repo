# Definition of Done: List every gate and check in one language-neutral file (gac-s1)

**PR:** https://github.com/heymishy/skills-repo/pull/1196 | **Merged:** 2026-12-16 (merge commit 91bcd6a13)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s1.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s1-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s1-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge
**Date:** 2026-12-17

**Outcome:** COMPLETE WITH DEVIATIONS

---

## AC Coverage

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: Every gate, stage, dimension, category and hard block listed, missing ones named. Evidence: Missing-entry tests; the script accepts all 122 entries on merged master; deleting a gate made it fail naming `gate discovery` | `integration-real-code` | None |
| AC2 | ✅ | Criterion: Each entry states kind, stage, source and enforcement. Evidence: Schema tests; enforcement claims must cite a line of code; spec review checked the CI, web and command line claims against the sources | `integration-real-code` | None |
| AC3 | ✅ | Criterion: A gate with no proven position is marked. Evidence: Position tests; `gate:release` reads `none-proven` | `integration-real-code` | None |
| AC4 | ✅ | Criterion: Each definition of ready hard block says whether code covers it. Evidence: Cover tests; H1 to H9 and H8-ext covered (some narrower than written, and marked so); the other 11 not covered | `integration-real-code` | None |
| AC5 | ✅ | Criterion: Hand entries are re-verified against their quoted line. Evidence: Hand-entry tests; changing a quoted line made the script fail naming the entry | `integration-real-code` | None |
| AC6 | ⚠️ | Criterion: Unread skills are reported and the list is not called complete. Evidence: Coverage tests; the script reports 50 of 52 skills not yet audited. The view half of this criterion is built in gac-s2 | `integration-real-code` | The view does not exist yet; gac-s2 carries that half |
| AC7 | ✅ | Criterion: Each entry says whether CI enforces it and names the workflow. Evidence: CI tests, including refusal of a step with `continue-on-error`; 17 CI entries, each naming an existing workflow | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

## Scope Deviations

One file beyond the contract: the implementation plan.

## Process Deviations

The subagent was first briefed without the inner loop skills and was corrected part-way (learnings D67). One intermediate commit had a failing test, fixed in the next. A test in the full suite ran `git pull` in the disposable clone during the run. The pipeline-state writes the inner loop skills ask for per task were not made.

## Test Plan Coverage

56 of 56 story tests pass on merged master; all nine checks passed on the pull request.

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Performance: script under 30 seconds | ✅ | NFR test |
| Security: no credentials or tenant data in the list | ✅ | NFR test |

## Known limits and follow-ups

- The list is not complete: 50 of 52 skills have not been read for checks written in prose. Nobody owns that yet.
- A cited line inside a block comment or unreachable code is not detected.
- The comment-based sign-off path is deliberately not listed, pending the owner's decision.
- Found while building, outside this story: some CI checks are weaker than they read; the list's notes say how.

## Metrics

Metric 1 (checks shown with a current evaluation) and Metric 2 (the diagram matches what runs): not yet measured. This story provides the list both are counted against.
