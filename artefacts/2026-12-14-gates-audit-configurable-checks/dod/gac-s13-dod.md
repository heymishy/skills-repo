# Definition of Done: declared CI checks shown in the gates view (gac-s13)

**PR:** https://github.com/heymishy/skills-repo/pull/1243 | **Merged:** 2026-12-22 (merge commit f75aeb556)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s13.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s13-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s13-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

`releaseReady` is not set for this story: it was not asked for. The change is display only: an organisation's declared CI (continuous integration) checks, read from the `ciChecks` key of a version 2 rule file, are shown in the gates view as "declared". Nothing declared is ever run, fetched, compared with GitHub, or built into a URL, a command or a path; gac-s14 does the comparison later. The block shows in the states `file` and `no-file` only, and the `Declared guard: <name>` text lines show in state `file` only. No new line is drawn in the diagram: the plain gates body rendered from the merge base and from the branch is byte-identical once `<style>` elements are removed, the SVG (scalable vector graphics) markup is identical, and with guards only text is added.

The outcome is COMPLETE WITH DEVIATIONS because of the contract amendment of 2026-12-22 (a test, T36, was added after the plan), the title-only change to an existing test, tests added after the plan by the builder and the independent reviewer, the one planned manual review that was not run, and the real-route browser cases that cannot show the block (all listed below).

---

## AC Coverage

Layer: the Node story file `tests/check-gac-s13-declared-ci.js` (49 tests) and the browser spec `tests/e2e/gac-s13-declared-ci.spec.js` (8 cases). The AC to test ranges below are those of the test plan; the review record does not regroup them. AC (Acceptance Criterion) 9 is the layout criterion, classified at definition of ready as an automated visual test.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: the block `Declared by your organisation` lists each declared check with name, workflow file, job and description when given, each marked `declared`, with the statement that the platform did not run or check them. Covered by T1 to T6 (T6 goes through the real resolver); the review confirms the module's row wrapping adds the word `declared`. | `integration-real-code` | The `declared` label is added by a regular expression over the shared row markup (low finding L2, accepted) |
| AC2 | ✅ | Criterion: with no declared checks the block says `No continuous integration checks are declared.` Covered by T7 to T10; K2 (added after review) pins that the sentence is absent when checks are declared. | `integration-real-code` | K2 added after the plan |
| AC3 | ✅ | Criterion: a check with a `guards` stage shows `Declared guard: <name>` under that stage and nowhere else; with no `guards` it is only in the block. Covered by T11 to T15; K4 and K5 (added after review) pin control characters, cut length, an empty guard, and a guard naming a missing stage or a prototype key. | `integration-real-code` | K4 and K5 added after the plan |
| AC4 | ✅ | Criterion: rejected declared entries are listed under `Rejected entries` with setting, value and reason, and the block says the rest of the file applies. Covered by T16 to T19. T36 (contract amendment) and R1 pin that a rejected declared check appears once, in the new block; K1 pins composition with gac-s18d's `addedChecks` filter. | `integration-real-code` | The contract amendment of 2026-12-22 added T36 and the `renderRejections` change; R1 and K1 were also added after the plan |
| AC5 | ✅ | Criterion: in any state other than `file` and `no-file` no block and no guard line appears. Covered by T20 to T24. The browser real-route case R1 shows both absent in test mode. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: hostile text in any declared field appears only escaped and no platform gate, check or stage line changes. Covered by T25 to T27; the review confirms block cells and the guard line (cut at 100 characters) are escaped and control characters replaced. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: two organisations each see only their own declared checks and guard lines. Covered by T28 and T29. | `integration-real-code` | None |
| AC8 | ✅ | Criterion: the diagram, the check list and the stage lines other than `Declared guard` lines are byte for byte the same with and without declared checks. Covered by T30 to T32 (T32 runs the earlier gates view, panel and settings test files unchanged); the review also confirmed the plain body is byte-identical to the merge base once `<style>` elements are removed. | `integration-real-code` | None |
| AC9 | ✅ | Criterion: at widths 320, 767, 768 and 1024 pixels with twenty long entries no row overflows the container and the layout follows `DESIGN.md`. Covered by the browser spec cases E1 to E5 (geometry assertions on a constructed page, 2 pixel tolerance), passed in CI. | `integration-real-code` (automated visual test, as classified at definition of ready) | The owner's manual 768 pixel structural review was not run (listed below); the real-route cases run in test mode and cannot show the block (L3) |
| AC10 | ✅ | Criterion: nothing in the markup or text says a declared check passed, failed, is verified or runs on the platform, and `declared` appears on every row. Covered by T33 to T35; H2 and K3 pin the module's imports and heading levels. | `integration-real-code` | H1 to H3 and K3 added after the plan |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Contract amendment of 2026-12-22 (mechanical addition).** `renderRejections` in `src/web-ui/modules/gates-settings.js` drops only `ciChecks` and `ciChecks[` rejections (not `ciChecksX`), so a rejected declared check appears once, in the new block, not twice. The addition and its test T36 were decided by an independent reviewer under the owner's standing delegation for small mechanical additions, and recorded in `decisions.md`. The signed-off story, its criteria, the test plan and the sign-off text are unchanged. The rule composes with gac-s18d's `addedChecks` filter.
2. **One title-only change to an existing test.** gac-s18d's T21 (in `tests/check-gac-s18d-org-checks-view.js`) said a `ciChecks` rejection stays in the old list; its title now says it appears once, in the declared block. The contract directs this. No assertion changed; the file still passes 51 of 51.
3. **Tests added after the plan.** The plan listed T1 to T36 in its text (T36 from the amendment). The builder added R1, R2, H1 to H3, C1 and C2, and the independent reviewer added K1 to K6 after seven mutations survived.
4. **The label `declared` is added by wrapping the shared row's name cell** with a regular expression over the shared markup (the shared row renderer was not edited). The coupling is accepted (L2); T2 and T35 would catch a change.
5. **Real-route browser cases can only show the block absent** (L3, accepted): they run in test mode where the resolver answers "not read". They exist to exercise the handler for the coverage ratchet; the rows themselves are covered by the Node and geometry tests.

