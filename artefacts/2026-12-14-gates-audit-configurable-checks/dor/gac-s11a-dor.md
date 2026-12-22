## Definition of Ready: Check a proposed change to the organisation's rule file before opening a pull request

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s11a.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s11a-test-plan.md
**Verification script:** artefacts/2026-12-14-gates-audit-configurable-checks/verification-scripts/gac-s11a-verification.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s11a-review-2.md (run 1 is review/gac-s11a-review-1.md)
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-22

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s11a-dor-contract.md, reviewed against the ACs and test plan (B1/D1, the CLAUDE.md rule that the contract must not exclude a file the test plan needs): no mismatch found. The contract has no must-not-touch list of files a test needs. Its will-not-be-built list names behaviours and the files `src/enforcement/tenant-rules.js` (H5 asserts it is unchanged), `governance/check-list.json` (H2 only runs the check), `playwright.config.js` (E1 asserts the spec needs no change to it) and `src/web-ui/middleware/csrf.js` (T29 and T30 assert the bound sits in the new handler, which only calls `csrfGuard`), and the plan asserts nothing that needs any of them edited. Edits the plan does need are in the contract: `server.js` (two routes), `routes/gates.js` (one line), `modules/gates-settings.js` (an export and the link) and `tests/e2e/capability-matrix.json` (one entry, H7).
**schemaDepends:** []

**Merge first:** nothing blocks. gac-s18a and gac-s18b (version 2 reading and the check type words) and gac-s10c4a, gac-s10c4b, gac-s10b2b1 (the settings block and the product choice) are merged. The builder reads the BUILT `interpretTenantRules`, `buildSettingsView` and resolver before editing.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | PASS | 10 acceptance criteria in Given/When/Then form; out of scope declared; benefit linkage names Metric 5 and the Tier 3 exposure metric; complexity 2; scope Stable |
| H7 | No unresolved HIGH review findings | PASS | Run 2 found 1 HIGH (the body size bound rested on a body parser that does not exist), fixed; run 3 PASS, 0 HIGH, 0 MEDIUM, 2 LOW. Written by the same AI session as the story: not independent |
| H8, H8-ext | Test coverage, schema dependencies | PASS | 10 of 10 criteria covered by 51 numbered tests, 2 non-functional tests, 5 browser tests and 7 hygiene tests; `schemaDepends` is empty |
| H9 | Architecture constraints | PASS | Populated; ADR-013 (the reader is the only interpreter), ADR-012 (no new adapter), MC-SEC-01 (everything escaped), design system, the owner's decision of 2026-12-22 (no write) |
| H-E2E | Browser-dependent ACs | PASS | AC9 is layout dependent and is CLASSIFIED as an AUTOMATED VISUAL REGRESSION TEST: `tests/e2e/gac-s11a-rule-check.spec.js` (named in the contract) at 320, 767, 768 and 1024 pixels with a 2 pixel tolerance; geometry assertions rather than screenshot comparison, as the owner approved for gac-s10c4b. RISK-ACCEPT is not chosen |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | PASS | Confidential; profile at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md; security (T29, T30, T34 to T46), accessibility (N2) and performance (N1) each have a test |
| H-GOV | Discovery has a named approver | PASS | Hamish King, Platform Owner (discovery approved 2026-12-16) |
| H-ADAPTER | Injectable adapter wiring | PASS (not applicable) | No adapter and no stub is added. The one external read is the existing resolver, wired in production by gac-s10b1c2 (merged). T36 runs the real resolver for two organisations and asserts different in force values |
| H-INF, H-MIG | Infrastructure and migration | n/a | None |
| H-DESIGN | Design colours | PASS | The pipeline-state entry must carry `hasDesignSystemTrack: true` (the orchestrator sets it; see the state commands). `node scripts/check-design-tokens.js <file> --base origin/master` is run on the three new and one edited view files (H1) |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | OK | Declared stable |
| W3 | MEDIUM review findings | OK | 2-M1 to 2-M4 applied; LOW 2-L1 and 3-L1 are owner questions below |
| W4 | Verification script reviewed | WARN | Not yet read by the owner. 8 scenarios; scenario 8 is a manual browser cross check that supplements E1 to E5 |
| W5 | Uncertain test gaps | WARN | (a) Playwright has never run on these modules; the first run may need the spec adjusted within its stated scope. (b) The real GitHub reader is not exercised: the in force column is tested with reader doubles. (c) The request streams in T29 and T30 are fake; a real socket's behaviour on `destroy` is not tested |
| Other | Shared edits | WARN | `gates-settings.js` and `server.js` are also edited by gac-s18d, gac-s13 and gac-s11b; whichever merges second resolves the conflict by keeping both additions. `gates-check-rows.js` is created here and reused by gac-s11b and gac-s18d, so this story merges first of the three |

## Open questions for the owner (each with a recommended answer)

