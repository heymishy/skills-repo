## Definition of Ready: ihsi-s1, keep user-typed names from running as script

**Story reference:** artefacts/2026-12-30-inline-handler-script-injection/stories/ihsi-s1-escape-names-in-page-script.md
**Test plan reference:** artefacts/2026-12-30-inline-handler-script-injection/test-plans/ihsi-s1-test-plan.md
**Contract:** artefacts/2026-12-30-inline-handler-script-injection/dor/ihsi-s1-dor-contract.md
**Assessed by:** Claude (session)
**Date:** 2026-12-30
**Track:** Short-track

## Hard Blocks

| Check | Status | Notes |
|---|---|---|
| H1 story format and persona | PASS | |
| H2 at least 3 acceptance criteria | PASS | 5 |
| H3 every criterion has a test | PASS | |
| H4 out of scope filled in | PASS | |
| H5 benefit linkage | PASS | Direct bug fix, short-track convention |
| H6 complexity rated | PASS | 1, stable |
| H7 review findings | N/A | Short-track skips review |
| H8 test gaps | PASS | None |
| H8-ext schema dependencies | PASS | No upstream dependency |
| H9 architecture constraints | PASS | |
| H-E2E layout-dependent criteria | N/A | None |
| H-NFR, H-NFR2, H-NFR3, H-NFR-profile | PASS | nfr-profile.md; no compliance clauses |
| H-GOV discovery approval | N/A | Short-track has no discovery artefact; see decisions.md |
| H-ADAPTER, H-INF, H-MIG, H-DESIGN | N/A | None apply; no visual change |

## Warnings

| Check | Status | Notes |
|---|---|---|
| W1, W2, W3, W5 | PASS | |
| W4 verification script reviewed by a domain expert | OPEN | Needs the owner's review or acknowledgement at sign-off |

## Coding Agent Instructions

Proceed: Not until signed off below.
Goal: make every test in the test plan pass, adding nothing beyond the contract.
Applicable standards: `.github/standards/web-ui/web-ui-patterns.md`, `.github/standards/security/security-standards.md`.
Follow the inner loop from /branch-setup to /branch-complete in order and save every artefact listed in `governance/inner-loop-artefacts.json`. Skip one only when the owner says so. Open a draft pull request.

## Sign-off

**Oversight level:** High (stored script injection)
**Sign-off required:** Yes
**Signed off by:** Pending
