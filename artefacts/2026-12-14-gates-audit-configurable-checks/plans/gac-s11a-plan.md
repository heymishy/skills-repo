# Implementation plan: gac-s11a, check a proposed change to the organisation's rule file before opening a pull request

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s11a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s11a-test-plan.md
**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s11a-dor-contract.md
**Branch and worktree:** feature/gac-s11a, `.worktrees/gac-s11a`
**Written by:** Claude Code (AI assistant), 2026-12-22, before any source file is touched.

The platform writes nothing to an organisation's repository in this story. The check reads the pasted text only for the length of one request: it stores nothing, logs nothing and makes no network call of its own (the in force column reuses the gates view's resolver call).

## Tasks

1. **Red first.** Write `tests/check-gac-s11a-rule-check.js` (plain Node) and `tests/e2e/gac-s11a-rule-check.spec.js` (Playwright), run them against the unchanged source, record the red counts below, commit them failing.
2. **Shared rows module** `src/web-ui/modules/gates-check-rows.js` (pure): the check type words, `renderAddedCheckRows`, `renderDeclaredCheckRows`, `renderRejectedEntries`, `CHECK_ROWS_CSS`. Every value is coerced, stripped of control characters, cut and escaped; an empty `message` is shown like `null`. Reused later by gac-s11b and gac-s18d.
3. **Comparison display** `src/web-ui/modules/gates-proposal.js` (pure): `buildProposalView` (three value columns over the seven rows of the settings block, the exact sentence, rejected and raised words, the hash, the version 2 note), `renderCheckForm`, `renderCheckPage`, `PROPOSAL_CSS`. `gates-settings.js` exports its row list as `SETTINGS_ROWS` so the two stay equal.
4. **Bounded body read and the two handlers** `src/web-ui/routes/gates-rules-check.js`: `readBoundedBody` (counts bytes, answers 413 at 65536 bytes before the CSRF check, stops reading, then sets `req.body`), `handleGetRulesCheck`, `handlePostRulesCheck` (order: sign-in, bounded body, `csrfGuard`, tenant scoped product choice, the in force read through the gates view's `readRulesForView`, `interpretTenantRules` with `loadPlatformFloors()`, the page with `Cache-Control: no-store`). `routes/gates.js` gets two small additions: the `proposalHref` argument and an extra export line for `readRulesForView` and `shellOptions`.
5. **Settings block link** `gates-settings.js`: optional `proposalHref` adds one link `Check a proposed rule file`; nothing else in the block changes.
6. **Wiring in `server.js` (its own task, CLAUDE.md D37).** Two `else if` branches beside `/gates/rules/refresh`, each behind `authGuard` only, and one require. No adapter is added, so there is no stub; the wiring test is behavioural: it dispatches through the real exported router (a seeded test session, GET the form, take the CSRF token from the page, POST a proposal) and asserts the result page shows the proposal's own hash, and that a post without the token is refused.
7. **Matrix and hygiene.** One entry in `tests/e2e/capability-matrix.json` (extended lane). Run `scripts/check-design-tokens.js` with `--base origin/master`, `scripts/check-gate-list.js`, and the neighbouring tests.

## Red counts

Recorded before any source file was changed (see the section at the end).

Run on the unchanged source (before any source file was touched), 2026-12-22:

- `tests/check-gac-s11a-rule-check.js`: 3 passed, 61 failed (64 tests: T1 to T51, U1 to U3, N1, N2, W1, H1 to H7). The 3 that passed were hygiene controls that must stay true (they assert files stay unedited or the check list passes). Every other test fails because the new modules, routes and the matrix entry do not exist.
- `tests/e2e/gac-s11a-rule-check.spec.js`: 0 tests run (5 written, E1 to E5). The spec fails at load with "Cannot find module gates-proposal", so Playwright reports "No tests found".

## Result after implementation (2026-12-22)

- `tests/check-gac-s11a-rule-check.js`: 64 passed, 0 failed, about 2 seconds alone (it includes the wiring test W1 through the real router in a child process, and the design token and check list hygiene runs).
- `tests/e2e/gac-s11a-rule-check.spec.js`: 5 passed, 0 failed, about 9 seconds (Playwright, run locally on Windows; not run on Linux or in CI).
- The fourteen neighbouring test files named in the definition of ready, and the three older gates tests that name the refresh route, all pass unchanged. `node scripts/check-gate-list.js` and `node scripts/check-design-tokens.js --base origin/master` pass.
