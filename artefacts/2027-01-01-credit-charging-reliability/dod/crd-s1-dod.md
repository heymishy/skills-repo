# Definition of Done: reserve credits before each model call (crd-s1)

**PR:** [#1259](https://github.com/heymishy/skills-repo/pull/1259) | **Merged:** 2027-01-02
**Story:** [crd-s1](../stories/crd-s1-reserve-credits-before-model-call.md)
**Test plan:** [crd-s1-test-plan.md](../test-plans/crd-s1-test-plan.md)
**DoR artefact:** [crd-s1-dor.md](../dor/crd-s1-dor.md)
**Assessed by:** coding agent
**Date:** 2027-01-02

## AC Coverage

AC means Acceptance Criterion. All automated evidence is from `tests/check-crd-s1-credit-reservation.js`. The owner reported the change merged and deployed, and skipped the production check.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | five turns at once on one credit: one model call, four 402, balance 0, on both endpoints; real statement run on a local Postgres | integration-real-code | Not observed on production |
| AC2 | ✅ | failed or empty model response refunds once | integration-real-code | None |
| AC3 | ✅ | browser disconnect: charged once | integration-real-code | None |
| AC4 | ✅ | turns with no model call are not charged | integration-real-code | None |
| AC5 | ✅ | reserve and refund failures are refused and logged | integration-real-code | None |
| AC6 | ✅ | test server uses a counting store; browser tests passed in CI | integration-real-code | None |
| AC7 | ✅ | two tenants get different results through the wired functions | integration-real-code | Production database not observed |

## Source issue closure

No source issue.

## Scope deviations

None. Price per turn, the free grant, the 402 destination and uncharged non-turn model calls were not changed.

## Test plan coverage

**Tests from plan implemented:** 12 / 12 (13 assertions). All 9 required checks passed on the pull request. No CSS-layout-dependent gaps.

## NFR (non-functional requirement) status

| NFR | Addressed? | Evidence |
|-----|------------|----------|
| Security: a tenant changes only its own balance | ✅ | tenant comes from the session |
| Performance: no extra round trip before a successful turn | ✅ | one conditional update replaces the balance read |
| Accessibility | ✅ | None identified |
| Audit: refunds and failures logged | ✅ | AC5 checks |

## Metric signal

None. Short-track defect fix with no benefit metric.

## Outcome

**COMPLETE WITH DEVIATIONS** (production check skipped by the owner)

**Follow-up actions (owner):**
1. Before charging customers, watch one real balance fall by one after a turn.
2. Decide whether model calls outside the two turn endpoints, such as field suggestions, should be charged.

## DoD observations

1. The implementation review was a self-review, not independent.
2. A server crash during a turn keeps the reserved credit (accepted; see `../decisions.md`).