## Test Plan Coverage

**Tests from plan implemented:** the plan's Node tests T1 to T36 (36) and browser cases E1 to E5 (5) were built.

**How the counts are made:** the Node file has 49 tests: 36 plan tests (T1 to T36), 7 builder extras (R1, R2, H1, H2, H3, C1, C2) which together make the 43 built by the builder, and 6 added by the independent reviewer (K1 to K6). The browser spec has 8 cases: 5 geometry cases (E1 to E5) and 3 real-route cases (R1 to R3 in that spec, a separate numbering from the Node file's R1 and R2). `testPlan.totalTests` should be set to the built count; 49 counts the Node tests, and with the 8 browser cases the total is 57.

**Tests passing:** 49 of 49 Node tests (0.6 seconds alone) and 8 of 8 browser cases (13.4 seconds, test mode) per the review record; all nine PR checks passed on pull request 1243 (checked with `gh pr checks 1243`): Core browser tests, Cross-tenant isolation spec (20x repeat), Lint, typecheck, test, build, Playwright E2E smoke tests, Run assurance gate, Scenario A E2E (staging), Scenario B E2E (staging), Validate traceability chain, and Watermark gate.

**Red-first:** 43 Node tests were written first: 12 passed (controls), 31 failed; the browser spec 4 passed, 4 failed.
**Independent review:** PASS WITH FINDINGS (separate agent), no high or medium finding, three low findings: L1 fixed (seven survivors closed by K1 to K6), L2 and L3 accepted.
**Mutations:** 42 run including one no-op control. Seven real survivors of the builder's tests (the old list keeping `addedChecks` rejections, the old list dropping other settings, the guard map as a plain object, the none-declared sentence always shown, heading levels h2 and h5, guard control characters, cut length and an empty guard, and the shared row CSS missing from the module CSS) were all killed by K1 to K6; only the control survives.
**Linux check (WSL, node 20, branch merged with current master):** gac-s13 49, gac-s18d 51, gac-s11a 72, gates view 50, gates settings 53, gac-s5b 38, capability matrix 8, check list 56, gate list OK.
**Full suite in a disposable clone merged with master:** 979 files, 3 failed: `check-pcr-s1-test-runner`, `check-rb-s3-harness-agnostic-instructions` and `check-p3.5-validate-trace` (known load-related timing tests, none in this story's files).

**Not run, and who must run them:**
- A real organisation file on a real repository: the owner (or whoever holds the first real file); only fixtures and the real resolver on text were used.
- The coverage ratchet beyond what the PR checks ran: it is a CI job; no separate result was seen here.
- A Linux browser run beyond CI: CI ran the browser specs; no further run.
- The owner's manual 768 pixel structural review: the owner, using `reference/manual-768-pixel-review-checklist.md`.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Performance: no new read | ✅ | The block reads only the already returned `ciChecks`; the module requires only `escHtml` and the shared rows module (review grep for fetch, http, child_process, fs, adapters finds nothing; H2). |
| Security: escaped, tenant isolation, no value logged | ✅ | AC6 (T25 to T27, including a console spy), AC7 (T28 and T29), control characters replaced and cut (K4); the design token check passes on the three changed source files. |
| Accessibility: the label is text, not colour alone | ✅ | The word `declared` is on every row (T2, T35); `h3` and `h4` headings (K3); shared table with `th scope`; one 768 pixel breakpoint. A manual 768 pixel review is still open (above). |
| Audit: none identified | ✅ | None required by the story. |

## Metric Signals

No metric signal is recorded for this story. It adds the third layer of checks to the gates view (Metric 2, the diagram matches what actually runs; Metric 5, tenants use the configurability) but nothing was measured here, and no tenant has yet declared a check on a real repository.

## Follow-ups

- Open owner item: the manual 768 pixel review (see above).
- gac-s14 compares the declared checks with what GitHub reports; until then nothing declared is verified.
- Low findings L2 (label depends on shared row markup) and L3 (real-route cases show only the absent block) stay accepted and open as notes, not fixed.
