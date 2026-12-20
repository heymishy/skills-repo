# Definition of Done: Show the rule file read states, product selector and refresh control on the gates view (gac-s10b2b1)

**PR:** https://github.com/heymishy/skills-repo/pull/1215 | **Merged:** 2026-12-20 (merge commit ae4c6456e8a5d0e8c4988f2e1037404476e3c2f3)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b2b1.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b2b1-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10b2b1-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md` (every section of that template is present below)
**Date:** 2026-12-21

**Outcome:** COMPLETE WITH DEVIATIONS

**RELEASE RULE (read first): `releaseReady` is recorded as `false` for this story.** Two reasons. First, it is released as a pair with gac-s10b2b2 (the live read time limit and the refusal link); without that time limit a reader that never answers would hold this view, and gac-s10c4a and gac-s10c4b are released with them through the same flag. Second, the refresh button and the product selector have not been seen working in a browser against a real database: local test product ids are not UUIDs (universally unique identifiers), and the story answers 404 for those by design, so the refresh outcomes and the selector need a check on staging, which the orchestrator will do after the merge deploys. The `releaseReady` value of every other story was not changed by this record.

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. I re-ran on merged master (with `NODE_PATH` pointing at the main checkout's `node_modules`): `tests/check-gac-s10b2b1-gates-view-notices.js` 51 passed, 0 failed (about 57 seconds alone); `tests/check-gac-s2-gates-view.js` 50 passed, 0 failed; `tests/check-gac-s3-gate-panel.js` 36 passed, 0 failed; `tests/check-gac-s10c2-web-modes.js` 53 passed, 0 failed; `node scripts/check-gate-list.js` OK, 124 entries match. All tests use fake GitHub and a fake database; none reaches real GitHub. T numbers are the test numbers in the test file.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: with an `unreadable` state and each of the nine classes the view shows the `Could not read` notice with exactly that class's sentence from the shared constants. T1 (the wording module holds the nine sentences), T9 (each of the nine classes shows its own sentence) and T10 (the fixed notice text) pass. | `integration-real-code` | None |
| AC2 | ✅ | Criterion: state `no-repository` shows the `No repository:` notice linking to `/products/<id>`. T11 passes. Also seen in a driven browser at the first implementation commit with a fake GitHub. | `integration-real-code`, `live-verified` (local, fake GitHub) | None |
| AC3 | ✅ | Criterion: state `no-file` shows the `No rule file:` notice. T12 passes (not confused with no repository). The notice and its Refresh button were also seen in a driven browser at the first implementation commit. | `integration-real-code`, `live-verified` (local, fake GitHub) | None |
| AC4 | ✅ | Criterion: state `malformed` with the reason `the file holds a duplicate key` shows the `Malformed:` notice with that reason and the malformed sentence. T13 passes; T14 shows the size limit and empty reasons as given. The Malformed notice was also seen in a driven browser. | `integration-real-code`, `live-verified` (local, fake GitHub) | None |
| AC5 | ✅ | Criterion: for state `unreadable` the notice markup carries neither the `No rule file:` nor `No repository:` state word nor a `platform ... apply` phrase. T15 passes. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: each of the four notices is a `role="alert"` block beginning with its state word. T16 passes. | `integration-real-code` | None |
| AC7 | ✅ in tests; not yet seen on staging | Criterion: a person who may confirm sees a keyboard reachable button in a form posting to `/gates/rules/refresh` with the product id and CSRF (cross-site request forgery) token in `_csrf`; a viewer and an unresolvable role see no control. T17 (button, form, product, token), T18 (viewer and unresolvable role) and T19 (real role resolution gives a `viewer` and a `user` different pages) pass; T6 and T7 show `mayConfirm` fails closed and cannot drift from the route guard. The button was seen in a local browser for the no-file case only. | `integration-real-code` | Staging check of the button with a real session pending |
| AC8 | ✅ in tests; not yet seen in a browser | Criterion: `refresh=too-soon` shows "Refreshed less than 30 seconds ago." T20 passes. | `integration-real-code` | Rendered outcome not seen in a browser (see Gaps) |
| AC9 | ✅ in tests; not yet seen in a browser | Criterion: `refresh=failed&class=timeout` shows "Could not refresh (timeout); the earlier copy is still in use." T21 passes; T8a pins the class to the fixed set. | `integration-real-code` | Rendered outcome not seen in a browser (see Gaps) |
| AC10 | ✅ in tests; not yet seen in a browser | Criterion: `refresh=ok` shows "Refreshed." and `refresh=no-repository` shows the `No repository:` notice. T22 passes; T23 shows the notice never appears twice and the outcome sits above the state notice. | `integration-real-code` | Rendered outcome not seen in a browser (see Gaps) |
| AC11 | ✅ | Criterion: `class=<script>` shows `Could not refresh (fetch-failed)` without the given text, an unknown `refresh` shows nothing, and a missing class reads `fetch-failed`. T24, T25 and T26 pass. | `integration-real-code` | None |
| AC12 | ✅ | Criterion: a `product` that is not a UUID, or a UUID that is not a product of the person's tenant, answers 404 with no resolver call. T27 passes. | `integration-real-code` | None |
| AC12a | ✅ in tests; not yet seen in a browser | Criterion: with no `product` parameter the first product by name that has a connected repository is shown, with a selector of links for the others. T28 (default product and selector) and T29 (another product current, one product no selector) pass; T38 covers the new tenant scoped product query and fake database branch. | `integration-real-code` | Selector not seen in a browser (see Gaps) |
| AC12b | ✅ | Criterion: a tenant with no product that has a connected repository sees the `No repository:` notice linking to `/products`, with no resolver call. T30 passes. | `integration-real-code` | None |
| AC12c | ✅ | Criterion: `?product=<id>` of a product with no connected repository shows the `No repository:` notice linking to `/products/<id>`, with no resolver call. T31 passes. | `integration-real-code` | None |
| AC13 | ✅ | Criterion: markup in a malformed reason or a class double appears escaped and the page contains no token. T33 passes; T5 shows the module takes `escHtml` from the shared shell. | `integration-real-code` | None |
| AC14 | ✅ | Criterion: both `journey.js` and the gates view require the shared wording module, no sentence literal sits outside it, and the five existing tests still pass. T2, T3 and T4 pass; T43 runs the five existing tests unchanged; T40 to T42 (with control T42) show the check list is true after 14 entries moved from `journey.js` line 2896 to 2887. I re-ran all five existing tests and `check-gate-list.js` on merged master: all pass. | `integration-real-code` | One test-only edit outside the contract, see Scope Deviations |
| AC15 | ✅ | Criterion: a resolver that throws shows `Could not read` for `lookup-failed`; an unknown class or an unknown state shows it for `fetch-failed`; the page answers 200. T34 and T35 pass. | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **One edit outside the contract (test only).** Two lines in `tests/check-gac-s2-gates-view.js` `fakePool` (a regex and two fixture products) were changed so the existing test still runs against the changed handler. No assertion text changed, and the test still passes (50 of 50). Accepted under the owner's standing delegation for mechanical additions; the story itself anticipated this as a "listed, test-only change".
2. **Resolver state `no-product` reading.** The story and the signed-off DoR disagreed: the DoR warning row pinned "no notice" while the story says it is shown as an unknown state. The build follows the story: `no-product` shows the `Could not read` notice with the `fetch-failed` sentence (fail closed). T35 pins it and the independent reviewer agreed. The DoR warning row is corrected to match; the sign-off lines are unchanged. It cannot arise from `/gates`, because a product is always chosen first.
3. **Test count.** The test plan lists 50 tests; the final test file prints 51 assertions (the review added T8a).

## Test Plan Coverage

**Tests from plan implemented:** 51 / 51 (the plan lists 50; T8a was added by the independent review)
**Tests passing in CI:** 51 / 51 implemented, and all PR checks passed on GitHub, including Scenario A, Scenario B and the fake database differential check.

| Test | Implemented | Passing | Notes |
|------|-------------|---------|-------|
| T1 to T8a (wording module, wiring, role seam, CSS, class fixing) | ✅ | ✅ | T8a added by the review |
| T9 to T16 (notice wording and structure) | ✅ | ✅ | |
| T17 to T26 (refresh control and outcomes) | ✅ | ✅ | T19 uses real role resolution |
| T27 to T31 (product selection) | ✅ | ✅ | |
| T32 to T39 (resolver call, escaping, failure modes, wiring) | ✅ | ✅ | T37 uses the real resolver with a reader double |
| T40 to T45 (hygiene, regression, design tokens) | ✅ | ✅ | T42 is the control that can fail |

**Red-first:** before any source edit the story test file ran 9 passed, 41 failed.
**Independent review:** PASS WITH FINDINGS, no high findings. 26 mutations were tried; four survivors were test gaps, fixed by T35, T32, T8a, T27 and T17 and re-run, and all killed.
**Full suite in a clone:** 5 failed, none from this story: three known timing tests (`check-pcr-s1-test-runner`, `check-p3.5-validate-trace`, `check-rb-s3-harness-agnostic-instructions`), `check-bri-s3.1-mock-llm-gateway` (passes alone in under a second) and `check-gac-s10c1b-cli-thresholds` (passes alone but takes about 99 seconds, near the runner's 120 second per-file limit, so it timed out under load).

**Gaps (tests not implemented):** None. Gaps in evidence, not in tests: (1) the refresh outcomes (`ok`, `too-soon`, `failed`) and the product selector have not been seen in a browser, because local ids such as `fake-product-N` are not UUIDs and the story answers 404 for them by design; they need a check on staging. (2) No test reaches real GitHub; the reader is always a double. (3) The manual 768px structural review of the selector and the notice block against `DESIGN.md` (verification script scenario 12) remains the platform owner's manual review; no acceptance criterion is layout dependent.

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Performance: no 50 millisecond assertion on a cold record | ✅ | The tests assert no timing on a cold record; the repeat view reuses the resolver's own cache. The time limit is gac-s10b2b2. |
| Security: escaped output, tenant scoped product selection, no token in a page, request values never echoed | ✅ | T33, T24 to T26, T27, T31; T32 shows the viewer's own token and login go to the resolver. |
| Accessibility: `role="alert"` notices beginning with a state word, `role="status"` for `ok` and `too-soon`, keyboard reachable button | ✅ in markup | T16, T17, T20, T22. Behaviour with a screen reader not tested. |
| Audit: the refresh is not recorded | ✅ | Display only; no write was added. |
| Design system: tokens only, `routes/gates.js` and both new modules | ✅ | T8 and T45 (`scripts/check-design-tokens.js` exit 0 on the changed files). |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Metric 2 (the diagram matches what actually runs) | ✅ | After release together with gac-s10b2b2 | The view now states which rule file state applies |
| Metric 5 (tenants use the configurability) | ✅ | After release; compare tenants with a rule file against those without | |
| Tier 3 metric (no edit takes effect below a platform floor) | ✅ | After release | The `Could not read` and `Malformed:` notices say moving on is refused |
| Metric 3 (a person who did not build it can understand the view) | ❌ | At the independent non-engineer audit | Not measured by this story |

---

## Outcome

**COMPLETE WITH DEVIATIONS**

All 18 acceptance criteria (AC1 to AC15 including AC12a, AC12b and AC12c) are satisfied against the merged code and the 51 assertions. The deviations are the one test-only edit outside the contract, the `no-product` reading that follows the story and not the DoR wording, and the unconfirmed rendering of the refresh outcomes and the selector.

**Follow-up actions:**
1. The orchestrator checks on staging, after the merge deploys: the refresh button for a person who may confirm, each refresh outcome, and the product selector with at least two products. Then `releaseReady` can be reviewed together with gac-s10b2b2.
2. The platform owner does the manual 768px structural review of the selector and notice block (verification script scenario 12).
3. Proposal only, not started: a small story to speed up the `check-gac-s10c1b-cli-thresholds` test file, which takes about 99 seconds alone against the runner's 120 second per-file limit.

---

## DoD Observations

1. The harness did not move the story's `stage` on the `gate-advance` to `definition-of-done` (as with every earlier story); a separate `node bin/skills advance ... stage=definition-of-done` is needed. /improve candidate.
2. The local browser cannot exercise the selector or refresh outcomes because the story rejects non-UUID product ids by design; a fixture with UUID product ids in the local fake would let the next such view be checked locally. /improve candidate.
3. The DoR warning row for resolver states `no-product` and `not-read-test-mode` was corrected after the build to match the story and the code (mechanical wording fix on the independent reviewer's recommendation); `not-read-test-mode` is a known state that shows no notice here (the gac-s10c4b story defines its line).

---

## Operator Verification Prompt

```
Review this Definition of Done artefact for the gates view rule file read states (gac-s10b2b1).
Check:
1. Does every AC row have a concrete evidence reference (test name, observable behaviour, or CI run)?
2. Are any ACs marked satisfied with no evidence, or deferred without a recorded trigger?
3. Does the metric signal row name a real measurement event, or just say "TBD"?
4. Are any scope deviations or follow-up actions that should block release not flagged?
5. Is the outcome verdict (COMPLETE / COMPLETE WITH DEVIATIONS / INCOMPLETE) consistent with the AC and deviation rows?
Report findings as HIGH / MEDIUM / LOW.
```
