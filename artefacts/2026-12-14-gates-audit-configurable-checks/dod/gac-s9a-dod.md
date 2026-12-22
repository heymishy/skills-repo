# Definition of Done: the gate panel shows each AI check's reliability and whether people have checked the judge (gac-s9a)

**PR:** https://github.com/heymishy/skills-repo/pull/1237 | **Merged:** 2026-12-22 (03:17:50 UTC, merge commit 3a1371e54)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s9a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s9a-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s9a-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

The deviations are: tests were added after the plan (15 reviewer Node tests R1 to R15, two reviewer browser tests E7 at 1280 pixels and E8, and the real-server browser case that also carries the name E7), the owner changed the labels-file behaviour during review, and three planned verifications were not run (real results, the owner's manual 768 pixel review, a screen reader pass). Every acceptance criterion (AC, a numbered condition in the story) has a passing assertion. `releaseReady` is not set for this story: it was not asked for.

The story adds evidence to the gate panel: for each AI check criterion the panel shows the detection rate, pass mark, runs, model and date of the latest evaluation result, says whether the judge has been checked against people, marks old results, and keeps exactly `Not measured` (with its existing text) when a gate has no results. No model is called, there is no network use and no key is needed. The live panel still reads exactly `Not measured` for every gate, because the committed `governance/eval-results.jsonl` and `governance/judge-labels.jsonl` are both empty: the independent reviewer rendered all 9 real gates with the old panel (loaded from master) and the new panel and the output was identical apart from the style block.

---

## AC Coverage

Layer: the Node story file `tests/check-gac-s9a-gate-reliability.js` (35 tests, plain assertions) and the Playwright browser spec `tests/e2e/gac-s9a-gate-reliability.spec.js` (10 cases). Test numbers below are taken from the independent review's own criterion-to-test list; where it names a range, the range is given.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: a current result row shows detection rate with counts, the share of good inputs wrongly failed, pass mark, run count, model, judge model and date as stored. Passes (T1, T2 and reviewer R7, which pins the rounding and a null rate). | `integration-real-code` | R7 added after the plan |
| AC2 | ✅ | Criterion: with no agreement record the judge figure carries `not checked against people`; with one the row shows agreement, sample size, number of skills, labeller names and date and still says the figure is the judge's own score. Passes (T3, T4 and reviewer R2, R4, R14). | `integration-real-code` | R2 (agreement matched by refresh, latest wins), R4 and R14 (self-contradicting or incomplete agreement lines) added after the plan; the medium review finding was about this criterion and is fixed |
| AC3 | ✅ | Criterion: results older than 90 days, or with a different model or hash, read `Old result, not current` and the gate `Uncovered`; a current result reads `Current result` and the gate `Measured`. Passes (T5, T6, T7 and reviewer R1, R5, R11; boundaries tested at day 90 and day 91, model equal, different and missing, and each hash alone). | `integration-real-code` | R1, R5 and R11 added after the plan |
| AC4 | ✅ | Criterion: criteria with no result read `Not run yet`, `Not run: <reason>` or `Uncovered: no test case with a failing input`; a gate with no result keeps exactly `Not measured` with the existing text and the gac-s3 tests pass unchanged. Passes (T8, T9, T15b, and reviewer R6). The gac-s3 panel test (36) and its browser spec still pass. | `integration-real-code` | R6 (not-run reasons come from the latest refresh only) added after the plan |
| AC5 | ✅ | Criterion: a missing store, unreadable lines and markup in stored values give a 200 status, escaped text, values cut at 200 characters with `...`, and one notice counting the unreadable lines; a missing results file reads `The evaluation results could not be read`. Passes (T10, T11, T12 and reviewer R3, R9, R10, R12, R13, R15). | `integration-real-code` | Owner decision during review (2026-12-22): a missing `judge-labels.jsonl` means no agreements (figures read `not checked against people`) while a missing results file keeps the could-not-be-read notice; R12 pins it. The review's low finding on counts inside a rate not being cut is fixed (R9). R3, R9, R10, R12, R13 and R15 added after the plan |
| AC6 | ✅ | Criterion: no model call, no refresh, no output file opened, stored rates shown as stored, and under 200 milliseconds added with 2,000 stored lines. Passes (T2, T13, T13b, T14; the module requires only the read-only `eval-store.js` from the enforcement side). | `integration-real-code` | None |
| AC7 | ✅ | Criterion (layout): a table with its caption at 1024 pixels, and stacked blocks with equal left edges at 768, 767 and 320. Passes in the browser spec (E1, E2 and E3 as three cases at 768, 767 and 320), plus reviewer E7 at 1280 pixels (three columns, table in its own full-width block) and E8 (per-cell labels hidden above 768 and shown at or below). Classified as an automated visual regression test at definition of ready. | `e2e-browser` | E7 and E8 added after the plan. Run on Windows only; the Linux or CI browser run is named under Not run |
| AC8 | ✅ | Criterion (layout): no sideways scroll at 1024, 768 and 767, the panel container not overflowing at 320, and no block-level element in the panel overflowing, with a 200-character unbroken model name. Passes (E4, E5). | `e2e-browser` | None |
| AC9 | ✅ | Criterion: a rule gate's panel is unchanged and the old experiment list is unchanged and still labelled `Old result, not current`. Passes (T17, and the identical-output check over all 9 real gates). The one mutant that makes rule gates read evidence is equivalent (a rule gate has no evaluations). | `integration-real-code` | None |
| AC10 | ✅ | Criterion: the table has a caption, `th scope="col"` headers, a `th scope="row"` per criterion and every status as a word. Passes (T18, E6; removing the caption or either scope was killed). | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Tests added after the plan.** The plan had 18 Node tests (T1 to T18, with T15 and T16 as integration tests), 6 browser tests E1 to E6 and two non-functional checks N1 and N2. The builder delivered 19 Node tests (T15b added) and 7 browser tests; the independent review added 15 Node tests R1 to R15 and two browser tests (E7 at 1280 pixels, E8 for per-cell labels), and the owner's labels-file decision added tests red first. The built result is 35 Node tests and 10 browser cases (the browser spec lists 10: E1, E2/E3 at three widths, E4, E5, E6, E7 at 1280, E8, and a real-server case that is also named E7).
2. **Owner decision on this pull request (2026-12-22).** A missing labels file means no agreements, instead of the builder's fail-closed reading that hid valid results. The review had raised it as a low finding (L2) with this alternative.
3. **Layout calls by the builder, to be confirmed in the owner's manual review (verification script scenario 7):** the evaluation table sits in its own full-width block after the three columns, and the panel grid CSS changed from `1fr` to `minmax(0,1fr)` with `min-width:0` on the panel children. The reviewer found both consistent with DESIGN.md.
4. **The real gates page is exercised by one browser case (E7, real server).** It opens the real gates page on the real server with the real, empty files so the evidence code runs in the server process (the browser suite's coverage ratchet failed gac-s11a for the same reason), but it cannot show the table through the real server because the live files are empty; table geometry is tested on a fixture page.
5. **A capability-matrix conflict.** The first pull request run needed master merged in for a conflict in `tests/e2e/capability-matrix.json`; the story's spec is listed once there.

## Test Plan Coverage

**Tests from plan implemented:** 18 Node tests and 6 browser tests were planned; 35 Node tests and 10 browser cases are built (45 in all).
**Tests passing:** 35 of 35 Node tests, run alone on master after the merge for this record. The 10 browser cases are counted from the Playwright listing of the spec on master; the pull request body reports the browser spec passing and the browser checks on the pull request passed (see below). The count of 45 is Node file plus browser cases.
**Red-first:** Node file 1 passed and 18 failed before the code; browser spec 5 failed and 2 passed. The labels-file change was also made red first (33 passed, 2 failed, then green).
**Independent review (separate agent):** PASS WITH FINDINGS, no high finding. One medium finding fixed: the labels parser showed `Checked against people` for a self-contradicting agreement line; `agreementIsConsistent` now skips and counts such lines and the row reads `not checked against people`. One low finding fixed: counts inside a rate were not cut at 200 characters. Accepted low findings: a future-dated result counts as current; below 769 pixels the table cells become `display:block`, which drops table semantics for some screen readers; a partial last line in the labels file counts as unreadable where the results store ignores it. The owner's question on a missing labels file was settled (see Scope Deviations).
**Mutations:** 82 mutations ran. 32 survived the builder's tests and were killed by the 15 added Node tests R1 to R15 and the two added browser tests. Five equivalent mutants remain (M40, P01, C02, C03, C05).
**Linux check (WSL, Node 20, branch merged with current master):** gac-s9a 35, gate panel 36, gac-s9b 27, gac-s8a 34, capability matrix 8, check list 56, gate list OK. The browser spec was not run on Linux by the builder or reviewer.
**Full suite in a disposable clone merged with master:** 973 files, 1 failed: `check-pcr-s1-test-runner` (a known load-related timing test).
**Pull request checks (`gh pr checks 1237`):** all nine listed checks passed: Core browser tests, Cross-tenant isolation spec (20x repeat), Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A E2E (staging), Scenario B E2E (staging), Validate traceability chain, Watermark gate (eval regression detection).

**Not run, and who must run it:**
- Real results: the live results and labels files are empty, so no real figure has been shown; all figures come from made-up files. The owner (engineering lead) sees real figures only after a first real evaluation refresh.
- The owner's manual 768 pixel structural review (verification script scenario 7), which also confirms the table placement and the grid CSS change. Owner.
- A screen reader pass over the table, particularly below 769 pixels. Owner.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Performance: under 200 milliseconds added with 2,000 stored lines | ✅ | AC6: T14, measured far below the bound (Node 2.1 s total for the whole file). |
| Security: escaped text, bounded lengths, no tenant data, no output text, no network, no model call | ✅ | AC5 and AC6: every stored value escaped and cut; the module's inputs are the repository root, the platform-wide files and the clock; only `eval-store.js` is required from the enforcement side (T13b). |
| Accessibility: table with caption and headers, status in words | ✅ with a caveat | AC10: caption, `scope` attributes and word statuses are asserted. Table semantics are dropped below 769 pixels for some screen readers (accepted low finding); the screen reader pass is not run. |
| Audit: what is shown is what is stored, with its date and model | ✅ | AC1 and AC6: stored rates shown as stored; a rate that disagrees with its counts shows the stored rate. |
| Design tokens | ✅ | `scripts/check-design-tokens.js --base origin/master` passed on the three changed source files (per the review record). |

## Metric Signals

No metric value is recorded by this story: no real results exist yet, so Metric 3 (a person who did not build it can understand the view) and Meta Metric 1 (the judge's scores can be cited) cannot yet be read from the panel.

## Follow-ups

- The currency rule lives partly in `src/web-ui/modules/gates-evidence.js` (the 90-day and model parts) and partly in `src/enforcement/eval-store.js` (the two-hash half); a small follow-up could move it into one place.
- Open owner items: the manual 768 pixel review and the screen reader pass above.
