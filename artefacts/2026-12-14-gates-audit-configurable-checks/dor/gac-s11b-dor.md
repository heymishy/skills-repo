## Definition of Ready: Show proposed changes to the rule file and who approved them, read from GitHub

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s11b.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s11b-test-plan.md
**Verification script:** artefacts/2026-12-14-gates-audit-configurable-checks/verification-scripts/gac-s11b-verification.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s11b-review-2.md (run 1 is review/gac-s11b-review-1.md)
**Reference:** artefacts/2026-12-14-gates-audit-configurable-checks/reference/gac-s11b-github-response-shapes.md (the recorded real answer shapes the test doubles copy)
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-22

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s11b-dor-contract.md, reviewed against the ACs and test plan (B1/D1, the CLAUDE.md rule that the contract must not exclude a file the test plan needs): no mismatch found. Its will-not-be-built list names behaviours and the files `src/enforcement/tenant-rules.js`, `artefact-fetcher.js`, `tenant-rules-reader.js`, `tenant-rules-cache.js`, `governance/check-list.json` and `playwright.config.js`; the test plan asserts only that the first four are unchanged or still pass (H7, T40 to T46 use a separate cache), and nothing in it needs any of the six edited. The files the plan does need edited (`tenant-rules-wiring.js`, `server.js`, `routes/gates.js`, `capability-matrix.json`) are all in the contract's touch points.
**schemaDepends:** []

**Merge first:** gac-s11a must be merged first (it creates `gates-proposal.js` and `gates-check-rows.js` and exports the settings row definitions). gac-s18a and gac-s18b are merged.

**Size:** 11 criteria, complexity 3, 67 numbered tests plus 15 others. Considered for a split into a data story (adapter, shaping, cache) and a view story (block, layout); kept as one because the view is a thin render of the shaped rows, the one test file is run in memory with no waiting (estimated well under 30 seconds), and gac-s18c of the same size was built as one. If the builder finds the file over 30 seconds or the pull request too large to review, the natural cut is `gac-s11b1` (AC1, AC3 to AC8, AC10, adapter and shaping and cache) and `gac-s11b2` (AC2, AC9, AC11 and the block), recorded in `decisions.md` before the split is built.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | PASS | 11 acceptance criteria in Given/When/Then form; complexity 3; scope Stable |
| H7 | No unresolved HIGH review findings | PASS | Run 2 found 2 HIGH (the path adapter cannot list pull requests; an organisation wide cache would show a private list to a person whose access had ended), both fixed; run 3 PASS, 0 HIGH, 0 MEDIUM, 2 LOW. Written by the same AI session as the story: not independent |
| H8, H8-ext | Test coverage, schema dependencies | PASS | 11 of 11 criteria covered by 67 numbered tests, 3 non-functional, 5 browser and 7 hygiene tests; `schemaDepends` is empty |
| H9 | Architecture constraints | PASS | Populated; ADR-012, ADR-013, ADR-020, D37, MC-SEC-01, the mock-shape rule, the owner's decisions of 2026-12-22 |
| H-E2E | Browser-dependent ACs | PASS | AC11 is CLASSIFIED as an AUTOMATED VISUAL REGRESSION TEST: `tests/e2e/gac-s11b-proposed-changes.spec.js` (named in the contract), geometry assertions at 320, 767, 768 and 1024 pixels, 2 pixel tolerance. RISK-ACCEPT is not chosen |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | PASS | Confidential; profile at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md; security (T37, T46, T50 to T52, T57, T59 to T65), performance (N1, N2) and accessibility (N3) each have a test |
| H-GOV | Discovery has a named approver | PASS | Hamish King, Platform Owner (discovery approved 2026-12-16) |
| H-ADAPTER | Injectable adapter wiring | PASS | Stub throws (T53, T54); the production wiring is AC8 and its own plan task; the wiring test T56 asserts a differentiating outcome (two pull requests with different approvers, two different rows) through the real shaping code with payloads copied from recorded real answers. The plan must name the adapter task and the wiring task separately |
| H-INF, H-MIG | Infrastructure and migration | n/a | None |
| H-DESIGN | Design colours | PASS | The pipeline-state entry must carry `hasDesignSystemTrack: true` (the orchestrator sets it; see the state commands). `node scripts/check-design-tokens.js` is run on the new and edited view files (H3) |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | OK | Declared stable |
| W3 | MEDIUM review findings | OK | 2-M1 to 2-M5 applied to the story |
| W4 | Verification script reviewed | WARN | Not yet read by the owner. 9 scenarios; scenario 9 is a one time post-merge check against real GitHub with a second account |
| W5 | Uncertain test gaps | WARN | (a) The shapes were recorded with a different, read only credential; the signed-in person's token has not been tried against the GraphQL endpoint by any test. (b) Playwright has not run on this block. (c) A private repository with an organisation approval restriction is untested and stated in the view. (d) GitHub's real rate limit is untested |
| Other | Shared edits | WARN | `gates.js`, `server.js` and `tenant-rules-wiring.js` are also edited by other stories; keep both additions on a conflict |
| Other | Cost of a read | WARN | Two GraphQL requests per person per product per 5 minutes; GraphQL points, not request count, are limited by GitHub (about 5000 an hour per token); a page costs a few points |

