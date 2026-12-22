## Definition of Ready: Show the checks an organisation has added in the gates view, labelled as the organisation's and apart from the platform's

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18d.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18d-test-plan.md
**Verification script:** artefacts/2026-12-14-gates-audit-configurable-checks/verification-scripts/gac-s18d-verification.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s18d-review-1.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-22

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s18d-dor-contract.md, reviewed against the ACs and test plan (B1/D1, the CLAUDE.md rule that the contract must not exclude a file the test plan needs): no mismatch found. The contract's will-not-be-built list names behaviours and the files `governance/check-list.json`, `gates-picture.js`, `gates-svg.js`, `src/enforcement/*`, `routes/gates.js` and `server.js`; the test plan asserts against `governance/check-list.json` and the picture only that they are unchanged (T34), against `src/enforcement/tenant-rules.js` and `added-checks.js` only that they are unchanged (H6), and nothing in it needs any of the others edited. The edits the plan does need (`gates-settings.js`, `capability-matrix.json`) are in the contract.
**schemaDepends:** []

**Merge first:** gac-s18c (the resolver carries `addedChecks` in every state) and gac-s11a (creates `gates-check-rows.js`). Neither is built yet; this story must not start before both are merged. Tests T5, T27, T28 and T29 use the real resolver and fail until gac-s18c is merged.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | PASS | 8 acceptance criteria in Given/When/Then form; complexity 2; scope Stable |
| H7 | No unresolved HIGH review findings | PASS | Run 1 found 1 HIGH (a rejected entry would be listed twice), fixed; run 2 PASS, 0 HIGH, 0 MEDIUM, 2 LOW. Written by the same AI session as the story: not independent |
| H8, H8-ext | Test coverage, schema dependencies | PASS | 8 of 8 criteria covered by 34 numbered tests, 1 non-functional, 5 browser and 6 hygiene tests; `schemaDepends` is empty |
| H9 | Architecture constraints | PASS | Populated; ADR-013 (display only), MC-SEC-01, the design system, the carry-forward points of 2026-12-22 |
| H-E2E | Browser-dependent ACs | PASS | AC7 is CLASSIFIED as an AUTOMATED VISUAL REGRESSION TEST: `tests/e2e/gac-s18d-org-checks.spec.js` (named in the contract), geometry assertions at 320, 767, 768 and 1024 pixels, 2 pixel tolerance. RISK-ACCEPT is not chosen |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | PASS | Confidential; profile at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md; security (T23 to T30) and accessibility (N1) each have a test; performance is None identified |
| H-GOV | Discovery has a named approver | PASS | Hamish King, Platform Owner (discovery approved 2026-12-16) |
| H-ADAPTER | Injectable adapter wiring | PASS (not applicable) | No adapter or stub is added. T29 runs the real resolver for two organisations and asserts different blocks |
| H-INF, H-MIG | Infrastructure and migration | n/a | None |
| H-DESIGN | Design colours | PASS | The pipeline-state entry must carry `hasDesignSystemTrack: true` (the orchestrator sets it; see the state commands). `node scripts/check-design-tokens.js` is run on `gates-org-checks.js` and `gates-settings.js` (H1) |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | OK | Declared stable |
| W3 | MEDIUM review findings | OK | 1-M1 to 1-M4 applied to the story |
| W4 | Verification script reviewed | WARN | Not yet read by the owner. 7 scenarios; scenario 7 is a one time post-merge check in the real page |
| W5 | Uncertain test gaps | WARN | (a) Playwright has not run on this block. (b) The real resolver of gac-s18c is not yet built, so T5, T27, T28 and T29 cannot be run before it merges. (c) A resolver double that omits `addedChecks` (before gac-s18c) is covered by T12 only |
| Other | Heads-up for gac-s13 | WARN | gac-s13 (signed off) shows `ciChecks` rejected entries in its own block, but the old `Rejected` list also lists them; it will show each twice unless gac-s13 leaves them out of the old list the way this story does for `addedChecks`. gac-s13's contract does not say so. Raise before gac-s13 is built |
| Other | Shared edits | WARN | `gates-settings.js` is also edited by gac-s11a (an export and a link), gac-s13 and gac-s5b; whichever merges later keeps both additions |

## Open questions for the owner (each with a recommended answer)