Q1. May a person with the viewer role use the check? It changes and stores nothing, so the refresh route's viewer refusal need not apply. Recommended: yes, any signed-in person of the organisation who may open the gates view. Consequence of no: a viewer is refused as for the refresh control, and T40 changes.
Q2. The request body limit is 65536 bytes (about six times the 10240 byte file, to allow form encoding). Recommended: yes. Consequence of a different figure: one constant and T29 change.
Q3. The shape: a separate form page (`GET /gates/rules/check`) and a result page (`POST`, no redirect, because nothing is stored to redirect to), linked from the settings block, rather than a form inside the settings block. Recommended: yes (the page keeps its own bounded body and cache headers and leaves the gates view's own render untouched). Consequence of no: the form moves into the settings block and the result needs a stored proposal, which this story forbids.
Q4. The layout classification: an automated visual test with geometry assertions, as for gac-s10c4b and gac-s19. Recommended: yes.

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Check a proposed change to the organisation's rule file before opening a pull request - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s11a.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s11a-test-plan.md
Contract: artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s11a-dor-contract.md

Do not start until the owner has signed off below. Merge first: nothing; the upstream stories are on master.

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s11a-plan.md; name the bounded body read, the comparison display, the shared rows module and the server.js routes as separate tasks), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s11a-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json. A step is skipped only when the owner says so, and only then is `Skip: gac-s11a <artefact-id>, approved by <name>` written in decisions.md.
- Do not run npm test or scripts/run-all-tests.js in a worktree; run only your own tests with NODE_PATH set to the main node_modules: tests/check-gac-s11a-rule-check.js (new), tests/check-gac-s10c4a-gates-settings.js, tests/check-gac-s10c4b-gates-states.js, tests/check-gac-s10b2b1-gates-view-notices.js, tests/check-gac-s10b2b2-refresh-link-and-memo.js, and the capability matrix test.
- Confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn.
- Read the BUILT `interpretTenantRules`, `buildSettingsView` (src/web-ui/modules/gates-settings.js), the resolver (src/web-ui/modules/tenant-rules.js), `handlePostRulesRefresh` and `chooseProduct` (src/web-ui/routes/gates.js) and src/web-ui/middleware/csrf.js first. The shared `csrfGuard` reads the body with no size limit: read and count the body in the new handler first, answer 413 at 65536 bytes, then set `req.body`.
- Display only: do not interpret a rule. Pass the pasted text to `interpretTenantRules` with `loadPlatformFloors()`; read the in force column from the resolver with the person's own token; make no other network call.
- Escape every value with `escHtml` from src/web-ui/utils/html-shell (never routes/gates.js); tokens only in styles; one breakpoint, 768px, stacked at 768 pixels and below; use `Cache-Control: no-store`; log nothing from the proposal.
- Do not edit src/enforcement/tenant-rules.js, governance/check-list.json, playwright.config.js or src/web-ui/middleware/csrf.js; run `node scripts/check-gate-list.js` (expect OK) and `node scripts/check-design-tokens.js <file> --base origin/master` on the new and edited view files (exit 0). Add one entry to tests/e2e/capability-matrix.json.
- Tests: save and restore process.env.NODE_ENV, call setReadTenantRulesFile(null), setCheckRepositoryReadable(null) and resetRulesCache() in a finally; reader doubles return the real adapter shapes ({ outcome: 'text', text }, { outcome: 'no-file' }, { outcome: 'readable' }, { outcome: 'unreadable', class }); read platform floors and modes from loadPlatformFloors() instead of assuming numbers.
- Do not claim the browser spec passed unless you ran it and saw it pass. Do not claim real repository behaviour was proved.
- Open a draft pull request with `Fixes` only if a tracking issue exists; do not mark it ready for review.

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Sign off all four as recommended" to "As engineering lead, do you sign off all four to be built on those recommended answers?" (gac-s11a, gac-s11b, gac-s18d and gac-s18e, on the recommended answers to the owner questions of each definition of ready as put to the owner: gac-s11a any signed-in person who can open the gates view may use the read-only check, viewers included, a request body limit of 65536 bytes, a form page and a result page linked from the settings block, and an automated geometry layout test; gac-s11b a cache per signed-in person and product, the newest 30 open pull requests read and at most 10 shown plus the newest merged change, the new two-request GraphQL adapter, a geometry layout test and the proposed fixed sentences, with the owner's own wording merged by the person who proposed it, with no approval recorded used as written; gac-s18d a rejected entry shown once in the new block, the id shown as org-check:<name>, a geometry layout test and the proposed wording; gac-s18e the advisory lines added in bin/skills, the web's gate-to-stage mapping, only definition of ready reported in CI, control characters escaped and lines cut at 300 characters, and the wording (blocks on the web only) on a failing block check). The reviews of these four stories were written by the same AI session that wrote them and are not independent; the owner was told this before answering.
