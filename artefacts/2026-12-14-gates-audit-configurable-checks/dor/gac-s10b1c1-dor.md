## Definition of Ready: Refuse the move on, in the gate confirm and the stories route, when an organisation's rule file cannot be read or is malformed

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1c1.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1c1-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s10b1c-review-5.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-18

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10b1c1-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract has no must-not-touch file list (its out-of-scope list names behaviours and stories, not files), so no file a test in the plan needs is excluded; every file the plan reads or edits is listed in the estimated touch points.
**schemaDepends:** []
**Merge first:** gac-s10b1a and gac-s10b1b must be merged first (the handler calls `resolveTenantRules`, which holds the cache), and with them gac-s10a1 and gac-s10a2. Do not deploy this story to production without gac-s10b1c2 (see Release order in the warnings).

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 14 acceptance criteria in Given/When/Then form; complexity 3; scope Unstable |
| H7 | No unresolved HIGH review findings | ✅ | Reviewed as part of the pre-split story gac-s10b1c: run 5 PASS, 0 HIGH, 3 MEDIUM (answered); the split into c1 and c2 and the run 6 edits came after, and this half has no review of its own |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 14 of 14 criteria covered (68 tests); gac-s10b1a and gac-s10b1b must be merged first; gac-s4 is merged |
| H9 | Architecture constraints | ✅ | Populated; no Category E HIGH finding |
| H-E2E | Browser-dependent ACs | — | None: no criterion is CSS-layout-dependent; no end-to-end tooling or RISK-ACCEPT needed |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md, no named regulatory clause |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Injectable adapter wiring | — | No adapter introduced here. It uses the two adapters of gac-s10b1a; their production wiring and the two-tenant behavioural test are gac-s10b1c2 (AC6, AC7). Because this story makes a refusal depend on the adapter being wired, the release rule below applies |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable |
| H-DESIGN | Design colours | — | No screen: the refusal is JSON and plain text. `journey.js` passes `scripts/check-design-tokens.js --base origin/master` today (run 2026-12-18); the HTML page for the refusal is gac-s10b1c2 |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared unstable |
| W3 | MEDIUM review findings | ✅ | Reviewed as part of the pre-split story gac-s10b1c: run 5 PASS, 0 HIGH, 3 MEDIUM (answered); every MEDIUM is answered in the story's "Review findings answered" section, none open |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ⚠️ | Open gaps in the plan: the log destination for the refusal event is not stated (decided here: the server log through the console as one JSON line, as the story's run 6 note says); the `ideate` and `design` rows of AC2 may need a richer fixture than the plan assumed (the assertion, no read and no refusal, stays; the builder completes the fixture); `NODE_ENV` changes inside one process (set and restore around each call) |
| Other | Release order (important) | ⚠️ | Once this story merges, every checked confirmation for a product with a connected repository calls the resolver. Until gac-s10b1c2 wires the real reader, production gives `reader-not-wired` and refuses with 503. Decided here: merge this story and gac-s10b1c2 before the next production deploy (or deploy them together), and ideally gac-s10c1a too. The story itself says it ships with gac-s10c1a or that story follows promptly |
| Other | Five existing tests will break | ⚠️ | tests/check-acdg-s1-commit-guard.js, check-acdg-s2-durability-signal.js, check-das-s1-commit-artefact-git-fallback.js, check-jrf-s2-register-product-feature-journeys.js and check-s3.3-advisory-wip-limits.js drive the confirm with a `productId` and set no `NODE_ENV`; the full test runner does not set it either. This story owns the edit: one line each setting test mode if unset (the same pattern the owner approved for four tests in gac-s4, decisions.md 2026-12-18), or a wired reader and a pool that answers the new query. The owner's say-so is asked at sign-off (item E2 in the owner confirmations). The three tests that already set `NODE_ENV` (dcuf-s1, wsap-s3, wsd-s4) need no edit |
| Other | Sizing | ⚠️ | 14 criteria but 68 tests; the handler is on the path of every checked confirmation and fails closed. Complexity 3, scope Unstable |
| Other | Review | ⚠️ | The story was reviewed before the split; the plan then pinned its names and sentences (run 6). Recommended: the owner accepts that, or asks for a short review pass of the two halves |
| Other | Guards | ⚠️ | AC14 (check list and the tests that run it) passes before any edit; negative control T60 moves a cited line in memory and proves the check can fail. It is a guard, not a test of new behaviour |
| Other | Uncertain items | ⚠️ | Not yet accepted by the owner (items A1, A2, A8, A18 in the owner confirmations): 404 for a tenant mismatch, 422 for a file that is not a plain file, 503 for lookup-failed and the other platform faults, the stories guard acting only after a completed definition |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Refuse the move on, in the gate confirm and the stories route, when an organisation's rule file cannot be read or is malformed - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1c1.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1c1-test-plan.md
Merge first: gac-s10b1a and gac-s10b1b must be merged first (the handler calls `resolveTenantRules`, which holds the cache), and with them gac-s10a1 and gac-s10a2. Do not deploy this story to production without gac-s10b1c2 (see Release order in the warnings).

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s10b1c1-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s10b1c1-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json (the plan and the review record). A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s10b1c1 <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Keep governance/check-list.json and scripts/check-gate-list.js true
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run your own tests and every test that reads what you change
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary; never trust a bare artefacts/ or src/ path from earlier output
- Verify the target checkout before every edit: once the worktree for this story exists, confirm the absolute path includes `.worktrees/<slug>/` (this repository's rule, broken twice in the `rcfc-s1` story).
- The read applies only to `STAGE_GATES` stages (discovery, benefit-metric, definition, test-plan, definition-of-ready) and is placed outside `if (!session._stageDone)` because production reaches this handler with `_stageDone` already true (AC10 and AC11 test both).
- Statuses are fixed: malformed 422; `repository-not-visible` and `fetch-failed` 502; `timeout` 504; `not-a-file` 422; `tenant-mismatch` 404; `reader-not-wired`, `product-not-found`, `provider-unsupported` and `lookup-failed` 503. Never 403 (the board relay turns 403 into the security token message). The refusal comes before `runAndRecord`, so nothing is recorded. The log line carries no token, raw path or file text.
- Edit the five existing tests only after the owner's approval is recorded in decisions.md; run each of the eight audited tests individually (do not run the whole suite in the worktree).
- Run `node scripts/check-journey-fixture-usage.js tests/check-gac-s10b1c1-confirm-refusal.js` and `node scripts/check-design-tokens.js src/web-ui/routes/journey.js --base origin/master` before the pull request.
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes, once the owner signs off
**Signed off by:** Hamish King, as engineering lead, 2026-12-18. Given in conversation as "Yes" to "As engineering lead, do you sign off gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10c1a, gac-s10c1b and gac-s10c2 to be built, confirming every item in the confirmations file as recommended?" The items confirmed are listed in reference/gac-s10-group-owner-confirmations.md and recorded in decisions.md.
