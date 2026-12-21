## Definition of Ready: Run the first real refresh, once, with the platform owner's approval of the cost

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8c.md
**Test plan reference:** None: nothing is built (see the verification script)
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s8c-review-1.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-22

**Contract:** Not applicable: no build.
**schemaDepends:** []
**Merge first:** gac-s8a and gac-s8b, and the owner's approval of the estimate.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 3 acceptance criteria in Given/When/Then form (fewer than 12); out of scope declared; benefit linkage names the metrics |
| H7 | No unresolved HIGH review findings | ✅ | Run 2 (gac-s8c-review-1.md): PASS, no HIGH, no MEDIUM open. Run 1 found MEDIUM findings only; the reviewer is the same AI session, not independent |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | no automated tests: nothing is built; the procedure is the verification script `verification-scripts/gac-s8c-verification.md` (6 scenarios); `schemaDepends` is empty; upstream stories as under Merge first |
| H9 | Architecture constraints | ✅ | Populated, including product constraints 5 and 12 and ADR-013 where they apply |
| H-E2E | Browser-dependent ACs | — | None: no browser-dependent criterion |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md (secrets management and append-only audit rows name gac-s8) |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner |
| H-ADAPTER | Injectable adapter wiring | — | Not applicable: no code. |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable: no schema, no migration (the store is a file) |
| H-DESIGN | Design colours | — | No screen |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ⚠️ | Scope unstable until the owner answers the open questions |
| W3 | MEDIUM review findings | ✅ | All answered in the story |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ⚠️ | No automated test exists, by design |
| Other | Open owner questions | ⚠️ | O8: when to run it, and who checks the price table (recommended: after gac-s8b is merged, you or a person you name checks the prices first). |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: awaiting sign-off
Story: Run the first real refresh, once, with the platform owner's approval of the cost - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8c.md
Test plan: none (nothing is built)

Goal:
Nothing to build. The platform owner follows the verification script.

Constraints:
- No agent runs the real refresh.
- Never call a real model, never use a real key, never make a network request in a build or a test; never run `scripts/refresh-evaluations.js --run`
- This record is NOT an instruction to a coding agent. No agent runs `--run`. There is no test plan because nothing is built; the verification script is the whole procedure and the owner's approval of the figure is the gate.
- Do not run npm test or scripts/run-all-tests.js in a worktree; run your own tests and every test that reads what you change
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic touches the evidence shown to sceptics, credentials and spend)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** awaiting sign-off
**Signed off by:** not signed off

Sign-off question for the owner: As engineering lead, do you sign off gac-s8c to be run?
