# Definition of Done: Show the gates view when there is no organisation column, when a platform file is faulty, and at four widths (gac-s10c4b)

**PR:** https://github.com/heymishy/skills-repo/pull/1220 | **Merged:** 2026-12-21 (merge commit 328738d4b)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c4b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c4b-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10c4b-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-21

**Outcome:** COMPLETE WITH DEVIATIONS

**RELEASE RECORD (read first): `releaseReady` is recorded as `true` for this story, together with gac-s10b2b1, gac-s10b2b2 and gac-s10c4a.** Approval: Hamish King, as engineering lead, 2026-12-21. Given in conversation as "Yes please" to "may I set releaseReady to true for the four paired stories together: gac-s10b2b1, gac-s10b2b2, gac-s10c4a and gac-s10c4b?". Basis: tests and independent reviews for all four stories; the staging pass covering gac-s10b2b1, gac-s10b2b2 and gac-s10c4a (decisions.md entry "Staging pass for the second build group's visible stories", commit fadf80935); and, for this story, the layout spec passing in the real CI on Linux. Accepted remainder: the owner's own manual 768 pixel structural review (verification scenario 14) is still pending; the lines specific to this story (the platform-only lead lines for the malformed and unreadable states, the test mode line, the platform fault block), the timeout notice and the ten second memory have not been seen on staging; a private repository and an organisation approval or single sign-on restriction are untested. The flag is a record only: no promotion was approved.

---

## AC Coverage

Layers: AC1 to AC7 are asserted by the plain Node story file `tests/check-gac-s10c4b-gates-states.js` (37 assertions). AC8 to AC12 are asserted by the browser spec `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` (8 cases, E1 to E8, counted separately from the 37 assertions).

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: with no rule file or no connected repository the view shows the table of seven rows with the platform value of each, the line `These are the platform's own values.`, the notice of gac-s10b2b1, and no empty organisation column. Passes in the story file. | `integration-real-code` | None |
| AC1b | ✅ | Criterion: a tenant with no product that has a connected repository shows the platform values only and the `No repository:` notice, with no resolver call. Passes in the story file. | `integration-real-code` | None |
| AC2 | ✅ | Criterion: unreadable and malformed states show the platform values only, the line `These are the platform's own values. Your organisation's file is not in force.`, the notice, and no note, rejections or organisation value. Passes in the story file. | `integration-real-code` | None |
| AC2b | ✅ | Criterion: a throwing resolver and an unknown-state resolver give status 200 with the platform values, the not-in-force line and no organisation value or `In force:` label. Passes; the page stays 200. | `integration-real-code` | None |
| AC3 | ✅ | Criterion: no state with no organisation column shows `In force: your organisation`, while the `file` state control does. Passes in the story file. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: a corrupt `governance/platform-floors.json` (not valid JSON or a value below 3) shows the exact floors `Platform fault` sentence. Passes; the platform directory and caches are restored after each case. | `integration-real-code` | None |
| AC5 | ✅ | Criterion: a corrupt `governance/check-modes.json` (not valid JSON or a stage mode missing) shows the exact modes `Platform fault` sentence. Passes. | `integration-real-code` | None |
| AC5b | ✅ | Criterion: with the corrupt modes file and a `no-file` state, every stage mode in the Platform column shows `block`. Passes. | `integration-real-code` | None |
| AC5c | ✅ | Criterion: a corrupt platform file with a usable state shows the fault as a `role="alert"` block as well as the settings table, exactly once in every state. Passes. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: with `NODE_ENV=test` and no wired reader the page shows the platform values, the line `These are the platform's own values.` and `Rule files are not read in test mode`, and a wired reader double shows the organisation column. Passes; the test mode line shows only when `NODE_ENV` is test. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: with `NODE_ENV=test` and a reader double serving the raised fixture, the Your organisation column reads 4 and 4 and the Platform column reads 3 and 3 in the same page. Passes using the real resolver. | `integration-real-code` | None |
| AC8 | ✅ | Criterion: the visual spec renders the real page body with no server change at widths 320, 767, 768 and 1024 and asserts AC9 to AC12 at each. All 8 cases passed in a real browser on Windows locally and again in the real CI job `Playwright E2E smoke tests` on Linux using the repository's own configuration (306 tests passing in that job). | `e2e-browser` | None |
| AC9 | ✅ | Criterion: at 1024 pixels the top edges of the platform and organisation values of one setting differ by at most 2 pixels. Passes in the spec, locally and in CI. | `e2e-browser` | None |
| AC10 | ✅ | Criterion: at 768, 767 and 320 pixels the second value's top is at least the first value's bottom and the left edges differ by at most 2 pixels. Passes in the spec, locally and in CI. | `e2e-browser` | None |
| AC11 | ✅ | Criterion: no horizontal overflow of the document and body at 1024, 768 and 767 pixels, and at 320 pixels the same for the settings block container and each notice block only. Passes in the spec, locally and in CI. | `e2e-browser` | None |
| AC12 | ✅ | Criterion: at all four widths no block level element inside the settings block and the notice blocks has `scrollWidth` greater than `clientWidth`. Passes in the spec, locally and in CI. | `e2e-browser` | Accepted gap: the hidden-label breakpoint at 769 versus 770 pixels cannot be told apart at the four sampled widths |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Two mechanical edits outside the contract, no assertion weakened, both accepted under the owner's standing delegation.** (a) `tests/check-gac-s10c4a-gates-settings.js` T14: one assertion now checks `>Your organisation<` and `Your organisation:` instead of the bare text, because this story's own line contains `Your organisation's file`. (b) A new entry in `tests/e2e/capability-matrix.json` for the new spec (see the miss below).
2. **A real miss found by the full suite and fixed:** `tests/check-lpw-s2-capability-matrix.js` requires every browser spec to be listed once, with a lane, in `tests/e2e/capability-matrix.json`. The new spec was not listed. It was fixed in commit 696276eab (entry: capability diagrams, lane extended, copying the gac-s2 gates view spec). Lesson for later stories: a new browser spec must be added to the capability matrix.
3. **Spec flaw fixed during the red-first run:** case E7 failed for a reason in the spec, not the code, and was corrected.
4. **Test count.** The story file has 37 assertions; the spec's 8 cases are counted separately.

