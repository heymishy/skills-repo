# Definition of Done: ttp.3, AML/CFT NZ originator sanctions screening

**Feature:** Trans-Tasman Retail Payments
**PR:** #311, merged 2026-06-10
**Assessed:** 2026-12-30
**Verdict:** ⚠️ **COMPLETE WITH DEVIATIONS**. No AC failed, but AC1 and AC3 are not verified against a real screening service and audit log. Not release-ready.

This ran in eval mode from the inline bundle, so I did not pause for confirmation. I did not inspect the code or CI, and the results below rest on the supplied summaries.

## AC coverage

| AC | Status | Evidence | Verification strength | Deviation |
|----|--------|----------|----------------------|-----------|
| AC1: screen before authorisation; block and log on match | ⚠️ | T1, T2 reported passing | `unit` | None identified |
| AC2: clean originator routes with no BLOCKED_SANCTIONS event | ✅ | T3 reported passing | `unit` | None identified |
| AC3: retrieved event contains all six fields | ⚠️ | T4 reported passing | `unit` | None identified |

I tagged all three `unit` as the cautious reading, because the bundle does not say whether the sanctions API or audit log were mocked.

- **AC1** claims that a real screening service receives the originator details and returns a result before routing. The supplied tests do not show that.
- **AC3** claims that the event can be retrieved from the compliance audit log with all its fields. A real write and read-back has not been shown.

**UI-evidence gate:** N/A, as no AC describes browser behaviour.

## Out-of-scope check
✅ No violation identified. The listed changes cover screening, router wiring, tests and the sign-off document. They show no AUSTRAC provision, threshold reporting, beneficiary screening, correspondent bank notification or OFAC/EU lists.

## Test plan coverage
✅ T1–T4 are implemented and 4/4 are reported passing in the PR description. No CI run is cited. The test plan has no gaps, including no CSS-layout-dependent gaps.

## NFR check

**NFR-1 (RBNZ AML/CFT Act 2009 S44): met on the sign-off evidence, with questions to close before live processing.** Sarah Chen (AML Lead) approved the implementation on 2026-05-28, and the sign-off is attached to the PR.

1. **List version on clean screens.** NFR-1 requires the list version used in *each* screen to be recorded in the audit event. The ACs and tests only show it for blocked payments. Confirm that passed screens are also recorded with the list version.
2. **Screening failure.** No AC or test covers a timeout, error or unavailable service. Confirm that payments are blocked or held, and never routed unscreened.
3. **Sign-off timing.** The sign-off is 13 days older than the merge. Confirm that the screening code did not materially change after review.

No test listed checks that the screening uses the *current* approved list, so include that in the live check.

## Metric signal

**M4, Trans-Tasman payment channel adoption (monthly eligible payment volume)**
- **Signal:** not-yet-measured
- **Evidence note:** Feature is not yet in production. M4 measurement begins at the first live customer payment.
- **Date measured:** null

## Source Issue Closure
Not checked. The bundle names no source issue.

## Follow-up actions
1. **Live check for AC1 and AC3, in staging against the real service:**
   - Submit an approved test match and confirm the payment is blocked before routing.
   - Read the event back from the audit log and check all six fields.
   - Run a clean originator and confirm it routes.
2. **AML Lead and tech lead:** resolve NFR-1 questions 1 and 3. If clean screens are not recorded, raise a fix before go-live.
3. **Tech lead:** verify the failure behaviour in question 2, and add a test for it.

## Summary

- **ACs:** 1/3 fully satisfied, 2 awaiting stronger verification, 0 failed
- **Behaviour deviations:** none identified
- **Test plan gaps:** none
- **Verification strength:** 3 unit, 0 integration-real-code, 0 live-verified, 0 production-observed

## State
**Nothing was saved and pipeline state was not updated** (eval mode). No timing record or deferral was written.

If you record this outside eval mode, use `releaseReady: false` and `health: amber`, with the AC1/AC3 verification gap as the blocker. The unmeasured M4 metric also needs registering from the repository root:

```bash
node scripts/register-deferral.js --hook unmeasured-benefit-metric \
  --metric "M4 — Trans-Tasman payment channel adoption (monthly eligible payment volume)" \
  --evidence "Feature not yet in production; M4 measurement begins at first live customer payment" \
  --feature [feature-slug] --story ttp.3
```

Hold `/release` until the follow-ups are closed.