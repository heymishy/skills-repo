## Definition of Ready: Show an organisation's own rule file text inside the gates view

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s19.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s19-test-plan.md
**Verification script:** artefacts/2026-12-14-gates-audit-configurable-checks/verification-scripts/gac-s19-verification.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s19-review-2.md (run 1 of the placeholder is review/gac-s19-review-1.md)
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-21

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s19-dor-contract.md, reviewed against the ACs and test plan (B1/D1, the CLAUDE.md rule that the contract must not exclude a file the test plan needs): no mismatch found. The contract has no must-not-touch list; its not-edited list is `src/web-ui/routes/gates.js`, `src/web-ui/server.js`, `playwright.config.js` and `governance/check-list.json`, and the test plan has zero assertions that need any of them to change (T22, T23 and T5 call `handleGetGates` but assert only its output; hygiene test H3 asserts that `routes/gates.js` and `server.js` do not mention the new module; the spec is served through `page.route`). Every file the plan needs is listed as edited or new: the resolver, the enforcement normaliser export, the new render module, `gates-settings.js`, the `FIELDS` list of the gac-s10b1a test, and the two new test files.
**schemaDepends:** []

**Merge first:** nothing blocks. gac-s10b1a, gac-s10b1b, gac-s10b2b1, gac-s10b2b2, gac-s10c4a and gac-s10c4b are merged on master (their definition of done files exist in `dod/`). The builder reads the BUILT `buildSettingsView` and `resolveTenantRules` before editing. No release ordering: this story adds display only and holds no claim that another unmerged story must satisfy.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | PASS | 9 acceptance criteria in Given/When/Then form (AC1 to AC9); out of scope declared; benefit linkage names Metric 5 and the Tier 3 exposure metric; complexity 2; scope Stable |
| H7 | No unresolved HIGH review findings | PASS | Run 2: 0 HIGH, 3 MEDIUM (2-M1 and 2-M2 applied to the story text, 2-M3 is an open owner choice), 4 LOW. Run 1 had 2 HIGH, both resolved (grant mechanism: parked by the owner on 2026-12-21; text source: the `text` field) |
| H8, H8-ext | Test coverage, schema dependencies | PASS | 9 of 9 criteria covered by 32 unit and integration tests, 5 browser tests, 5 hygiene tests and 3 non-functional tests; `schemaDepends` is empty |
| H9 | Architecture constraints | PASS | ADR-012 (no new fetch), ADR-013 (the normaliser sits in the shared package; nothing interprets a rule), MC-SEC-01 (escaped plain text), product constraints 2 and 5; populated in the story |
| H-E2E | Browser-dependent ACs | PASS | AC9 is layout-dependent and is CLASSIFIED as an AUTOMATED VISUAL REGRESSION TEST: `tests/e2e/gac-s19-rule-text-view.spec.js` (named in the contract) at 320, 767, 768 and 1024 pixels with a 2 pixel tolerance; geometry assertions rather than a screenshot comparison, as the owner approved for gac-s10c4b (this choice is repeated as a question below). RISK-ACCEPT is the permitted alternative and is not chosen: no `decisions.md` entry and no post-deployment smoke action item are needed. Playwright could not be run at planning time |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | PASS | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md; security (T6 to T8, T24), accessibility (T2, N2) and performance (N3) each have a test; audit is not applicable (display only) |
| H-GOV | Discovery has a named approver | PASS | Hamish King, Platform Owner (discovery approved 2026-12-16) |
| H-ADAPTER | Injectable adapter wiring | PASS (not applicable) | The story adds no injectable adapter and no stub. It uses the existing reader and cache through the resolver, whose production wiring exists in `server.js` (gac-s10b1c2, merged). Rule 4 (behaviour, not assignment) is honoured: T5, T20 and T24 run the real resolver and cache against reader doubles and assert what is shown and what is withheld, so a person whose own token cannot read the repository is proved to get no text |
| H-INF, H-MIG | Infrastructure and migration | n/a | No new infrastructure, no migration, no schema change |
| H-DESIGN | Design colours | PASS | The pipeline-state entry must carry `hasDesignSystemTrack: true` (the story states it; the orchestrator sets the entry, see the state commands). The story adds no colour; H2 asserts no colour literal. `node scripts/check-design-tokens.js <file> --base origin/master` is still run on the two changed view files at build, and must exit 0. Structural 768 pixel compliance is the platform owner's manual review against `DESIGN.md`, not the builder's to declare |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | OK | Declared stable |
| W3 | MEDIUM review findings | WARN | 2-M1 and 2-M2 applied. 2-M3 (320 pixel scope) is an owner choice below. LOW: 2-L1 the text is in the page source while the section is closed; 2-L2 unauthenticated requests are `authGuard`'s and untested here; 2-L3 the benefit-metric matrix row for the Tier 3 exposure metric does not yet list gac-s19; 2-L4 times are raw ISO 8601 strings, as gac-s10c4a |
| W4 | Verification script reviewed | WARN | Not yet read by the owner. 8 scenarios; scenario 8 is a manual layout cross check that supplements and never replaces E1 to E5 |
| W5 | Uncertain test gaps | WARN | (a) Playwright has never run on this page; the first run may need the spec adjusted for real rendering within its stated scope. (b) The real GitHub reader is not exercised by these tests; no real repository behaviour is claimed. (c) T11's reading (the settings block holds the reason zero times) assumes the notice module is outside that unit test |
| Other | Wording and shape proposed, not yet approved | WARN | The summary text, the three line labels (`Schema version:`, `Hash (SHA-256 of this text):`, `Read at:`), the over limit sentence and the `details` disclosure are proposed in this definition, not yet seen by the owner (questions below) |
| Other | Existing tests scanning for file text | WARN | If a test that scans the gates page for a canary file text now fails because the page holds text on purpose, the builder amends it and lists the amendment in the pull request (contract assumption 4) |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Show an organisation's own rule file text inside the gates view - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s19.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s19-test-plan.md
Contract: artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s19-dor-contract.md

