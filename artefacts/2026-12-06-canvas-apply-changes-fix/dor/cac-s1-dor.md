# Definition of Ready: cac-s1 "Apply changes" saves the changes

**Story reference:** `../stories/cac-s1-apply-changes-saves.md`
**Test plan reference:** `../test-plans/cac-s1-test-plan.md`
**Assessed by:** Claude Code (agent)
**Date:** 2026-12-06
**Status:** Signed off by the operator on 2026-12-06 ("OK yes so all.3", in reply to the question "Sign off the fix?"). Proceed: Yes.

## Hard blocks

| Check | Status | Notes |
|---|---|---|
| H1 user story with persona | Pass | |
| H2 at least 3 acceptance criteria in Given/When/Then | Pass | AC1 to AC5 |
| H3 every criterion has a test | Pass | The tests unwritten at draft time were written before the pull request |
| H4 out of scope populated | Pass | |
| H5 benefit linkage | Pass | MM1 |
| H6 complexity | Pass | 2 |
| H7 no high review findings | Not applicable | Short-track |
| H8 no uncovered criteria | Pass | As H3 |
| H9 architecture constraints | Pass | |

## Warnings

Verification script not reviewed by anyone but its author. Open question on committed artefacts is unanswered.

## Instructions for implementation

Change only `src/web-ui/routes/skills.js` and tests. Finish the unwritten tests first and see them fail. Apply changes by moving whole story blocks, never by regenerating the document from parsed fields, so unparsed text survives.
