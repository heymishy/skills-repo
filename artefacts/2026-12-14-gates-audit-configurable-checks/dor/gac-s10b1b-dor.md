## Definition of Ready: Cache the organisation's rule file per organisation and repository, and let a person refresh it

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1b.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1b-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s10b1b-review-5.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-18

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10b1b-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract has no must-not-touch file list (its out-of-scope list names behaviours and stories, not files), so no file a test in the plan needs is excluded; every file the plan reads or edits is listed in the estimated touch points.
**schemaDepends:** []
**Merge first:** gac-s10b1a must be merged first (the cache wraps `resolveTenantRules` and uses the reader seams), and with it gac-s10a1 and gac-s10a2.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 21 acceptance criteria in Given/When/Then form; complexity 3; scope Stable |
| H7 | No unresolved HIGH review findings | ✅ | Run 5 PASS, 0 HIGH, 4 MEDIUM (answered in the story); run 6 edits applied from the test plan |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 21 of 21 criteria covered (56 tests); gac-s10b1a must be merged first; gac-s4 is merged |
| H9 | Architecture constraints | ✅ | Populated; no Category E HIGH finding |
| H-E2E | Browser-dependent ACs | — | None: no criterion is CSS-layout-dependent; no end-to-end tooling or RISK-ACCEPT needed |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md, no named regulatory clause |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Injectable adapter wiring | — | No new adapter: it uses the two seams gac-s10b1a introduces. `setClock(fn)` is a test seam whose default is the real clock, so nothing masks a misconfiguration |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable |
| H-DESIGN | Design colours | — | No screen. The refresh route answers redirects only; the button and its notices are gac-s10b2b |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared stable |
| W3 | MEDIUM review findings | ✅ | Run 5 PASS, 0 HIGH, 4 MEDIUM (answered in the story); every MEDIUM is answered in the story's "Review findings answered" section, none open |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ⚠️ | Open gaps in the plan: no inspection of stored keys and values (decided here: a read-only `_entriesForTest()` export is allowed but not required; N3 uses canaries and a source scan); test U7 (a too-large result is cached) is an interpretation: the story caches any completed read including a malformed file, and a too-large file is reported as malformed, so it is cached until expiry or refresh; a real two-machine deployment cannot be run (the verification script says it is untested; the recorded hash says which copy was used) |
| Other | Sizing | ⚠️ | 21 criteria, the largest in the group, 56 tests, complexity 3: a cache with single flight, a per-person reachability record, and a rate-limited state-changing route. Decided here: not split (five reviews passed it as one); the builder may commit the cache, then the route, in one pull request |
| Other | Timing | ⚠️ | N1 (a cached read with a valid reachability record adds under 50 milliseconds, median of 21 runs) is a real-time measurement on a shared machine and can flake; re-run before treating as a defect |
| Other | Concurrency tests | ⚠️ | AC5, AC16 and AC17 depend on which concurrent call reaches the reader first; the tests read the token the reader actually saw and derive expectations from it, so they do not rely on order. Treat an intermittent failure here as a real defect, not a flake |
| Other | Nothing for a person to press yet | ⚠️ | The refresh button is drawn by gac-s10b2b; until it ships no person can use the route and nothing in gac-s10b1c1 tells anyone to press one |
| Other | Lag | ⚠️ | A confirmation can use a copy up to 5 minutes old in either direction, per server process; with several server machines two machines can serve different versions for up to 5 minutes (accepted, decisions.md). A cached `no-file` hides a newly added file for up to 5 minutes |
| Other | Uncertain items | ⚠️ | Not yet accepted by the owner (items A9, A13, C3 in the owner confirmations): the per-person 60 second reachability check, the 30 second refresh limit, the per-process cache across machines |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Cache the organisation's rule file per organisation and repository, and let a person refresh it - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1b.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1b-test-plan.md
Merge first: gac-s10b1a must be merged first (the cache wraps `resolveTenantRules` and uses the reader seams), and with it gac-s10a1 and gac-s10a2.

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s10b1b-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s10b1b-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json (the plan and the review record). A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s10b1b <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Keep governance/check-list.json and scripts/check-gate-list.js true
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run your own tests and every test that reads what you change
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary; never trust a bare artefacts/ or src/ path from earlier output
- The refresh route is a state-changing POST: guard it with `_csrf.csrfGuard` and `requireNonViewer` exactly as `handlePostGateConfirm` is placed in `server.js`; the product id arrives in the form field `product` and must be a UUID of a product of the person's own tenant, otherwise 404 with no redirect and no revealing difference between not found and another tenant's.
- The cache holds text for the organisation but never proves the current person can read the repository: a cache hit without a valid per-person record triggers one `checkRepositoryReadable` call with that person's own token; a failure gives `unreadable` with no text, note or settings. An unreadable result is never cached and never replaces an entry. No token appears in a key or value.
- `server.js` cannot be required twice in one process: verify the registration by a source scan (as the gac-s4 AC8 test does), not by a second require.
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes, once the owner signs off
**Signed off by:** Hamish King, as engineering lead, 2026-12-18. Given in conversation as "Yes" to "As engineering lead, do you sign off gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10c1a, gac-s10c1b and gac-s10c2 to be built, confirming every item in the confirmations file as recommended?" The items confirmed are listed in reference/gac-s10-group-owner-confirmations.md and recorded in decisions.md.
