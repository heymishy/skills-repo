# Implementation plan: gac-s11b, show proposed pull requests that change the organisation's rule file and who approved them

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s11b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s11b-test-plan.md
**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s11b-dor-contract.md
**Branch and worktree:** feature/gac-s11b, `.worktrees/gac-s11b`
**Written by:** Claude Code (AI assistant), 2026-12-22, before any source file is touched.

The platform writes nothing to an organisation's repository in this story. Every query is a read; every test uses a test double for the transport to GitHub and makes no network call; no real token is used.

## Tasks

1. **Red first.** Write `tests/check-gac-s11b-proposed-changes.js` (plain Node) and `tests/e2e/gac-s11b-proposed-changes.spec.js` (Playwright: geometry cases at 320, 767, 768 and 1024 pixels, plus real-route cases that open the gates view of the running test server with a seeded product), run them against the unchanged source, record the red counts below, commit them failing.
2. **Adapter with its injectable transport** `src/web-ui/adapters/rule-file-pull-requests.js`: `readRuleFilePullRequests` and `postGraphql` with their setters (unwired stubs throw, CLAUDE.md D37), the real implementations `realReadRuleFilePullRequests` (two requests inside one deadline, the path constant, the 40 hexadecimal commit id check, failure classes) and `realPostGraphql` (`POST https://api.github.com/graphql`, bearer token, abort at the deadline). It does no logging and its results and errors never hold the token, a query or any text.
3. **Shaping and per person cache** `src/web-ui/modules/rule-file-proposals.js` (pure shaping plus the cache): the approver rule over reviews, the first and second answer shapers, the merged-by-the-proposer words, the age words, and `getProposals` with a cache keyed by tenant, product and signed-in login, a 5 minute entry life on an injectable clock, a hang guard, and no storing of a failed read.
4. **View block** `src/web-ui/modules/gates-proposals.js` (pure): the block `Proposed changes (not in force)` (summary table, per pull request comparison through `gates-proposal.js`, the merged change and its hash comparison, the unreadable message, the age line, the caveats), tokens only, stacked at 768 pixels and below.
5. **Gates view integration** `src/web-ui/routes/gates.js`: in `handleGetGates`, start the read right after the product is chosen (beside the rule file read) and append the block to the settings string when the product has a connected repository.
6. **Production wiring (its own task, CLAUDE.md D37).** `src/web-ui/modules/tenant-rules-wiring.js` gets `wireRuleFilePullRequests()` (sets the two real implementations); `src/web-ui/server.js` calls it beside `wireTenantRulesReader()` outside test mode. The wiring test asserts a differentiating outcome through the real shaping code with payloads copied from the recorded answers.
7. **Matrix and hygiene.** One entry in `tests/e2e/capability-matrix.json` (extended lane). Run `scripts/check-design-tokens.js` with `--base origin/master`, `scripts/check-gate-list.js` and the neighbouring tests, one at a time.

## Red counts

Run on the unchanged source (before any source file was touched), 2026-12-22:

- `tests/check-gac-s11b-proposed-changes.js`: 0 passed, 78 failed (78 tests: T1 to T67, T39b, N1 to N3, H1 to H7). Every test fails because the adapter, the shaping module and the view module do not exist. Two tests of the plan are not written as such: H7 (re-running the unchanged neighbour test files is done by hand, not from inside the file) and the half of N1 that needs injected timers (the start order is asserted instead).
- `tests/e2e/gac-s11b-proposed-changes.spec.js`: 0 tests run (9 written: E1 to E5 geometry, R1 to R4 real routes). The spec fails at load with "Cannot find module gates-proposals", so Playwright reports "No tests found".

## Result after implementation

(recorded at the end)
