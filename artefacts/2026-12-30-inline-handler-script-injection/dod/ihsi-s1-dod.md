# Definition of Done: ihsi-s1, keep user-typed names from running as script

**PR:** https://github.com/heymishy/skills-repo/pull/1250 | **Merged:** 2026-12-31 (NZ time)
**Story:** artefacts/2026-12-30-inline-handler-script-injection/stories/ihsi-s1-escape-names-in-page-script.md
**Test plan:** artefacts/2026-12-30-inline-handler-script-injection/test-plans/ihsi-s1-test-plan.md
**DoR artefact:** artefacts/2026-12-30-inline-handler-script-injection/dor/ihsi-s1-dor.md
**Assessed by:** Claude (session)
**Date:** 2026-12-31

## AC Coverage

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | AC1 cases in check-ihsi-s1-escape-names-in-page-script.js | automated test, real headless browser check before merge | None |
| AC2 | ✅ | AC2 cases | automated test, real headless browser check before merge | None |
| AC3 | ✅ | AC3 case | automated test, real headless browser check before merge | None |
| AC4 | ✅ | three AC4 cases | automated test, real headless browser check before merge | None |
| AC5 | ✅ | AC5 case; all CI checks passed on 3de6e39 | automated test | None |

## Source Issue Closure

No source issue

## Scope Deviations

One older test, `tests/check-sarm-s2a-reader-merge.js` (T21), was changed outside the signed-off touch points. Recorded in decisions.md.

## Test Plan Coverage

**Tests from plan implemented:** 15 / 15
**Tests passing:** 15 / 15, re-run on the merged content

**Gaps:** None.

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Security: stored values never run as script | ✅ | new test |
| Accessibility: button labels unchanged | ✅ | AC5 case |

## Metric Signal

No benefit metric (short-track bug fix).

## Outcome

**COMPLETE WITH DEVIATIONS**

**Follow-up actions:**
`GET /features/:slug` looks a journey up by slug without checking the account. Not fixed by this story.

## DoD Observations

1. The merged code was not checked in a deployed environment.
