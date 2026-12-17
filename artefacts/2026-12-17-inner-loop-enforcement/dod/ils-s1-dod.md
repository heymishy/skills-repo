# Definition of Done: A story cannot be marked branch complete without its inner loop artefacts (ils-s1)

**PR:** https://github.com/heymishy/skills-repo/pull/1198 | **Merged:** 2026-12-17 (merge commit fc8115688)
**Story:** artefacts/2026-12-17-inner-loop-enforcement/stories/ils-s1.md
**Test plan:** artefacts/2026-12-17-inner-loop-enforcement/test-plans/ils-s1-test-plan.md
**DoR artefact:** artefacts/2026-12-17-inner-loop-enforcement/dor/ils-s1-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge
**Date:** 2026-12-17

**Outcome:** COMPLETE WITH DEVIATIONS

---

## AC Coverage

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: All artefacts on record passes. Evidence: Story test | `integration-real-code` | None |
| AC2 | ✅ | Criterion: A missing or unacceptable artefact fails and is named. Evidence: Story test, including other stories' files | `integration-real-code` | None |
| AC3 | ✅ | Criterion: A skip with the explicit line passes and is listed. Evidence: Story test | `integration-real-code` | Criterion reworded after review; the owner accepted it by merging |
| AC4 | ✅ | Criterion: A skip without the line fails. Evidence: Story test, including a mere mention and fenced lines | `integration-real-code` | Criterion reworded after review |
| AC5 | ✅ | Criterion: Readiness instructions refer to the inner loop and the list. Evidence: Story test reads the template and skill | `integration-real-code` | None |
| AC6 | ✅ | Criterion: Skills say what to write. Evidence: Story test reads the skills | `integration-real-code` | None |
| AC7 | ✅ | Criterion: Old work is not failed. Evidence: State integrity check passes on merged master | `integration-real-code` | None |
| AC8 | ✅ | Criterion: The list drives the gate. Evidence: Story test adds an artefact | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

## Scope Deviations

With the owner's approval: `cli-gate-advance.js` and `subagent-execution`, including the restriction on which fields each gate may write.

## Process Deviations

Branch complete was recorded on master while the plan and review were still only on the branch, under the old gate.

## Test Plan Coverage

`check-ils-s1-inner-loop-record.js` passes on merged master; the gate passed on this story's own artefacts before merge.

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| A path that leaves the repository is refused | ✅ | Story test |
| Gate under 2 seconds | ✅ | Story test |

## Follow-ups

- The web definition-of-ready confirm and `skills advance` still set branch complete without the gate.
- The gate proves files and lines exist, not that the work was done.
- `templates/implementation-review.md` and the `CLAUDE.md` pipeline table do not yet show the required review record.

## Metrics

Stories reaching branch complete with neither every artefact nor a recorded skip: not yet measured; no story has passed the new gate since the merge.
