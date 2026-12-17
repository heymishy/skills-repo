# Definition of Done: Draw the outer and inner loop diagram from the check list (gac-s2)

**PR:** https://github.com/heymishy/skills-repo/pull/1199 | **Merged:** 2026-12-17 (merge commit a7d5dbfc4)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s2.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s2-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s2-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge, with a browser check of the screen and the staging deploy
**Date:** 2026-12-17

**Outcome:** COMPLETE WITH DEVIATIONS

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified` (a browser check of the running page, locally), `production-observed`. Nothing is `production-observed`; staging was deployed but the page was not opened there (it needs a GitHub sign-in).

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: Navigation entry shows both loops, each gate labelled and shaped by kind. Evidence: Browser test and Chrome check on the real list: a "Gates" entry opens the loops; Rule rectangles and AI verdict hexagons | `integration-real-code` and `live-verified` | None |
| AC2 | ✅ | Criterion: Unenforced order is drawn dashed, never solid. Evidence: Tests call the real command line code for each solid line; Chrome check; the verify line is dashed because a hand-written file passes it | `integration-real-code` and `live-verified` | None |
| AC3 | ✅ | Criterion: Under 1,100px a vertical track shows with no sideways scrolling at 390px. Evidence: Chrome check in a 390px frame (the window would not shrink) and the Playwright spec | `integration-real-code` and `live-verified` | Linux screenshot baselines are not committed, so the screenshot tests skip on Linux CI |
| AC4 | ⚠️ | Criterion: Keyboard and screen reader reach every gate in order, with an ordered list. Evidence: Accessible names in pipeline order in Chrome and in the spec; an ordered list is present | `integration-real-code` and `live-verified` | No screen reader or accessibility scanner was run |
| AC5 | ⚠️ | Criterion: One page-view event per view. Evidence: Tests with a recording stand-in for the analytics module | `integration-real-code` | Not observed in a running analytics system |
| AC6 | ✅ | Criterion: More than 8 checks show as a count that opens to a list and closes. Evidence: Chrome check: "34 checks" opens to 34 items and closes | `integration-real-code` and `live-verified` | None |
| AC7 | ✅ | Criterion: Steps with no gate are boxes and not gates. Evidence: Chrome check and tests | `integration-real-code` and `live-verified` | None |
| AC8 | ⚠️ | Criterion: The event carries the signed-in person's identifier. Evidence: Tests with two different people | `integration-real-code` | Not observed in a running analytics system |

---

## Source Issue Closure

No source issue.

## Scope Deviations

Two files beyond the contract, with the owner's approval: `Dockerfile` and `tests/e2e/capability-matrix.json`. The page differs from the approved mock-up (only Review and Definition of ready show an AI verdict; counts come from the list).

## Process Deviations

The builder was briefed with the inner loop skills from the start. Three independent reviews were run; the first two failed it. The implementation review record was written afterwards by the orchestrating session.

## Test Plan Coverage

50 unit and integration tests pass; the browser spec passes 24 of 24 on Windows over two repeats and skips its screenshot checks on Linux. Full suite on the merged code: 939 files, 2 load-related failures that pass alone. All nine checks passed on the pull request; staging deployed and its smoke test and real-staging confirmation passed.

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Diagram within 2 seconds for 100 checks on staging | ⚠️ | Not measured on staging |
| Signed in only, no other tenant's data | ✅ | Tests; signed out the page redirects to the public home page |
| WCAG 2.1 AA | ⚠️ | Keyboard order and names checked; no scanner or screen reader run |
| Page views captured for Metric 4 | ⚠️ | Tests only |

## Follow-ups

- The five-question baseline (Metric 3) has not been taken; the owner accepted the risk of deploying first (decisions.md).
- Linux screenshot baselines are not committed.
- Production promotion is waiting for the owner's approval.
- The page's wording is dense; a newcomer test is needed.

## Metrics

Metric 2 (the diagram matches what actually runs) and Metric 3 (a person who did not build it can understand the view): not yet measured. Metric 4 (people open the view and come back): not yet measured; the page-view event exists.
