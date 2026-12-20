# Implementation review: gac-s10c4b (the gates view with no organisation column, platform faults and the four width layout spec)

**Reviewer:** an independent agent (not the builder), 2026-12-21. **Verdict:** PASS WITH FINDINGS, no HIGH findings. **Scope reviewed:** the diff from master (9e9af6fd8) to the branch head at the time: `src/web-ui/modules/gates-settings.js`, `src/web-ui/routes/gates.js`, `tests/check-gac-s10c4b-gates-states.js`, `tests/e2e/gac-s10c4b-gates-settings-view.spec.js`, and one mechanical edit to T14 of `tests/check-gac-s10c4a-gates-settings.js`.

## Contract checks

- Only the files listed in the contract changed. `server.js`, `playwright.config.js` and `governance/check-list.json` are untouched; no start script was added.
- The spec locates elements only by the hooks (`data-gv="settings"`, `data-gv-row`, `data-gv-value`, `role="alert"`, `div.gv`) and the block level tag names; widths are exactly 320, 767, 768 and 1024; the tolerance is 2; there is no screenshot comparison (H5 enforces all three).
- Every exact string matches the story word for word; the fault sentences are tied to the platform module's constants (H2).
- The mechanical edit to T14 in the gac-s10c4a test file replaces the check that the text `Your organisation` is absent with checks that the heading and the cell label are absent, because the story's own required line (`Your organisation's file is not in force.`) contains those words. It is not weaker for what T14 protects (no organisation column).
- Security: the token canary is absent from every page, error text and decoys do not leak, file text is escaped.

## Findings and what was done

| Severity | Finding | Resolution |
|---|---|---|
| MEDIUM (M1) | A resolver that returned nothing, text or a list gave the lead line `These are the platform's own values.` only, while the notice said `Could not read`. The story (8-M2, AC2b) wants the full not-in-force line. | Fixed in the route (a non-object answer becomes an unreadable result before both the notice and the settings block); new test T7b. Re-run mutation killed. |
| LOW (L1) | No test proved that a product chosen by its address with no repository makes no resolver call (mutation survived). | T3 now also opens a second product with no repository by address and asserts zero calls and the `No repository:` notice. Re-run mutation killed. |
| LOW (L2) | The test mode line was checked as a substring only. | T18 asserts it is a whole line of its own. Re-run mutation killed. |
| LOW (L3) | The builder's own gate on `NODE_ENV` for the test mode line had no test. | New T24b calls the builder directly in test and production. Re-run mutation killed. |
| LOW (L4) | The spec could not tell a 769 from a 770 pixel breakpoint for the hidden labels (equivalent at the sampled widths), and the stacked column headings were never asserted hidden; the exemption for one pixel wide boxes in E7 was wider than needed. | E4 now asserts the column headings are hidden at 768 and shown at 1024 (a mutation that stops hiding them is killed in the browser); the E7 exemption is limited to elements inside `thead`. The 769 against 770 boundary stays an accepted gap (equivalent at 767, 768 and 1024). |
| LOW (L5) | Survivors that are equivalent or harmless: a mode fallback never reached because the resolver always gives a complete settings object; an empty text filter on platform notices the loader cannot produce; escaping of a constant line; a class name no criterion mentions; floors hard coded to 3 (killed by the gac-s10c4a tests). | None needed. |

## Mutations

49 mutations were made one at a time (builder, route and CSS, 14 of them layout changes run in the browser). 38 were killed and 11 survived; 8 of the survivors were equivalent or harmless and the 3 others were findings L1, L2 and L3 (plus the L4 CSS boundary and the heading rule). The tree was clean after every mutation and at the end. After the fixes the builder re-ran the surviving mutations that the new tests target: the test mode gate in the builder (killed by T24b), the route's no repository guard (killed by T3), the trailing full stop on the test mode line (killed by T18 and T24b), the non-object answer (killed by T7b) and the column headings rule (killed by the browser spec, E4).

## Browser spec

Run in a real browser by the reviewer on the unmodified tree: 8 of 8 passed. The 14 layout mutations were killed except the 769 against 770 boundary, which is equivalent at the sampled widths.

## Registry addition after the full suite

The orchestrator's full suite found that `tests/check-lpw-s2-capability-matrix.js` T2h requires every spec under `tests/e2e/` to be listed once with a lane. One entry for `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` was added to `tests/e2e/capability-matrix.json` (capability `diagrams`, lane `extended`, the same as the gates view spec of gac-s2, with a reason saying it passed locally on Windows and is not yet run on Linux or in CI). A mechanical registry addition under the owner's standing instruction; the capability matrix test passes 8 of 8 and the other tests that scan `tests/e2e/` pass.
