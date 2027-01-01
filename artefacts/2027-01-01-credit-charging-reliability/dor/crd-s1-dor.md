## Definition of Ready: crd-s1, reserve credits before each model call

**Story reference:** artefacts/2027-01-01-credit-charging-reliability/stories/crd-s1-reserve-credits-before-model-call.md
**Test plan reference:** artefacts/2027-01-01-credit-charging-reliability/test-plans/crd-s1-test-plan.md
**Contract:** artefacts/2027-01-01-credit-charging-reliability/dor/crd-s1-dor-contract.md
**Assessed by:** Claude (session)
**Date:** 2027-01-02
**Track:** Short-track

## Hard Blocks

| Check | Status | Notes |
|---|---|---|
| H1 story format and persona | PASS | |
| H2 at least 3 acceptance criteria | PASS | 7 |
| H3 every criterion has a test | PASS | |
| H4 out of scope filled in | PASS | |
| H5 benefit linkage | PASS | Defect fix, short-track convention |
| H6 complexity rated | PASS | 2, stable |
| H7 review findings | N/A | Short-track skips review |
| H8 test gaps | PASS | Two, both stated in the test plan |
| H9 architecture constraints | PASS | |
| H-E2E layout-dependent criteria | N/A | None |
| H-NFR (non-functional requirements) | PASS | nfr-profile.md |
| H-GOV discovery approval | N/A | Short-track has no discovery artefact |
| H-ADAPTER | PASS | No new adapter: the existing credit store is reused; AC7 covers the wiring |
| H-INF, H-MIG, H-DESIGN | N/A | No infrastructure, schema or visual change |

## Warnings

| Check | Status | Notes |
|---|---|---|
| Verification by a person | ACKNOWLEDGED | Owner's sign-off |
| A crash mid-turn keeps the credit | ACCEPTED | See decisions.md |

## Coding Agent Instructions

Proceed: Yes
Goal: make every test in the test plan pass, adding nothing beyond the contract.
Applicable standards: `.github/standards/web-ui/web-ui-patterns.md`, `.github/standards/security/security-standards.md`.
Follow the inner loop from /branch-setup to /branch-complete. Open a draft pull request.

## Sign-off

**Oversight level:** High (money)
**Sign-off required:** Yes
**Signed off by:** Hamish King (owner), 2027-01-02, in session ("Signing off")
