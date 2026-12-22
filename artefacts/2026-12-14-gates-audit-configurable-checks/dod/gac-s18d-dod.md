# Definition of Done: an organisation's added checks in the gates view (gac-s18d)

**PR:** https://github.com/heymishy/skills-repo/pull/1241 | **Merged:** 2026-12-22 06:05 UTC (merge commit 7919efcd7)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18d.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18d-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s18d-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

`releaseReady` is not set for this story: it was not asked for. The deviations are: the owner amended the signed-off story during the build (one fixed sentence added), the built test count differs from the plan (44 built against 34 planned, plus 7 added by the independent review), several planned verifications could not be run (listed under Test Plan Coverage), and the real-route browser cases can only show the block absent. No acceptance criterion is unmet.

The story shows an organisation's added checks in the gates view as `org-check:<name>`, each marked `organisation's check`, in a new block `Your organisation's checks` (module `src/web-ui/modules/gates-org-checks.js`), and moves rejected added checks out of the settings block's own `Rejected` list so each appears once.

---

## AC Coverage

Layer: the Node story file `tests/check-gac-s18d-org-checks-view.js` (51 tests as merged: 44 built plus K1 to K7 added by the independent review) and the browser spec `tests/e2e/gac-s18d-org-checks.spec.js` (8 cases). Test numbers below are the plan's own groupings (the plan maps a range to each criterion); where the review names a finer test it is given. I did not establish a finer mapping than that.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: with state `file` and added checks, the block headed `Your organisation's checks` lists each check with id, stage, check type in words, text, mode and message (`no message` when none or empty), each row carrying `organisation's check`, the hash in force, the sentence that checks are judged when a stage is confirmed on the web, and the fixed sentence about a check marked "not judged". Passes (T1 to T10 and T9a; K5 pins the hash line, K1 the block order). | `integration-real-code` | Amended by the owner on 2026-12-22 after sign-off: the sentence `A check marked "not judged" did not run when the stage was confirmed, and it does not block, even if its mode is block.` was added to this criterion and tested by T9a (see Scope Deviations) |
| AC2 | ✅ | Criterion: state `file` with no added checks (including a version 1 file) shows `Your organisation has added no checks.` and no table. Passes (T11, T12). | `integration-real-code` | None |
| AC3 | ✅ | Criterion: no block in any other state (no file, no repository, unreadable, malformed, test mode, no resolver answer). Passes (T13 to T16; K2 and K3 pin the state and settings checks). | `integration-real-code` | None |
| AC4 | ✅ | Criterion: rejections whose setting starts with `addedChecks` are listed once, under `Rejected entries` in this block, with setting, value given and reason; the block says the rest of the file applies; other settings and `ciChecks` stay in the old list. Passes (T17 to T22). | `integration-real-code` | None |
| AC5 | ✅ | Criterion: a name that looks like a platform check, or untrusted text in any field, appears only as escaped text in this block; no platform entry changes. Passes (T23 to T28; K4 and K6 pin non-text and non-object input; T26 pins a name that cannot build an id). | `integration-real-code` | None |
| AC6 | ✅ | Criterion: two organisations each see only their own added checks. Passes (T29, T30, using the real reader and resolver with only the repository reader doubled). | `integration-real-code` | None |
| AC7 | ✅ | Criterion: at 320, 767, 768 and 1024 pixels with ten long entries no row overflows and the layout follows `DESIGN.md`. Passes in the browser spec (E1 to E5, geometry; the review names E2 to E5 as passing) and the Node test C1 (one 768 pixel breakpoint). Classified at definition of ready as an automated visual test. | `integration-real-code` (geometry in a real browser on Windows) | The spec serves the real block through a route stub; the owner's manual 768 pixel review was not run (see Test Plan Coverage) |
| AC8 | ✅ | Criterion: the diagram, stage list and check list, and the settings block outside the new block and the filtered rejection list, are byte for byte the same with and without added checks. Passes (T31 to T34; hygiene H6 and the diff stat show `gates-check-rows.js`, `src/enforcement/*` and `governance/check-list.json` not edited). | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Owner amendment of the signed-off story, 2026-12-22.** The signed-off story had no sentence for a check that could not be judged, although the owner had confirmed that such a check never blocks, even in block mode. The build stopped to ask and the owner chose to add their proposed sentence (decisions.md, entry `gac-s18d gains one fixed sentence about checks that were not judged`). The sentence `A check marked "not judged" did not run when the stage was confirmed, and it does not block, even if its mode is block.` was added to AC1, the DoR contract, the test plan (new test T9a) and the DoR's fixed sentences in the builder's first commit (3f0d3652c), with an appended "Owner amendment 2026-12-22" paragraph in the DoR. The independent review diffed that commit line by line: it changes exactly five places, the `Proceed` and `Signed off by` lines and all other signed-off text are byte-identical, and the sentence matches decisions.md exactly.
2. **Builder deviation: the label is added by a regular expression.** The shared row renderer (`gates-check-rows.js`, from gac-s11a) has a `prefix` option but none that adds the `organisation's check` label, and the contract forbids editing it. The module therefore calls the shared renderer and adds the label span by a regular expression over the shared markup (`<tr data-gcr-row><th scope="row">`). No row logic is copied. It is coupled to that markup: T6 and T7 fail loudly if it changes (review finding L2, accepted; a future shared `label` option would remove the coupling).
3. **Tests: 44 built against 34 planned, plus 7 added after the plan.** The plan's numbered list is 34 criterion tests plus T9a, N1 and H1 to H6 and so on; the builder's file has 44 (including R1, R2 and C1, which the plan did not list as such). The independent review then added K1 to K7 (seven tests) after 14 mutations survived the builder's tests; the file now has 51.
4. **Edits outside the new module, all listed in the contract:** in `gates-settings.js` one require, `ORG_CHECKS_CSS` in `SETTINGS_CSS`, the `renderRejections` filter and one call in `buildSettingsView`; one entry in `tests/e2e/capability-matrix.json`.

