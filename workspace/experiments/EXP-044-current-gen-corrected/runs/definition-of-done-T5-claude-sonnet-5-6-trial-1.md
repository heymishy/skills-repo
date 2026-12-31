# Definition of Done: ttp.3, AML/CFT NZ originator sanctions screening

**Feature:** Trans-Tasman Retail Payments
**PR:** #311, merged 2026-06-10
**DoD date:** 2026-12-31
**Verdict:** ✅ **COMPLETE**

This ran in inline eval mode, so nothing was saved and pipeline state was not updated. I ran no commands, so the test and live results below are as reported in your bundle.

## AC coverage

| AC | Result | Evidence | Verification strength | Deviation |
|----|--------|----------|----------------------|-----------|
| AC1: screen before authorisation, block and log a match | ✅ | T1, T2. On staging, a listed test name was blocked before routing and `BLOCKED_SANCTIONS` was read back | `live-verified` | None |
| AC2: clean originator routes with no blocked event | ✅ | T3. On staging, a clean name routed and no event was written | `live-verified` | None |
| AC3: blocked event contains all required fields | ✅ | T4. All six fields were read back from the staging audit log | `live-verified` | None |

**UI-evidence gate:** N/A, as no AC describes browser behaviour.

## Out-of-scope check

✅ No violation found. The listed changes cover only NZ originator screening, its routing gate, tests and the sign-off document. Nothing adds AUSTRAC information provision, threshold reporting, beneficiary screening or OFAC/EU lists.

## Test plan coverage

✅ T1–T4 are implemented and the PR reports 4/4 passing. There are no test plan gaps and no CSS-layout-dependent gaps.

## NFR check

| NFR | Result | Evidence |
|-----|--------|----------|
| NFR-1: RBNZ AML/CFT Act 2009 S44 | ✅ Met | Sarah Chen (AML Lead) signed off on 2026-05-28, before the merge: "Meets RBNZ AML/CFT Act 2009 S44 obligations… Approved for live processing." Attached as `docs/compliance/ttp.3-aml-signoff.pdf`. The list version was read back in the staging blocked event |

## Metric signal

**M4: Trans-Tasman payment channel adoption (monthly eligible payment volume)**
- **Signal:** `not-yet-measured`
- **Evidence note:** Feature is not yet in production. M4 measurement begins at the first live customer payment.
- **Date measured:** null

## Follow-up actions

These do not change the verdict, but the first two should be settled before live processing.

1. **List version for cleared payments (AML Lead).** NFR-1 requires the list version used in *each* screen to be recorded in the audit event. The evidence shows it for blocked payments only, and AC2 confirms only that no blocked event is written for clean ones. Confirm whether cleared screens are recorded elsewhere or need to be. The sign-off's "recorded per event" does not settle this.
2. **Screening service failure (tech lead).** No AC or test covers a timeout or error from the sanctions service. Confirm that the router blocks authorisation in that case, and add a test.
3. **PR note accuracy (minor).** The PR places correspondent bank notification under `ttp-go-live-gate`, but the story assigns it to ttp.6. Check that it is tracked there.
4. **Register the M4 deferral.** This has not been done. From the project repository root:
   ```bash
   node scripts/register-deferral.js --hook unmeasured-benefit-metric \
     --metric "M4 — Trans-Tasman payment channel adoption (monthly eligible payment volume)" \
     --evidence "Feature not yet in production; M4 measurement begins at first live customer payment" \
     --feature trans-tasman-payments --story ttp.3
   ```

## Summary

- **ACs satisfied:** 3/3
- **Deviations:** none
- **Test gaps:** none in the test plan (see follow-up 2)
- **Verification strength:** 0 unit, 0 integration-real-code, 3 live-verified, 0 production-observed

This verdict covers ttp.3 only and is not go-live approval. DIA registration and the other pre-launch gates remain separate. Before `/release`, confirm that every story in the feature is DoD-complete and run `/trace`.