Do not start until the owner has signed off below. Merge first: nothing; the upstream stories are on master.

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s19-plan.md; name the resolver change, the render module and the builder call as separate tasks), skills/tdd or skills/subagent-execution, skills/implementation-review (record saved as gac-s19-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json.
- Do not run npm test or scripts/run-all-tests.js in a worktree; run only your own tests with NODE_PATH set to the main node_modules: tests/check-gac-s19-rule-text.js (new), tests/check-gac-s10b1a-resolve-tenant-rules.js, tests/check-gac-s10c4a-gates-settings.js, tests/check-gac-s10c4b-gates-states.js, tests/check-gac-s10b2b1-gates-view-notices.js, tests/check-gac-s10b2b2-refresh-link-and-memo.js, tests/check-gac-s10b2a-rule-columns.js, tests/check-gac-s2-gates-view.js and tests/check-gac-s3-gate-panel.js, each passing; run the spec with `npx playwright test tests/e2e/gac-s19-rule-text-view.spec.js` and report the real result, including any failure, in the pull request. Keep each new test file under about 30 seconds.
- Confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn.
- Read the BUILT resolver `src/web-ui/modules/tenant-rules.js` and `buildSettingsView` in `src/web-ui/modules/gates-settings.js` first. Add `text` as the fourteenth field of the resolver's `build()`: the normalised string for `file` and for `malformed` within 10240 bytes, otherwise `null`. Export the normaliser from `src/enforcement/tenant-rules.js` (decode as UTF-8 without throwing). Do not add a fetch, a cache field or a log line. Do not store the text in a recorded result or the view memo.
- Render with `escHtml` from `src/web-ui/utils/html-shell` only (never `routes/gates.js`); tokens only in styles (no colour literal); `pre` with `tabindex="0"`, an `aria-label` naming the file, wrapping long unbroken text and scrolling inside its own box; one breakpoint, 768px. Use the exact words in the contract.
- Do not edit src/web-ui/routes/gates.js, src/web-ui/server.js, playwright.config.js or governance/check-list.json; run `node scripts/check-gate-list.js` and expect OK, and `node scripts/check-design-tokens.js <file> --base origin/master` on the two changed view files (exit 0).
- Tests: the real resolver tests save and restore process.env.NODE_ENV, call setReadTenantRulesFile(null), setCheckRepositoryReadable(null) and resetRulesCache() in a finally; reader doubles return the real adapter shapes ({ outcome: 'text', text }, { outcome: 'too-large' }, { outcome: 'readable' }, { outcome: 'unreadable', class }); give handleGetGates a hash double returning null.
- Do not claim the browser spec passed unless you ran it and saw it pass. Do not claim real repository behaviour was proved.
- Open a draft pull request with `Fixes` only if a tracking issue exists; do not mark it ready for review.

Oversight level: High
```

## Sign-off

**Oversight level:** High (the story shows an organisation's own file, so the exposure test and the sign-off matter)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-21. Given in conversation as "Sign off on all five as recommended" to "As engineering lead, do you sign off gac-s19 to be built on those five recommended answers?" (the five owner questions of this definition of ready, each taken as the recommended answer stated against it: (1) the text in a closed disclosure at the bottom of the settings block with no link from a gate; (2) any signed-in person of the organisation whose own sign-in can read the repository may see it, viewers included; (3) the layout test is geometry checks at 320, 767, 768 and 1024 pixels with only the container checked at 320; (4) the wording as written in this definition of ready; (5) the resolver gains a fourteenth field, text).

Sign-off question for the owner: As engineering lead, do you sign off gac-s19 to be built?

**Owner questions (none blocks reading; answer with the sign-off):**
1. Where the text appears. Recommendation: a closed disclosure at the bottom of the settings block, no new route and no link from a gate (the current view has no gate-to-organisation-file link, because gate panels link only to files the check list cites and the file belongs to a product, not a gate). Consequence of no: a separate page or a link from each gate adds a route, an address and a path guard, and enlarges the story.
2. Whether any signed-in person of the organisation, including a viewer role, may see the text. Recommendation: yes, as the gates view and the settings table already show the same organisation's values to them, and the person's own sign-in must be able to read the repository. Consequence of no: the story needs a role check (`mayConfirm` exists as a seam).
3. How the layout test is judged: geometry assertions at 320, 767, 768 and 1024 (accepted for gac-s10c4b), and at 320 only the block's container, not the whole page. Recommendation: accept both (the whole page at 320 is a separate later item). Consequence of no: a screenshot baseline, or the existing diagrams fixed first.
4. The words: `Rule file text (governance/tenant-rules.json)`, `Schema version:`, `Hash (SHA-256 of this text):`, `Read at:` (an ISO 8601 UTC string, as the hash line of gac-s10c4a) and `The file text is not shown: the file is over the 10 KB limit.` Recommendation: accept as written.
5. Adding `text` as a fourteenth field of the resolver's result (changing the gac-s10b1a field list test). Recommendation: accept; it is the smallest way to avoid a second read path. Consequence of no: a second accessor on the cache, which duplicates the per person check the cache enforces.
