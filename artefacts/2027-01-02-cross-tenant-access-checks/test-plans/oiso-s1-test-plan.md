## Test Plan: oiso-s1

**Story reference:** artefacts/2027-01-02-cross-tenant-access-checks/stories/oiso-s1-refuse-other-tenants-by-id.md
**Date:** 2027-01-02

`tests/check-oiso-s1-cross-tenant-access.js` drives the real router with a stub model and covers AC1 to AC8. Every refusal is paired with the owner's identical request reaching the handler. Written first; on the unchanged code it failed.

**Coverage gaps:** no production check; the Redis restore uses an in-memory stand-in.

**Test data:** synthetic accounts only.
