# Definition of Done: The gate detail panel (gac-s3)

**PR:** https://github.com/heymishy/skills-repo/pull/1201 | **Merged:** 2026-12-17 (merge commit 7e2a953f1)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s3.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s3-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s3-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge, with a browser check of the running page on a local test server
**Date:** 2026-12-17

**Outcome:** COMPLETE WITH DEVIATIONS

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified` (a browser check of the running page, locally), `production-observed`. Nothing is `production-observed`: the staging deploy was still running when this was written and nobody has looked at it there.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ⚠️ | Criterion: selecting a gate shows what it tests, the platform default, a reliability status and a link to its rule file. Evidence: Chrome check of the definition of ready AI gate shows "What it tests" (19 checks), rule file links, "Not measured" and the old result; tests on the real check list | `integration-real-code` and `live-verified` | "Platform default" is generic wording ("the checks listed here, as the platform ships them") because no editable setting exists yet; tenant values arrive with gac-s10 |
| AC2 | ✅ | Criterion: a link naming a gate opens the view with it selected. Evidence: Chrome check: a diagram link opens the panel, scrolls to it and moves focus in; tests | `integration-real-code` and `live-verified` | None |
| AC3 | ✅ | Criterion: an unknown gate loads with nothing selected and says not found. Evidence: Chrome check with an unknown name, a parent-folder name and a script tag: "Gate not found", nothing echoed, no panel | `integration-real-code` and `live-verified` | None |
| AC4 | ✅ | Criterion: Escape closes the panel and focus returns to the gate. Evidence: Chrome check: the panel closed, the address reset and focus returned to the Review gate link; Playwright spec including the narrow view | `integration-real-code` and `live-verified` | None. No screen reader was used |
| AC5 | ✅ | Criterion: an old experiment result is labelled old, with model and date. Evidence: the definition of ready AI gate shows "Old result, not current: EXP-004-dor-rubric. Models compared: claude-haiku-4-5, claude-sonnet-4-6. Created 2026-05-14", read from the experiment's own file; only completed experiments are used; no figure is quoted | `integration-real-code` and `live-verified` | None |
| AC6 | ⚠️ | Criterion: a gate result shown in the web interface offers a link to the gate. Evidence: the failed definition of ready result carries the link (a page for browsers and added fields in the JSON); tests; Chrome showed the link scrolls to the panel after a fix | `integration-real-code` | The board and approval screens show the same failure as plain text, so the link is not clickable there (those files were outside the contract). A browser test of the failure page itself was not done; unit tests cover it |
| AC7 | ✅ | Criterion: a rule file opens inside the view as plain text with its version. Evidence: Chrome check: the two listed files opened with a SHA-256 version, escaped; 10 other paths (parent folders, encoded, absolute, drive, state file, package.json) all returned 400; signed-out requests are redirected | `integration-real-code` and `live-verified` | Two cited files (`scripts/validate-trace.sh`, `.github/scripts/run-assurance-gate.js`) are excluded from the image by `.dockerignore`; the panel says "not included in this deployment" |

---

## Source Issue Closure

No source issue.

## Scope Deviations

None beyond the contract: the Dockerfile, the capability matrix and `server.js` were named in it.

## Process Deviations

The builder wrote the failure-page change in `journey.js` before its tests, so there was no recorded failing run for it; the tests now cover it. The independent review passed (no HIGH findings) and its two MEDIUM findings were handled: the failure page now uses the shared navigation, and the board relay risk is listed below. The review is not independent of the model. The failure page link did not scroll to the panel; found in the browser check and fixed before the merge.

## Test Plan Coverage

36 story tests and 11 Playwright tests pass. Full suite in a disposable clone: 941 files, 2 failed: `check-p3.5-validate-trace` passes alone; `check-pcr-s1-test-runner` missed its own timing threshold by under 1% (756 ms against 750 ms per file) on a busy machine. All nine pull request checks passed.

## NFR Status

Security: tested with hostile paths and a hostile gate name. Accessibility: panel is a labelled region, Escape and a visible Close link, focus returns; no screen reader or scanner pass. Performance: not measured.

## Follow-ups

- If a caller ever sent a browser Accept header to the board advance relay, the HTML failure page would break its JSON read and lose the detail. No caller does; add a guard when the board gets the link.
- The Dockerfile copies the whole experiments folder (14 MB) although only manifests are read.
- The two cited files missing from the image need a `.dockerignore` change.
- The Escape handler runs on any key press, so Escape inside another control also closes the panel.
- No Linux screenshot baselines.
- The Metric 3 five-question baseline is still not taken (risk accepted).

## Metrics

Metric 1 (checks shown with a current evaluation): every gate shows "Not measured" or an old result labelled old; none is shown as currently measured. Metric 2 (the diagram matches what actually runs): the panel is built only from the check list and the repository.
