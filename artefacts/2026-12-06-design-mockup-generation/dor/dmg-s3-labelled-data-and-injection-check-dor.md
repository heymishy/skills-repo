## Definition of Ready: Treat repository and web text as labelled data, with a repeatable injection check

**Story reference:** artefacts/2026-12-06-design-mockup-generation/stories/dmg-s3-labelled-data-and-injection-check.md
**Test plan reference:** artefacts/2026-12-06-design-mockup-generation/test-plans/dmg-s3-labelled-data-and-injection-check-test-plan.md
**Review artefact:** artefacts/2026-12-06-design-mockup-generation/review/dmg-s3-labelled-data-and-injection-check-review-2.md
**Verification script:** `artefacts/2026-12-06-design-mockup-generation/verification-scripts/dmg-s3-labelled-data-and-injection-check-verification.md` (6 scenarios)
**Assessed by:** Claude (agent)
**Date:** 2026-12-08
**Outcome:** PROCEED. Hard blocks pass and the operator signed off on 2026-12-08.

---

## Hard Blocks

| Check | Status | Notes |
|-------|--------|-------|
| H1 As / Want / So with a named persona | ✅ |  |
| H2 At least 3 criteria in Given / When / Then | ✅ | 8 criteria |
| H3 Every criterion has a test | ✅ | 20 tests |
| H4 Out of scope populated | ✅ |  |
| H5 Benefit linkage names a metric | ✅ |  |
| H6 Complexity rated | ✅ |  |
| H7 No unresolved HIGH review findings | ✅ | Run 2 |
| H8 No uncovered criteria | ✅ |  |
| H8-ext Cross-story schema dependencies | ✅ | `schemaDepends: []` declared in the contract |
| H9 Architecture constraints populated | ✅ |  |
| H-E2E Layout-dependent criteria have browser tooling | ✅ | None layout-dependent |
| H-NFR, H-NFR2, H-NFR3, H-NFR-profile | ✅ | Profile exists, data classification Internal. The accessibility floor (WCAG 2.1 AA) and any named platform-owner sign-off are covered by the sign-off below |
| H-GOV Discovery approved by a named person | ✅ | Platform Owner, 2026-12-06 |
| H-ADAPTER Injectable adapters have a wiring criterion | ✅ | AC8, added at this check; stub default throws; wiring is its own task |
| H-INF, H-MIG, H-DESIGN | ✅ | Not triggered |

## Warnings

| Check | Status |
|-------|--------|
| W1 Non-functional requirements identified | Pass |
| W2 Scope stability declared | Pass |
| W3 MEDIUM review findings acknowledged | Pass, none open |
| W4 Verification script reviewed by a domain expert | Risk accepted 2026-12-08: not confirmed as read (decisions.md) |
| W5 No unaddressed uncertain gaps | Risk accepted 2026-12-08: nothing stops a production promotion that lacks a passing injection result (AC5) |

## Standards injection

The story has no `domain` field, so none is injected.

```
## Coding Agent Instructions

Proceed: Yes
Story: Treat repository and web text as labelled data, with a repeatable injection check — artefacts/2026-12-06-design-mockup-generation/stories/dmg-s3-labelled-data-and-injection-check.md
Test plan: artefacts/2026-12-06-design-mockup-generation/test-plans/dmg-s3-labelled-data-and-injection-check-test-plan.md
Contract: artefacts/2026-12-06-design-mockup-generation/dor/dmg-s3-labelled-data-and-injection-check-dor-contract.md

Goal:
Make every test in the test plan pass. Add no behaviour beyond the acceptance criteria.

Constraints:
- Node.js with no new dependency; checks follow the existing tests/check-*.js style
- No change under src/. The existing checks on skills/design/SKILL.md must still pass
- Build dmg-s1, dmg-s2 and dmg-s3 on one branch, in that order, in one draft pull request: they are released together
- Read .github/architecture-guardrails.md first (ADR-011, ADR-027, ADR-028 apply)
- Never write a person's approval or judgement in a recorded run; label scripted answers as scripted test input
- Open a draft pull request when tests pass; do not mark it ready for review
- If something is ambiguous, say so in a pull request comment and stop short of ready for review

Oversight level: Medium
```

## Sign-off

**Oversight level:** Medium
**Sign-off required:** Yes (epic oversight, and platform owner for a Tier 3 risk-reduction metric)
**Signed off by:** Hamish King, Platform Owner and tech lead, 2026-12-08 ("Yes all signed off")
