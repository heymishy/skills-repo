## Definition of Ready: pas-s1, separate the platform operator from a tenant admin

**Story reference:** artefacts/2027-01-01-platform-admin-separation/stories/pas-s1-separate-platform-operator-from-tenant-admin.md
**Test plan reference:** artefacts/2027-01-01-platform-admin-separation/test-plans/pas-s1-test-plan.md
**Contract:** artefacts/2027-01-01-platform-admin-separation/dor/pas-s1-dor-contract.md
**Assessed by:** Claude (session)
**Date:** 2027-01-01
**Track:** Short-track

## Hard Blocks

| Check | Status | Notes |
|---|---|---|
| H1 story format and persona | PASS | |
| H2 at least 3 acceptance criteria | PASS | 10 |
| H3 every criterion has a test | PASS | |
| H4 out of scope filled in | PASS | |
| H5 benefit linkage | PASS | Security fix, short-track convention |
| H6 complexity rated | PASS | 2, stable |
| H7 review findings | N/A | Short-track skips review |
| H8 test gaps | PASS | Provider exchanges mocked, with a manual check |
| H9 architecture constraints | PASS | |
| H-E2E layout-dependent criteria | N/A | None |
| H-NFR (non-functional requirements) | PASS | nfr-profile.md, data classification filled in |
| H-GOV discovery approval | N/A | Short-track has no discovery artefact |
| H-ADAPTER, H-INF, H-MIG, H-DESIGN | N/A | No new injectable adapter, infrastructure, migration or visual change |

## Warnings

| Check | Status | Notes |
|---|---|---|
| Verification by a person | ACKNOWLEDGED | Owner signed off with the rollout steps in the contract |
| Proposed decision on test accounts | ACCEPTED | Put to the owner with the sign-off request; see decisions.md |

## Coding Agent Instructions

Proceed: Yes
Goal: make every test in the test plan pass, adding nothing beyond the contract.
Applicable standards: `.github/standards/web-ui/web-ui-patterns.md`, `.github/standards/security/security-standards.md`.
Follow the inner loop from /branch-setup to /branch-complete. Open a draft pull request.

## Sign-off

**Oversight level:** High (cross-tenant access)
**Sign-off required:** Yes
**Signed off by:** Hamish King (owner), 2027-01-01, in session ("Signing off")
