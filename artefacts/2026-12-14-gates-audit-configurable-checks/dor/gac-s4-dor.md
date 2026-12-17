## Definition of Ready: Run the rule checks in the web interface and record every result

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s4.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s4-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s4-review-3.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-17

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s4-dor-contract.md, reviewed against the ACs and test plan, no mismatch found.
**schemaDepends:** []

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | |
| H7 | No unresolved HIGH review findings | ✅ | |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | gac-s1 is merged |
| H9 | Architecture constraints | ✅ | |
| H-E2E | Browser-dependent ACs | — | None |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner |
| H-ADAPTER | Injectable adapter wiring | ✅ | AC8 names the production wiring in the server; the unwired store throws |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable |
| H-DESIGN | Design colours | ✅ | `journey.js`, `server.js` pass with `--base origin/master`; run again on every touched file before the pull request |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared unstable |
| W3 | MEDIUM review findings | ✅ | None open |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ⚠️ | Results store confirmed by the owner 2026-12-17 (new table; see decisions.md) |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Run the rule checks in the web interface and record every result - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s4.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s4-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s4-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s4-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. A step is skipped only when the owner says so, recorded in decisions.md.
- Keep governance/check-list.json and scripts/check-gate-list.js true
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run your own tests and every test that reads what you change
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic touches how work is blocked and a new database table)
**Sign-off required:** Yes, named sign-off before building
**Signed off by:** Hamish King, as engineering lead, 2026-12-17. Given in conversation as "OK proper sign off given, by me, Hamish King" to "As engineering lead, do you sign off gac-s7 to be built, and gac-s4 as well now that its table is confirmed?"
