## Definition of Ready: Resolve a product's repository for its own tenant and read its rule file through the repository connection

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1a.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1a-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s10b1a-review-5.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-18

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10b1a-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract has no must-not-touch file list (its out-of-scope list names behaviours and stories, not files), so no file a test in the plan needs is excluded; every file the plan reads or edits is listed in the estimated touch points.
**schemaDepends:** []
**Merge first:** gac-s10a1 and gac-s10a2 must be merged first (the resolver calls `interpretTenantRules` and `loadPlatformFloors`).

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 19 acceptance criteria in Given/When/Then form; complexity 3; scope Unstable |
| H7 | No unresolved HIGH review findings | ✅ | Run 5 PASS, 0 HIGH, 3 MEDIUM (answered in the story); run 6 edits applied from the test plan |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 19 of 19 criteria covered (about 71 tests); gac-s10a1 and gac-s10a2 must be merged first; gac-s4 is merged |
| H9 | Architecture constraints | ✅ | Populated; no Category E HIGH finding |
| H-E2E | Browser-dependent ACs | — | None: no criterion is CSS-layout-dependent; no end-to-end tooling or RISK-ACCEPT needed |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md, no named regulatory clause |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Injectable adapter wiring | ✅ | Two adapters are introduced: `setReadTenantRulesFile` and `setCheckRepositoryReadable`. (a) The production wiring AC is in gac-s10b1c2 (AC6 two tenants through the real adapter in a child process, AC7 the call under the non-test branch of `server.js`); the story text says gac-s10b1c1 for this, which is stale after the split and is read as gac-s10b1c2. (b) The stubs throw the stated messages (AC13). (c) The implementation plan must name the wiring as a separate task: the coding agent instructions say so. Release rule: gac-s10b1c1 must not be deployed without gac-s10b1c2 (see that story) |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable |
| H-DESIGN | Design colours | — | No screen |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared unstable |
| W3 | MEDIUM review findings | ✅ | Run 5 PASS, 0 HIGH, 3 MEDIUM (answered in the story); every MEDIUM is answered in the story's "Review findings answered" section, none open |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ⚠️ | Open gaps in the plan: real GitHub behaviour (the root listing `.../contents/`, an empty repository answering 404, an organisation approval or single sign-on restriction answering 403) is simulated by a fake local server and can only be seen against real GitHub: a manual smoke step in the story's verification script (b1c2) covers it; a slow response body can exceed the 1500 millisecond timer because the abort timer is cleared once headers arrive (accepted in the story, not tested) |
| Other | Sizing | ⚠️ | 19 criteria, about 71 tests, complexity 3, scope Unstable. The story names its natural cut (resolver AC2 to AC6 and AC16 to AC18 against reader AC7 to AC13). Decided here: not split; it has passed five reviews as one story and a split would renumber criteria. The builder may use two commits (resolver, then reader) in one pull request |
| Other | Timing | ⚠️ | AC11 (a 900 millisecond plus 900 millisecond fake server, bound 2000 milliseconds), N1 and IT14 use real timers and can flake under load. One retry is allowed in IT14 only; the budget logic is also proved without timers in T24 and T25 |
| Other | Existing tests | ⚠️ | Eight existing tests drive the gate confirm with a `productId` and hand-rolled pools. Five (acdg-s1, acdg-s2, das-s1, jrf-s2, s3.3) set no `NODE_ENV` and will refuse once gac-s10b1c1 makes the handler call the resolver. Nothing in this story can break them (the handler does not call the resolver yet). The edit is owned by gac-s10b1c1 (decided here; the two test plans each pointed at the other story) |
| Other | Order of builds | ⚠️ | The product table query is new SQL: `src/web-ui/adapters/fake-test-db.js` must answer it, and the real database column name is `product_id` (verified in the story and the existing fake) |
| Other | Uncertain items | ⚠️ | Not yet accepted by the owner (items A1, A8, A10, A11, A12 in the owner confirmations): 404 for a tenant mismatch, 503 for the platform faults, a null provider treated as GitHub, a file over 1 MB reported as malformed, the 1500 and 2000 millisecond budgets |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Resolve a product's repository for its own tenant and read its rule file through the repository connection - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1a.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1a-test-plan.md
Merge first: gac-s10a1 and gac-s10a2 must be merged first (the resolver calls `interpretTenantRules` and `loadPlatformFloors`).

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s10b1a-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s10b1a-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json (the plan and the review record). A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s10b1a <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Keep governance/check-list.json and scripts/check-gate-list.js true
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run your own tests and every test that reads what you change
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary; never trust a bare artefacts/ or src/ path from earlier output
- Injectable adapter rule (D37): the unwired stubs throw `Adapter not wired: readTenantRulesFile. Call setReadTenantRulesFile() with a real implementation before use.` and `Adapter not wired: checkRepositoryReadable. Call setCheckRepositoryReadable() with a real implementation before use.` The implementation plan must name the production wiring as its own task; this story does not do that task (gac-s10b1c2 does) and must not leave a stub that returns a safe value.
- Read the real wiring first (`server.js` about line 286: `setFetchRepoPath(realFetchRepoPath)` is wired only outside test mode) and build test doubles with the real shapes: file text as a string, a folder as an array of `{ name, path, type, size }`, `new ArtefactNotFoundError(featureSlug, artefactType)` for 404, `new ArtefactFetchError(message, cause)` for other failures, a `TypeError` for a symbolic link.
- Answer order: test mode with no reader wired gives `not-read-test-mode` before any query and before the no-product check; then the tenant check; then `no-product`; then the lookup. A missing pool is `no-repository` only when `DATABASE_URL` is unset, otherwise `lookup-failed`.
- `req.session.accessToken` is the only token field (never `req.session.token`).
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes, once the owner signs off
**Signed off by:** Hamish King, as engineering lead, 2026-12-18. Given in conversation as "Yes" to "As engineering lead, do you sign off gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10c1a, gac-s10c1b and gac-s10c2 to be built, confirming every item in the confirmations file as recommended?" The items confirmed are listed in reference/gac-s10-group-owner-confirmations.md and recorded in decisions.md.
