# Show the read state of the organisation's rule file on the gates view — Implementation Plan

> **For agent execution:** single session, in one pull request. The story adds no injectable adapter (the resolver and the role test arrive through `deps`, the existing test seam of `handleGetGates`, and the real ones are the defaults), so there is no wiring task of the kind CLAUDE.md D37 describes; the real defaults are exercised by tests T19 and T37.

**Goal:** Make every test in the gac-s10b2b1 test plan pass (18 criteria, 45 numbered tests T1 to T45 and 5 non-functional tests N1 to N5) with no scope beyond the story.
**Branch:** `feature/gac-s10b2b1`
**Worktree:** `.worktrees/gac-s10b2b1`
**Test command:** `node tests/check-gac-s10b2b1-gates-view-notices.js` (with `NODE_PATH` set to the main checkout's `node_modules`). The full suite is not run in this worktree (it makes git commits). Also run the five existing tests (`tests/check-gac-s10b1c1-confirm-refusal.js`, `tests/check-gac-s10b1c2-relay-wiring.js`, `tests/check-gac-s10c2-web-modes.js`, `tests/check-gac-s2-gates-view.js`, `tests/check-gac-s3-gate-panel.js`; T43 runs them), `node scripts/check-gate-list.js`, `node scripts/check-journey-fixture-usage.js tests/check-gac-s10b2b1-gates-view-notices.js` and `node scripts/check-design-tokens.js` on each changed file (`--base origin/master` for `journey.js`).

## Names chosen (the exports the tests import)

`src/web-ui/modules/rule-file-wording.js` (new): `UNREADABLE` (the table of the nine classes, each `{ status, sentence }`, moved word for word from `journey.js`) and `MALFORMED_SENTENCE`. The refusal head and tail strings stay in `journey.js` (they belong to the refusal message, not the view).

`src/web-ui/modules/gates-rule-notices.js` (new): `renderNotices(opts)` (the `view.notices` string on its own: selector, refresh outcome, state notice, refresh control, in that order; an empty string when there is nothing to show), `renderStateNotice(rules, productHref)`, `renderRefreshOutcome(refresh, cls, state, productHref)`, `renderSelector(products, currentId)`, `renderRefreshControl(productId, csrfHtml)`, `normaliseRules(rules)` (what the resolver returned, made safe: a throw or odd value becomes a named state), and `NOTICE_CSS`. It requires `escHtml` from `utils/html-shell.js` and `rule-file-wording.js`, never `routes/gates.js`.

`listProductsWithRepoForTenant(pool, tenantId)` in `src/web-ui/modules/product-repo.js` (next to `getProductRepoForTenant`). Its SQL is `SELECT product_id, name, repo_owner, repo_name FROM products AS p WHERE p.tenant_id = $1 ORDER BY p.name`, which does not match the pattern `FROM products WHERE tenant_id` that the `fakePool` of the gates view test answers.

`mayConfirm(req)` in `src/web-ui/middleware/require-non-viewer.js` (built on `resolveRole` and `ALLOWED_ROLES`; true only for a session with a user id and an allowed role).

`readRulesForView(req, pool, productId, deps)` in `routes/gates.js`: the one place the resolver is called.

## Tasks

1. Write the failing tests first and run them (the red run is recorded below).
2. Wording module: create `rule-file-wording.js` and make `journey.js` require it (the table and the malformed sentence leave `journey.js`; rewrite the stale comment above `_RULE_FILE_HEAD`).
3. `mayConfirm` in `require-non-viewer.js` (export only).
4. The product query and its explicit fake database branch.
5. `readRulesForView` and the product selection in `gates.js`.
6. The notices module, `view.notices` placed after the introductory paragraph and before the legend, and `NOTICE_CSS` in the `<style>` block.
7. Update the 14 cited `journey.js` lines in `governance/check-list.json`; run `node scripts/check-gate-list.js`.
8. Re-run the story file, the five existing tests, the fixture usage check and the design token checks.
9. Independent review with mutation checks.

## Red run (tests written first, source untouched)

`node tests/check-gac-s10b2b1-gates-view-notices.js` before any source edit: 9 passed, 41 failed. Guards that passed red as the plan expects: T18 (no control is shown yet), T25 (an unknown refresh value shows nothing yet), T36 (no pool, view unchanged), T40, T41, T42 (check list guards and control), T43 (the five existing tests), T44 (fixture usage), N2 (no canary token in any page). Everything else failed: the two new modules and `mayConfirm` did not exist, and the page had no notice, selector or control.

## Decisions made while planning (not stated in the story)

- The selector, outcome, state notice and refresh control are rendered in that order inside `view.notices`, so the outcome sits directly above the state notice.
- The refresh control is shown only when the chosen product has a connected repository and `mayConfirm` is exactly true.
- A product list that cannot be read (the query throws) is shown as the `Could not read` notice for `lookup-failed`, never a 500 (fail closed, the same reading as a throwing resolver).
- A repeated `product` parameter in a URL with no parsed query object is detected by counting the values in the URL; the existing `queryValue` helper is not changed (it serves `gate` too).
- A 404 for a bad `product` is a plain text `Not found` answer (as the refresh route gives), so no sidebar query runs before the ownership check and nothing is echoed.
