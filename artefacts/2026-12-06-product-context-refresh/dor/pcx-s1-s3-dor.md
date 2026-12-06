# Definition of Ready: pcx-s1 and pcx-s3

**Story references:** `../stories/pcx-s1-tech-stack-matches-the-repo.md`, `../stories/pcx-s3-roadmap-matches-the-direction.md`
**Test plan references:** `../test-plans/pcx-s1-test-plan.md`, `../test-plans/pcx-s3-test-plan.md`
**Assessed by:** Claude Code (agent)
**Date:** 2026-12-06
**Status:** Signed off by the operator on 2026-12-06 ("Signing off the dor", in reply to the question "Sign off the DoR for pcx-s1 and pcx-s3?"). Proceed: Yes. The earlier "Yes please" had started the work and was not a sign-off. The pull request stays a draft until the operator asks for it to be marked ready.

## Hard blocks

| Check | pcx-s1 | pcx-s3 | Notes |
|---|---|---|---|
| H1 user story with persona | Pass | Pass | The skill that reads the file |
| H2 at least 3 acceptance criteria in Given/When/Then | Pass | Pass | Six each |
| H3 every criterion has a test | Pass | Pass | Check scripts; manual script for what they cannot prove |
| H4 out of scope populated | Pass | Pass | |
| H5 benefit linkage | Pass | Pass | Accuracy of product context read by `/definition` and `/benefit-metric` |
| H6 complexity | Pass | Pass | 2 and 3 |
| H7 no high review findings | Not applicable | Not applicable | Short-track |
| H8 no uncovered criteria | Pass | Pass | |
| H9 architecture constraints | Pass | Pass | Documentation plus one check script each |
| H-DESIGN | Not applicable | Not applicable | No UI |

## Warnings

- The order of work was not the one the pipeline asks for: the check scripts were written and shown failing first, and the documents rewritten next, but the DoR is being written after the implementation. The pull request therefore stays a draft until sign-off.
- Two statements rest on judgement and not on a test: the "not reviewed" lists, and the choice of evidence for each roadmap status.
- Decisions D1 to D4 (`../decisions.md`) are not taken. pcx-s1 words the hosted-versus-runtime relationship as "being clarified" and points at D1; pcx-s3 records the cross-tenant item as "decision pending" and points at D4. If the operator decides differently, those lines change.
- Stories pcx-s2, pcx-s4 and pcx-s5 are written but not ready: they wait on D1, D2 and D3.

## Instructions for implementation

Edit only `product/tech-stack.md`, `product/roadmap.md` and the two check scripts. Do not touch `product/constraints.md`, `product/mission.md` or `product/decisions.md`. Every factual statement must come from a named file; where nothing was found, say "Unknown" or "Unchecked".