## Test Plan Coverage

**Tests from plan implemented:** 37 plain Node assertions plus 8 browser cases.
**Tests passing in CI:** 37 / 37 and 8 / 8, and all PR checks passed (including Scenario A and B, Core browser tests, and Playwright E2E smoke tests).

**Red-first:** before any source edit the plain Node file ran 23 passed, 12 failed and the spec 7 of 8 passed.
**Independent review:** PASS WITH FINDINGS, no high finding. 49 mutations were tried: 38 killed, 8 survived harmlessly, and 3 real findings were fixed (T7b, T3, and T18 with T24b) and re-run.
**Orchestrator checks:** tests run on Linux (WSL) merged with current master all passed. Full suite in a clone: 960 files, 2 failed: the known timing test `check-pcr-s1-test-runner` and `tests/check-lpw-s2-capability-matrix.js` (the real miss above, fixed in 696276eab).
**Re-run on merged master (this DoD, Windows, with the repository's `node_modules`):** `tests/check-gac-s10c4b-gates-states.js` 37 passed, 0 failed (1.2 seconds); `tests/check-gac-s10c4a-gates-settings.js` 53 passed, 0 failed; `tests/check-lpw-s2-capability-matrix.js` 8 passed, 0 failed; `tests/check-gac-s1-check-list.js` 56 passed, 0 failed; `scripts/check-gate-list.js` OK, 124 entries match the sources.

**Gaps (tests not implemented):** None. Gaps in evidence: (1) the hidden-label breakpoint (769 versus 770 pixels) cannot be distinguished at the sampled widths: an accepted gap; (2) the owner's 768 pixel structural review (verification scenario 14) is pending; (3) this story's own lines have not been seen on staging.

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Security: escaped output, tenant isolation, no token or file text in the page | ✅ | Escaped plain text; checked in the story file |
| Accessibility: notices are `role="alert"` blocks with their words; no colour-only state | ✅ | AC5c passes; layout seen in a real browser in the spec |
| Performance: no addition beyond gac-s10c4a | ✅ | N3: one resolver call, at most one hash query and one platform read per page |
| Audit | Not applicable: display only | |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Metric 2 (the diagram matches what actually runs) | ✅ | After release | The view now states what is and is not in force in every state |
| Metric 3 (a person who did not build it can understand the view) | ✅ | After release | Plain lead lines, no empty column |
| Metric 5 (tenants use the configurability) | ✅ | After release | Organisations with no usable file see clearly that it is not in force |

---

## Outcome

**COMPLETE WITH DEVIATIONS**

All 16 acceptance criteria are satisfied against the merged code, the 37 assertions and the 8 browser cases, which also ran in the real CI on Linux. The deviations are two mechanical edits outside the contract, the capability-matrix miss (fixed), and one accepted evidence gap.

**Follow-up actions:**
1. Owner to do the 768 pixel structural review (verification scenario 14), which also covers gac-s10c4a and gac-s10b2b1.
2. Check the lines specific to this story on staging (platform-only lead lines for malformed and unreadable, test mode line, platform fault block), plus the timeout notice and the ten second memory.
3. A private repository and an organisation approval or single sign-on restriction remain untested.

---

## DoD Observations

1. The harness did not move the story's `stage` on the `gate-advance` to `definition-of-done` (the ninth time); a separate `node bin/skills advance ... stage=definition-of-done` is needed. /improve candidate.
2. A new browser spec must be listed in `tests/e2e/capability-matrix.json`; the build brief should say so.
