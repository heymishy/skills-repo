## Definition of Ready: Deliver the refusal to the board and the journey page without a database pool, and wire the real reader for two tenants

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1c2.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1c2-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s10b1c-review-5.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-18

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10b1c2-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract has no must-not-touch file list (its out-of-scope list names behaviours and stories, not files), so no file a test in the plan needs is excluded; every file the plan reads or edits is listed in the estimated touch points.
**schemaDepends:** []
**Merge first:** gac-s10b1c1 must be merged first (this story delivers its refusal), and with it gac-s10a1, gac-s10a2, gac-s10b1a and gac-s10b1b.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 9 acceptance criteria in Given/When/Then form; complexity 2; scope Unstable |
| H7 | No unresolved HIGH review findings | ✅ | Reviewed as part of the pre-split story gac-s10b1c: run 5 PASS, 0 HIGH, 3 MEDIUM (answered); the split and the run 6 edits came after, and this half has no review of its own |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 9 of 9 criteria covered (33 tests); gac-s10b1c1 must be merged first; gac-s4 is merged |
| H9 | Architecture constraints | ✅ | Populated; no Category E HIGH finding |
| H-E2E | Browser-dependent ACs | — | None: no criterion is CSS-layout-dependent; no end-to-end tooling or RISK-ACCEPT needed |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md, no named regulatory clause |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Injectable adapter wiring | ✅ | This is the story that carries the injectable adapter rule's wiring parts for gac-s10b1a's two adapters. AC6 and AC7 scope the production wiring: `wireTenantRulesReader()` in `src/web-ui/modules/tenant-rules-wiring.js` is called under the `NODE_ENV !== 'test'` branch of `server.js` (a source scan, because `server.js` cannot be required twice). AC8 proves the unwired stubs throw. AC6 asserts behavioural correctness, not an assigned reference: two tenants with two different files on a local fake GitHub server each get their own, different effective settings through the real adapter, in a child process. The wiring is a separate task from the handler (the instructions below say so). Mock-shape check: the real adapter is read from `artefact-fetcher.js` (five-argument `realFetchRepoPath`, folder mapping) and the fake server serves the exact URLs `.../contents/governance/tenant-rules.json` and `.../contents/` |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable |
| H-DESIGN | Design colours | ✅ | `journey.js`, `products.js` and `kanban-view.js` pass `scripts/check-design-tokens.js --base origin/master` today (run 2026-12-18, existing off-palette colours not counted). This story adds an HTML refusal page, so `hasDesignSystemTrack` should be set to true on its pipeline-state entry (the flag is absent today, which makes the automatic check skip; recorded as a pending action, item E5 in the owner confirmations). Run the command again on every touched file before the pull request; a new file is judged in full. Structure and layout of the page are a manual reviewer judgement against `DESIGN.md`; the page reuses the titled-page pattern the definition-of-ready refusal already uses |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared unstable |
| W3 | MEDIUM review findings | ✅ | Reviewed as part of the pre-split story gac-s10b1c: run 5 PASS, 0 HIGH, 3 MEDIUM (answered); every MEDIUM is answered in the story's "Review findings answered" section, none open |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ⚠️ | Open gaps in the plan, none blocks: the real GitHub root listing, an empty repository (404) and an organisation approval or single sign-on restriction (403) can only be seen against real GitHub (manual smoke step in the verification script, not an acceptance criterion); the page look and the browser's real alert cannot be rendered by plain Node (manual scenarios 8 to 10 in the verification script); two optional manual aids in the test file (`--write-samples <folder>` and `--serve-fake-github <port> <variant>`) are proposed, not criteria: decided here, allowed inside the same test file only, and the verification script's fallback applies if they are absent |
| Other | Guards | ⚠️ | AC4 (the board script shows `reason`) and AC9 (check list and the tests that run it) pass before any edit. Each has a negative control that proves it can fail (U2 for AC4; I22 for AC9) |
| Other | Child process test | ⚠️ | AC6 runs a second Node process with a local fake GitHub server on an ephemeral port: a free port and a few seconds are needed (15 second timeout, the child killed in `finally`). `GITHUB_API_BASE_URL` is read when `artefact-fetcher.js` first loads, so the child sets it before any require and the parent never loads the module for this test. A failure here may be the environment; re-run once before investigating |
| Other | Release order | ⚠️ | Merge before the next production deploy that contains gac-s10b1c1; without this story production refuses every checked confirmation with 503 `reader-not-wired` |
| Other | Review | ⚠️ | Reviewed only as part of the pre-split story; the plan then dropped the unreachable `tenant-mismatch` 404 row from AC3 (the relay refuses another tenant's journey first) |
| Other | Uncertain items | ⚠️ | None open in the plan beyond the manual smoke steps. The relay's treatment of the existing `artefact-commit-failed` 502 is left as it is (stated in the story) |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Deliver the refusal to the board and the journey page without a database pool, and wire the real reader for two tenants - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1c2.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1c2-test-plan.md
Merge first: gac-s10b1c1 must be merged first (this story delivers its refusal), and with it gac-s10a1, gac-s10a2, gac-s10b1a and gac-s10b1b.

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s10b1c2-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s10b1c2-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json (the plan and the review record). A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s10b1c2 <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Keep governance/check-list.json and scripts/check-gate-list.js true
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run your own tests and every test that reads what you change
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary; never trust a bare artefacts/ or src/ path from earlier output
- Injectable adapter rule (D37): the production wiring is its own task in the implementation plan, separate from the relay and page tasks. Wire in a module (`wireTenantRulesReader()`), call it from `server.js` only under `NODE_ENV !== 'test'`, and prove the behaviour in the child process (AC6), not only that a function was assigned.
- The page must use the shared shell with navigation (`renderShellWithNav` from `routes/products.js`) when a pool is available, as the existing definition-of-ready page does; that is the most common web-ui defect in this repository. Escape the message and keep the back link. Send the page with the refusal's status.
- Do not edit `src/web-ui/views/kanban-view.js`. If a test shows the board script needs a change, stop and ask the owner: that is a new decision.
- Run `node scripts/check-design-tokens.js <file> --base origin/master` on `journey.js`, `products.js`, `server.js` and `tenant-rules-wiring.js` before the pull request, and `node scripts/check-journey-fixture-usage.js tests/check-gac-s10b1c2-relay-wiring.js`.
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes, once the owner signs off
**Signed off by:** Hamish King, as engineering lead, 2026-12-18. Given in conversation as "Yes" to "As engineering lead, do you sign off gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10c1a, gac-s10c1b and gac-s10c2 to be built, confirming every item in the confirmations file as recommended?" The items confirmed are listed in reference/gac-s10-group-owner-confirmations.md and recorded in decisions.md.
