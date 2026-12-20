# Implementation review: gac-s10b2b1 (gates view: rule file read state, refresh outcome and control, product selector)

**Reviewed commit:** 164e77a0c on `feature/gac-s10b2b1` (tests-first commit 8625d7fc4 before it). **Reviewer:** an independent agent, separate from the builder, with mutation checks. **Verdict: PASS WITH FINDINGS, no HIGH finding.** Findings below were fixed in commit ba2421b4d (tests only; no source behaviour changed).

## Spec review summary

The reviewer read the story, the test plan, the definition of ready contract and the diff, and found every acceptance criterion (AC1 to AC15 including AC12a, AC12b and AC12c) implemented, the fixed wording word for word, query values never echoed, no token in a page, a 404 before any resolver call for a product outside the person's tenant, a repeated `product` parameter treated as not a UUID, no pool leaving the page unchanged, and every file-derived or product-derived string escaped. The files touched match the contract: the two new modules, `gates.js`, `journey.js` (requires the wording module, sentence literals removed, stale comment rewritten, no behaviour change), `require-non-viewer.js` (export of `mayConfirm` only), `product-repo.js` (the new `listProductsWithRepoForTenant`), `fake-test-db.js` (one explicit branch), `governance/check-list.json`. `server.js` is not edited.

## Mutation checks (26 source mutations)

The reviewer applied 26 single-point mutations to source and ran the story test after each. Twenty-two were killed outright. Survivors and inconclusive results, with how each was closed:

| Id | Mutation | First result | Fix | Re-run after the fix |
|----|----------|--------------|-----|----------------------|
| M26 | add `no-product` to the known states | survived (T35 pinned neither reading) | T35 now asserts the `Could not read` notice with the `fetch-failed` sentence | killed by T35 |
| M24 | `journeyTenantId` taken from the query | survived | T32 adds a request carrying `tenant` and `journeyTenantId` parameters and asserts the resolver call still has `journeyTenantId` null | killed by T32 |
| M9 | no class whitelist in the notices module | survived (the route also whitelists, so integration tests never reach it) | new T8a calls `renderRefreshOutcome('failed', '<script>', ...)` directly | killed by T8a only |
| M20 | refresh control as an anchor, not a button | inconclusive | T17 asserts `<button type="submit"` and no anchor inside the form | killed by T17 and N3 |
| M34 | 404 answered as `text/html` | inconclusive | T27 asserts the 404 `Content-Type` starts with `text/plain` | killed by T27 |

M8 (the duplicate class whitelist in `gates.js`) is an equivalent mutant: the notices module also maps the class, so no test is needed. After each re-run the mutated file was restored with `git checkout --` and `git status` was empty before the next.

## Decision recorded: resolver state `no-product`

The build keeps the story's reading: `no-product` is shown like an unknown state, the `Could not read` notice with the `fetch-failed` sentence (fail closed). The definition of ready warning row had listed a pinned reading of "no notice"; the orchestrator decided to keep the story text, and T35 now enforces it so building the other reading fails.

## Edit to an existing test (listed, test-only)

`tests/check-gac-s2-gates-view.js`, two changed lines, no assertion text changed: the `fakePool` regex also matches the new product query (`FROM products AS p WHERE p\.tenant_id`), and its two fixture products gained `repo_owner` and `repo_name`. Without this the new `No repository:` notice pushed the text above the diagram over that test's 420 character limit. The reviewer judged it test-only and needed. `tests/check-gac-s3-gate-panel.js` is unchanged.

## Check list re-points

The 14 entries citing `journey.js` moved by minus 9 lines (for example line 2896 to 2887) because the sentence table left that file. `node scripts/check-gate-list.js` reports OK with 124 entries, and T40 to T42 and the confirm refusal tests T58 to T60 pass.

## Checks run

The story test file passes 51 of 51 after the fixes (T1 to T45, T8a, N1 to N5). The five existing tests, `check-gac-s4-web-check-results`, `check-gac-s1-check-list`, the gac-s10b1a, gac-s10b1b and gac-s10b2a suites and the suites reading the changed files all pass. The design token script exits 0 on every changed file (`--base origin/master`). The fixture usage check passes. The full suite was not run.

## What a local browser can and cannot show

The local fake test database makes ids like `fake-product-1`, which are not UUIDs, so `?product=` and the refresh route cannot be exercised in a local browser (the UUID guard answers 404 by design). The refresh button's outcome texts and the product selector are therefore checked on staging after merge. The orchestrator's driven browser check at 164e77a0c showed the `No repository:`, `No rule file:` and `Malformed:` notices and the Refresh button rendering.

## Open for the owner

The selector layout at 768px is the manual owner review (verification script scenario 12); the opening words of the `Could not read` notice stay as approved (owner item E5).
