## Test Plan: shot-s1

**Story reference:** artefacts/2027-01-02-signup-upload-signals-hardening/stories/shot-s1-signup-upload-signals.md
**Date:** 2027-01-02

`tests/check-shot-s1-signup-upload-signals.js` drives the real router, one test per acceptance criterion (T1 = AC1 through T6 = AC6). Written first; on the unchanged code five failed and T3 (normal sign-up, a guard) passed.

Existing tests changed: `check-ep1-s2-signals-route.js` router tests sign in as the operator; the browser specs `ep2-s1-signals-panel`, `ep2-s3-signals-pagination` and `spdr-s2-metric1-timing` sign in as the operator through `tests/e2e/fixtures/operator.js`. No assertion is removed or weakened.

**Coverage gaps:** browser specs cannot be run on the author's machine and are verified by CI. No production check.

**Test data:** synthetic accounts only.
