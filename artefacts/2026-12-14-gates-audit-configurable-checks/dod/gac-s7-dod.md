# Definition of Done: Map every AI-judged check to its test cases or uncovered (gac-s7)

**PR:** https://github.com/heymishy/skills-repo/pull/1202 | **Merged:** 2026-12-17 (merge commit 7f7b7524b)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s7.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s7-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s7-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge
**Date:** 2026-12-18

**Outcome:** COMPLETE WITH DEVIATIONS

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. This story has no screen and no running behaviour, so nothing is `live-verified` or `production-observed`.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: every model-judged entry names its test cases or reads "uncovered". Evidence: `scripts/check-eval-coverage.js` on master accounts for all 78 model-judged entries of the check list (30 covered, 48 uncovered), each with cases or a stated reason | `integration-real-code` | None |
| AC2 | ✅ | Criterion: a mapping to a file that does not exist fails naming the check. Evidence: tests and the second reviewer's mutation checks (a missing corpus file, a line inserted above a quoted anchor) both exit 1 naming the check | `integration-real-code` | None |
| AC3 | ✅ | Criterion: the count reports covered, uncovered and neither, neither zero. Evidence: the script prints "covered 30, uncovered 48, neither 0 (of 78 model-judged checks)" and fails while neither is above zero; the 78 comes from the check list, not a constant | `integration-real-code` | None |
| AC4 | ⚠️ | Criterion: each case names the check it measures and includes an input the check must fail; a set without one reads uncovered. Evidence: the script recomputes this from the cases, and a guard refuses a "must fail" label on a baseline, clean case, negative control, empty or "none" planted defects, a title or case id line, or another skill's file; a test per bypass found | `integration-real-code` | Whether a case really plants a failing input is a person's judgement, written down in the mapping. The guard is a text check: the second reviewer showed it can be fooled by a careless or motivated mapper. Two reviews failed earlier versions; the final round was not read by a third reviewer |

---

## Source Issue Closure

No source issue.

## Scope Deviations

None. Only the four contract files and the plan changed; no rubric or corpus file was edited (a test hashes the rubrics around a run).

## Process Deviations

Two independent reviews failed the story before it passed (see the review record). The final round was verified by the orchestrating session, not by a third reviewer. The plan file was updated after the fixes.

## Test Plan Coverage

37 story tests pass (the test plan had 12; the fixes added guard, shared-case, manifest and wording tests). Full suite in a disposable clone: 941 files, 2 failed (`check-p3.5-validate-trace` passes alone; `check-pcr-s1-test-runner` missed its own timing threshold by about 2% on a busy machine). All nine pull request checks passed.

## NFR Status

Performance: finishes in about a second (limit 30). Security: no credentials, no network call.

## Follow-ups

- Findings in the rubrics, left unchanged: each names its corpus as `.github/skills/<skill>/corpus/`, which does not exist (the real folder is `skills/<skill>/corpus/`); the definition of ready rubric says its corpus is "to be populated" but six cases exist; the implementation plan rubric contradicts its own test case for IP5.
- 48 checks are uncovered; closing the gaps is for later (writing cases), and running anything against a model is gac-s8.
- "Covered" is not "current" or "passing": gac-s8 will add evaluation results.

## Metrics

Metric 1 (checks shown with a current evaluation): the coverage baseline now exists: 30 of 78 AI-judged checks have a corpus case with a failing input on record; none is yet shown with a current evaluation.
