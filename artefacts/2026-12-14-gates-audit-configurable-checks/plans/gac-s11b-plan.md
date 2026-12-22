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

- `tests/check-gac-s11b-proposed-changes.js`: 0 passed, 78 failed (78 tests: T1 to T67, T39b, N1 to N3, H1 to H7). Every test fails because the adapter, the shaping module and the view module do not exist. Differences from the test plan: the plan's H7 (re-running the unchanged neighbour test files) is done by hand, not from inside the file, and the file's own H7 is a check that the new modules never log; the half of N1 that needs injected timers is replaced by an assertion of the start order; T39b (a transport that never answers is cut at the limit) was added; the plan's hygiene test that compares files with origin/master is deliberately not written.
- `tests/e2e/gac-s11b-proposed-changes.spec.js`: 0 tests run (9 written: E1 to E5 geometry, R1 to R4 real routes). The spec fails at load with "Cannot find module gates-proposals", so Playwright reports "No tests found".

## Result after implementation

- `tests/check-gac-s11b-proposed-changes.js`: 78 passed, 0 failed, about 2 seconds alone.
- `tests/e2e/gac-s11b-proposed-changes.spec.js`: 9 passed, 0 failed, about 13 seconds (Playwright, run locally on Windows; not run on Linux or in CI). E1 to E5 are the geometry cases at 320, 767, 768 and 1024 pixels; R1 to R4 drive the real gates page of the test server with a seeded product (the test database's product ids are not UUIDs, so the view's own product choice is used). In the test server the adapter is not wired, so the real page shows the block's message that proposed changes could not be read.
- Neighbouring test files, run one at a time and unchanged, all pass: gac-s11a (72), gac-s2 (50), gac-s3 (36), gac-s10c4a (53), gac-s10c4b (37), gac-s10b1a (56), gac-s10b1b (80), gac-s10b1c2 (33), gac-s10b2b1 (51, about 50 seconds), gac-s10b2b2 (67), gac-s19 (45), gac-s20 (50), gac-s5a (50), lpw-s2 capability matrix (8), gac-s1 check list (56). `scripts/check-gate-list.js` and `scripts/check-design-tokens.js --base origin/master` pass on the four new or edited source files.
- Note: running this spec and the gac-s11a spec together in parallel workers once failed four gac-s11a cases (the same session's CSRF token is rotated by any page that makes one); both pass with one worker (21 of 21).

## Review fixes F1, F2 and F4 (after the independent review)

Each was done test first, as its own commit.

- **F1 (cache cap).** Red: the new test F1 failed (no cap). Green: `MAX_ENTRIES = 200` in `rule-file-proposals.js`; expired entries are dropped, then the oldest stored entry is evicted. The reviewer's R7 test asserted the old behaviour (520 fresh entries all kept) and was updated to the cap.
- **F4 (malformed commit id of the newest change).** Red: the new test F4 failed (the view said the change removed the rule file). Green: the adapter marks the file as unreadable and the view says the newest change could not be read.
- **F2 (hidden product field race).** This touches `tests/e2e/gac-s11a-rule-check.spec.js`, a spec already merged to master, because it is a defect in that spec and not in this story: after any spec calls `/test/seed-product-repo`, the first connected product in the shared test database has a non-UUID id (for example fake-product-1), the form embeds it as a hidden `product` field, and the route's UUID check answers 404, so its cases R2 to R5 fail. Red: bmau-s1 spec then the gac-s11a spec with one worker, 4 failed, 9 passed. Green: the spec's `submit()` removes the hidden field before posting; the route is unchanged.
- Results: Node file 92 passed, 0 failed (gac-s11a 72, gac-s1 check list 56). Playwright: bmau then s11a with one worker 13 passed; s11b then s11a with one worker 21 passed; bmau, s11b and s11a with default workers 22 passed; s11a and s11b with default workers 21 passed.