Q1. A rejected added check is shown once, in the new block, and the old `Rejected` list stops showing `addedChecks` rejections. Recommended: yes (the alternative shows each twice with different wording). Consequence of no: the new block shows no rejected entries and the old list keeps them.
Q2. The id is shown with the reserved prefix, `org-check:<name>`, as the results record it. Recommended: yes (it makes a name that looks like a platform check visibly different). Consequence of no: the bare name is shown and T25 changes.
Q3. The layout classification: an automated visual test with geometry assertions. Recommended: yes.
Q4. The fixed sentences `Your organisation has added no checks.` (the owner's own text from the story), `Hash of the file in force:`, `These checks are judged when a stage is confirmed on the web.`, `A check marked "not judged" did not run when the stage was confirmed, and it does not block, even if its mode is block.` (added by the owner, see the amendment below), `The rest of the file applies.` and the label `organisation's check` are proposed here and not yet seen by the owner. Recommended: accept.

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Show the checks an organisation has added in the gates view, labelled as the organisation's and apart from the platform's - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18d.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18d-test-plan.md
Contract: artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s18d-dor-contract.md

Do not start until the owner has signed off below. Merge first: gac-s18c and gac-s11a.

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s18d-plan.md; name the new module and the settings block edit as separate tasks), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s18d-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json. A step is skipped only when the owner says so, and only then is `Skip: gac-s18d <artefact-id>, approved by <name>` written in decisions.md.
- Do not run npm test or scripts/run-all-tests.js in a worktree; run only your own tests with NODE_PATH set to the main node_modules: tests/check-gac-s18d-org-checks-view.js (new) and the unchanged files in the contract, plus the capability matrix test.
- Confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn.
- Read the BUILT `buildSettingsView` and `renderRejections` in src/web-ui/modules/gates-settings.js, the resolver in src/web-ui/modules/tenant-rules.js as gac-s18c left it, and src/web-ui/modules/gates-check-rows.js as gac-s11a built it, before editing. Display only: interpret nothing; use the rows module for every entry and rejection.
- Escape every value with escHtml (a message that is the empty string is shown as no message; a rejection's setting and given value are escaped); tokens only in styles; one breakpoint, 768px, stacked at 768 pixels and below.
- Leave out of the old Rejected list only settings equal to `addedChecks` or starting `addedChecks[`; list every other rejection as before.
- Do not edit governance/check-list.json, routes/gates.js, server.js, src/enforcement/* or playwright.config.js; run `node scripts/check-gate-list.js` (expect OK) and `node scripts/check-design-tokens.js <file> --base origin/master` on the two view files (exit 0). Add one entry to tests/e2e/capability-matrix.json.
- Tests: save and restore process.env.NODE_ENV; reset the reader doubles and the rules cache in a finally; build objects by hand for state cases and use the real reader and resolver where the plan says REAL.
- Do not claim the browser spec passed unless you ran it and saw it pass.
- Open a draft pull request with `Fixes` only if a tracking issue exists; do not mark it ready for review.

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Sign off all four as recommended" to "As engineering lead, do you sign off all four to be built on those recommended answers?" (gac-s11a, gac-s11b, gac-s18d and gac-s18e, on the recommended answers to the owner questions of each definition of ready as put to the owner: gac-s11a any signed-in person who can open the gates view may use the read-only check, viewers included, a request body limit of 65536 bytes, a form page and a result page linked from the settings block, and an automated geometry layout test; gac-s11b a cache per signed-in person and product, the newest 30 open pull requests read and at most 10 shown plus the newest merged change, the new two-request GraphQL adapter, a geometry layout test and the proposed fixed sentences, with the owner's own wording merged by the person who proposed it, with no approval recorded used as written; gac-s18d a rejected entry shown once in the new block, the id shown as org-check:<name>, a geometry layout test and the proposed wording; gac-s18e the advisory lines added in bin/skills, the web's gate-to-stage mapping, only definition of ready reported in CI, control characters escaped and lines cut at 300 characters, and the wording (blocks on the web only) on a failing block check). The reviews of these four stories were written by the same AI session that wrote them and are not independent; the owner was told this before answering.

**Owner amendment 2026-12-22:** the owner answered "Add my proposed sentence (Recommended)" to the question which wording to add about a check that could not be judged, so the block carries one more fixed sentence, shown once under `These checks are judged when a stage is confirmed on the web.` and only when the block lists added checks (the condition of that sentence): `A check marked "not judged" did not run when the stage was confirmed, and it does not block, even if its mode is block.` The story (AC1), this definition of ready, the contract and the test plan (T9a) were amended to match; the sign-off above is unchanged and records the earlier answers. Source: decisions.md, entry "gac-s18d gains one fixed sentence about checks that were not judged".
