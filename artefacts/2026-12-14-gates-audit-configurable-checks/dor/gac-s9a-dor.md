## Definition of Ready: Show each AI check's reliability on the gate panel, and whether people have checked the judge

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s9a.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s9a-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s9a-review-2.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-22

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s9a-dor-contract.md, reviewed against the ACs and test plan (B1/D1): no "must not touch" constraint contradicts a file the plan needs.
**schemaDepends:** []
**Merge first:** gac-s8a (`eval-store.js` and the configuration); gac-s3 is merged. Real figures need gac-s8c.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 10 acceptance criteria in Given/When/Then form (fewer than 12); out of scope declared; benefit linkage names the metrics |
| H7 | No unresolved HIGH review findings | ✅ | Run 2 (gac-s9a-review-2.md): PASS, no HIGH, no MEDIUM open. Run 1 found MEDIUM findings only; the reviewer is the same AI session, not independent |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 18 unit tests (T1 to T18, numbered with gaps for the integration tests T15 and T16), 6 browser tests E1 to E6 and 2 non-functional N1 and N2; `schemaDepends` is empty; upstream stories as under Merge first |
| H9 | Architecture constraints | ✅ | Populated, including product constraints 5 and 12 and ADR-013 where they apply |
| H-E2E | Browser-dependent ACs | ✅ | AC7 and AC8 are classified as an AUTOMATED VISUAL REGRESSION TEST: tests/e2e/gac-s9a-gate-reliability.spec.js at 320, 767, 768 and 1024 pixels, 2 pixel tolerance, RISK-ACCEPT not chosen |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md (secrets management and append-only audit rows name gac-s8) |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner |
| H-ADAPTER | Injectable adapter wiring | — | No new stub adapter: the evidence reader has a real default (it reads files) and a seam in `opts` and `deps` for tests. T15 runs the real default reader. |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable: no schema, no migration (the store is a file) |
| H-DESIGN | Design colours | ✅ | hasDesignSystemTrack must be true on the pipeline-state entry (see the state commands in the report); the builder runs `node scripts/check-design-tokens.js <file> --base origin/master` on each changed file and before the pull request |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ⚠️ | Scope unstable until the owner answers the open questions |
| W3 | MEDIUM review findings | ✅ | All answered in the story |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ⚠️ | Playwright was not run at planning time; the browser spec has never run against a built page |
| Other | Open owner questions | ⚠️ | O6: the gate headline words `Measured`, `Uncovered` and `Not measured` (recommended: accept). O7: B2 classification: geometry assertions as the automated visual test, at 320 only the panel container (recommended: accept, as accepted for gac-s10c4b). The manual structural review of the markup against the 768 pixel rule of DESIGN.md is yours (verification script scenario 7). |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Show each AI check's reliability on the gate panel, and whether people have checked the judge - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s9a.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s9a-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s9a-plan.md, naming any wiring as its own task), skills/tdd or skills/subagent-execution, skills/implementation-review, skills/verify-completion, skills/branch-complete. A step is skipped only when the owner says so, recorded in decisions.md.
- Never call a real model, never use a real key, never make a network request in a build or a test; never run `scripts/refresh-evaluations.js --run`
- Instruct the builder: gac-s8a must be merged first (it supplies `eval-store.js` and the configuration); the empty-store panel must be byte-identical to today's (tests/check-gac-s3-gate-panel.js passes unchanged); run `node scripts/check-design-tokens.js <file> --base origin/master` on every changed file that holds CSS or markup colours at build and before the pull request; every stored string is escaped; report the Playwright result honestly, including a failure; do not claim it passed unless you ran it.
- Do not run npm test or scripts/run-all-tests.js in a worktree; run your own tests and every test that reads what you change
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic touches the evidence shown to sceptics, credentials and spend)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Sign off all four as recommended" to "As engineering lead, do you sign off gac-s8a, gac-s8b, gac-s9a and gac-s9b to be built on those recommended answers?" (the recommended answers O1 to O8 as put to the owner: O1 labels are recorded by a command and not a web screen; O2 results in an append-only file in governance/; O3 the first real run covers only the discovery, definition and implementation-plan cases; O4 pass mark 0.7 with 3 trials; O5 haiku assumed for implementation-plan and definition-of-done, which changes the cost estimate; O6 gate headline words Measured, Uncovered and Not measured; O7 geometry-only layout test with only the panel container checked at 320 pixels; O8 the owner's own real run happens after gac-s8b merges). The reviews of these four stories were written by the same AI session that wrote them and are not independent; the owner was told this before answering.

Sign-off question for the owner: As engineering lead, do you sign off gac-s9a to be built?
