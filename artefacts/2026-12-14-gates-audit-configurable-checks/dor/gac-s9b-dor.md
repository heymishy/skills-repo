## Definition of Ready: Let a person label a sample of judged outputs, and keep how often the judge agrees

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s9b.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s9b-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s9b-review-2.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-22

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s9b-dor-contract.md, reviewed against the ACs and test plan (B1/D1): no "must not touch" constraint contradicts a file the plan needs.
**schemaDepends:** []
**Merge first:** gac-s8a (store format and check script). A real sample also needs gac-s8c.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 8 acceptance criteria in Given/When/Then form (fewer than 12); out of scope declared; benefit linkage names the metrics |
| H7 | No unresolved HIGH review findings | ✅ | Run 2 (gac-s9b-review-2.md): PASS, no HIGH, no MEDIUM open. Run 1 found MEDIUM findings only; the reviewer is the same AI session, not independent |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 15 numbered tests (T1 to T15) plus 2 non-functional N1 and N2; `schemaDepends` is empty; upstream stories as under Merge first |
| H9 | Architecture constraints | ✅ | Populated, including product constraints 5 and 12 and ADR-013 where they apply |
| H-E2E | Browser-dependent ACs | — | None: no browser-dependent criterion |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md (secrets management and append-only audit rows name gac-s8) |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner |
| H-ADAPTER | Injectable adapter wiring | — | No injectable adapter; the command takes an `io` object for tests, with real defaults. |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable: no schema, no migration (the store is a file) |
| H-DESIGN | Design colours | — | No screen |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ⚠️ | Scope unstable until the owner answers the open questions |
| W3 | MEDIUM review findings | ✅ | All answered in the story |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ⚠️ | The real endpoint's behaviour and the real figures are unproved until gac-s8c; the tests use a stand-in only |
| Other | Open owner questions | ⚠️ | O1: where a person records labels. The smallest honest version is a terminal command that shows one output at a time without the judge verdict and saves pass or fail with the labeller's typed name and date (this story). It needs NO new input screen. A web screen would be a separate, larger story (new route, role rules, protected form, design system and 768 pixel rule). Recommended: the command, because 30 labels are given once by one or two named people and the file is the same if a screen is added later. The cost: the name is typed, not a sign-in; the pull request commit is the second record of who labelled. |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: awaiting sign-off
Story: Let a person label a sample of judged outputs, and keep how often the judge agrees - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s9b.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s9b-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s9b-plan.md, naming any wiring as its own task), skills/tdd or skills/subagent-execution, skills/implementation-review, skills/verify-completion, skills/branch-complete. A step is skipped only when the owner says so, recorded in decisions.md.
- Never call a real model, never use a real key, never make a network request in a build or a test; never run `scripts/refresh-evaluations.js --run`
- Instruct the builder: gac-s8a must be merged first (the store format and check script); never print a judge verdict or score before agreement; strip control characters from everything printed; no network.
- Do not run npm test or scripts/run-all-tests.js in a worktree; run your own tests and every test that reads what you change
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic touches the evidence shown to sceptics, credentials and spend)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** awaiting sign-off
**Signed off by:** not signed off

Sign-off question for the owner: As engineering lead, do you sign off gac-s9b to be built?