## Test Plan Coverage

**Tests from plan implemented:** 34 planned numbered tests (plus the browser cases E1 to E5 and hygiene H1 to H6); 44 built in the Node file; 7 more added by the review (K1 to K7); 51 Node tests in total, plus the browser spec of 8 cases (5 geometry cases, 3 real-route cases). How counted: Node count is the file's own summary line, which I re-ran on master after the merge (`51 passed, 0 failed`); the browser count is from the review record and the pull request body (8 passed); I did not re-run the browser spec. Node plus browser is 59.
**Tests passing:** 51 of 51 Node tests (2.8 s on master after the merge); 8 of 8 browser cases (as recorded by the review and the pull request, on Windows).

**Red-first:** before the build the Node file ran 44 tests, 15 passed (controls) and 29 failed; the browser spec 2 passed and 6 failed.
**Independent review:** PASS WITH FINDINGS (`review/gac-s18d-implementation-review.md`), written by an agent other than the builder; no high or medium finding. Four low findings: L1 fixed (14 surviving mutations killed by K1 to K7); L2 accepted (label added by a regex over shared markup); L3 accepted (the real-route browser cases run in test mode, where the resolver answers not-read, so they can only show the block absent and exercise `buildSettingsView` and the early return of `renderOrgChecks`; the rows are covered by the Node tests and the geometry cases; the shared table has no caption, the heading above it names it and every header cell has a scope); L4 accepted (Q4 of the DoR still says the listed sentences are "not yet seen by the owner", which is untrue of the owner's own sentence; the appended amendment paragraph covers it).
**Mutations:** 57 applied; 14 survived the builder's tests and were killed by K1 to K7; two equivalent mutants remain (label text and heading text left unescaped: constant text, no test can tell).
**Linux check:** WSL, node 20, on the branch merged with current master: gac-s18d 51, gac-s11a 72, gates view 50, gates settings 53, gates states 37, capability matrix 8, check list 56, gate list OK.
**Full suite in a disposable clone merged with master:** 977 files, 3 failed: `check-pcr-s1-test-runner`, `check-p3.5-validate-trace`, `check-rb-s3-harness-agnostic-instructions` (known load-related timing tests; none in this story's files).
**CI on the pull request (`gh pr checks 1241`):** all nine checks passed: Core browser tests, Cross-tenant isolation spec (20x repeat), Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A E2E (staging), Scenario B E2E (staging), Validate traceability chain, Watermark gate.

**Not run (and by whom):**
- A real organisation file on a real repository (test mode and doubled readers only): the owner, when a real organisation file exists.
- The coverage ratchet beyond the PR checks: not run by the reviewer or builder; the server-process coverage of the rows branch is likely not counted, since the real-route browser cases only reach the early return. The owner should check the ratchet figure on master.
- A Linux browser run beyond CI: the browser spec was run on Windows only locally; the capability matrix entry says so; the CI Playwright checks passed.
- The owner's manual 768 pixel review of the block: the owner.

**Open items:** review findings L2, L3 and L4 are accepted but open as follow-ups (a shared `label` option in `gates-check-rows.js` would remove L2; a real-organisation browser case would remove L3; the DoR's Q4 wording, L4). The shared table has no caption.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Performance: none identified | ✅ | Pure rendering of an object already in memory; the Node file runs in under 3 s. |
| Security: escaped; tenant isolation tested | ✅ | AC5 (T23 to T28, K5: names, text, messages, rejection settings and values and the hash are stripped, cut and escaped) and AC6 (T29, T30); the cross-tenant isolation check passed in CI. |
| Accessibility: WCAG 2.1 AA (Web Content Accessibility Guidelines); label is text; header cells with `scope` | ✅ with a note | N1 (heading levels do not skip, `th scope` on every header cell, label and mode are words) passes; the table has no caption (heading names it); no screen reader or manual review was run. |
| Audit: the hash in force is shown | ✅ | T8 and K5. |
| Design system (`DESIGN.md`, 768 pixel rule, tokens only) | ✅ | H1 (`scripts/check-design-tokens.js` with `--base origin/master`) and C1 pass; geometry at four widths passes. |

## Metric Signals

Metric 5 (tenants use the configurability) and Metric 2 (the diagram matches what actually runs) are the linked metrics. No measured value has been recorded yet for either from this story; the view only makes the organisation's checks visible, and no real organisation file has been read through it.

## Follow-ups

- Gac-s20 (recorded results lists) is to show an `org-check:` row with the same words, a one line amendment to that story when it is built.
- Gac-s13 takes the rejections of `ciChecks`, which this story deliberately leaves in the old list.