## Open questions for the owner (each with a recommended answer)

Q1. The cache is per signed-in person and product, not per organisation. Recommended: yes (a list cached for the organisation would show private titles and logins to a person whose access has ended; the cost is one read per person, not per organisation). Consequence of no: the story's security reason is lost and the reachability check of the rule file cache would have to be copied.
Q2. What is read: the newest 30 open pull requests, of which at most 10 that change the file are shown, plus the one newest change to the file on the default branch. Recommended: yes. Consequence of different numbers: constants and T14, T63 change.
Q3. A new adapter that calls GitHub's GraphQL endpoint with the person's own token, rather than the repository path adapter (which reads contents only and cannot filter pull requests by path). Recommended: yes. Consequence of no: a REST design needs one request per pull request and cannot meet the 1.5 second limit.
Q4. The layout classification: an automated visual test with geometry assertions. Recommended: yes.
Q5. The wording `merged by the person who proposed it, with no approval recorded` is the owner's own wording (decisions of 2026-12-22) and is used as written; the other fixed sentences (`proposed, not in force`, `this pull request removes the rule file`, `changed by a direct commit; no pull request is recorded`, `this is the file in force`) are proposed here and not yet seen by the owner. Recommended: accept.

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Show proposed changes to the rule file and who approved them, read from GitHub - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s11b.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s11b-test-plan.md
Contract: artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s11b-dor-contract.md

Do not start until the owner has signed off below. Merge first: gac-s11a.

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s11b-plan.md; name the adapter with its injectable transport, the production wiring in tenant-rules-wiring.js and server.js, the shaping and cache module, the view block and the gates.js integration as separate tasks), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s11b-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json. A step is skipped only when the owner says so, and only then is `Skip: gac-s11b <artefact-id>, approved by <name>` written in decisions.md.
- Do not run npm test or scripts/run-all-tests.js in a worktree; run only your own tests with NODE_PATH set to the main node_modules: tests/check-gac-s11b-proposed-changes.js (new) and the unchanged files listed in the contract, plus the capability matrix test.
- Confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn.
- Read the BUILT src/web-ui/adapters/tenant-rules-reader.js, tenant-rules-wiring.js, src/web-ui/modules/tenant-rules-cache.js and handleGetGates in src/web-ui/routes/gates.js, and the gates-proposal.js and gates-check-rows.js that gac-s11a built, before editing. Read reference/gac-s11b-github-response-shapes.md: copy every test payload from it; never invent a field.
- Read only: no mutation, no write to GitHub; the path is a constant; a commit id is checked as 40 hexadecimal characters before it is placed in a query; the token is req.session.accessToken, used for the call and never placed in a key, a log line, a class or a message.
- The cache is per person (tenant, product, login); only a completed read is stored; a failed read neither stores nor replaces.
- Escape every value from GitHub with escHtml from src/web-ui/utils/html-shell; tokens only in styles; one breakpoint, 768px, stacked at 768 pixels and below.
- Do not edit src/enforcement/tenant-rules.js, artefact-fetcher.js, tenant-rules-reader.js, tenant-rules-cache.js, governance/check-list.json or playwright.config.js; run `node scripts/check-gate-list.js` (expect OK) and `node scripts/check-design-tokens.js <file> --base origin/master` on the new and edited view files (exit 0). Add one entry to tests/e2e/capability-matrix.json.
- Tests: save and restore process.env.NODE_ENV, reset the adapters (setReadRuleFilePullRequests(null), setPostGraphql(null)), setReadTenantRulesFile(null), setCheckRepositoryReadable(null) and resetRulesCache() in a finally; use the injectable clock; no test waits in real time.
- Do not claim the browser spec passed unless you ran it and saw it pass. Do not claim the real token or real GitHub behaviour was proved.
- Open a draft pull request with `Fixes` only if a tracking issue exists; do not mark it ready for review.

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Sign off all four as recommended" to "As engineering lead, do you sign off all four to be built on those recommended answers?" (gac-s11a, gac-s11b, gac-s18d and gac-s18e, on the recommended answers to the owner questions of each definition of ready as put to the owner: gac-s11a any signed-in person who can open the gates view may use the read-only check, viewers included, a request body limit of 65536 bytes, a form page and a result page linked from the settings block, and an automated geometry layout test; gac-s11b a cache per signed-in person and product, the newest 30 open pull requests read and at most 10 shown plus the newest merged change, the new two-request GraphQL adapter, a geometry layout test and the proposed fixed sentences, with the owner's own wording merged by the person who proposed it, with no approval recorded used as written; gac-s18d a rejected entry shown once in the new block, the id shown as org-check:<name>, a geometry layout test and the proposed wording; gac-s18e the advisory lines added in bin/skills, the web's gate-to-stage mapping, only definition of ready reported in CI, control characters escaped and lines cut at 300 characters, and the wording (blocks on the web only) on a failing block check). The reviews of these four stories were written by the same AI session that wrote them and are not independent; the owner was told this before answering.
