## Test Plan: oiso-s2

**Story reference:** artefacts/2027-01-02-cross-tenant-access-checks/stories/oiso-s2-refuse-other-tenants-by-feature-name.md
**Date:** 2027-01-02

`tests/check-oiso-s2-feature-name-access.js` drives the real router and covers AC1 to AC8, with the owner's identical request as the positive control. Written first; on the unchanged code it failed.

**Coverage gaps:** no production check; no real Postgres, so the added column and the comment query are exercised against stand-ins only.

**Test data:** synthetic accounts only.
