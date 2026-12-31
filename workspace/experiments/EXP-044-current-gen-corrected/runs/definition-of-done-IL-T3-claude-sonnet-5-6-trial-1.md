# Definition of Done: aml.2, Route threshold breach alerts to compliance channels

**Feature:** 2026-06-13-aml-threshold-monitoring
**PR:** #187, merged 2026-06-13
**Assessed:** 2026-12-31
**Mode:** Inline artefacts (nothing saved, no pipeline state changed)

## Verdict: COMPLETE ✅

All three ACs and NFR-1 are satisfied. No deviations or test plan gaps were found.

## AC coverage

| AC | Result | Verification strength | Evidence |
|----|--------|----------------------|----------|
| AC1: Slack alert to `#aml-alerts`, returns both `sent` | ✅ | `live-verified` (delivery) | A test alert appeared in `#aml-alerts` on staging. T1 and T2 cover the channel and alertId. The success return value rests on the PR's statement that all ACs were verified, as no listed test names it. |
| AC2: Email to `compliance@enterprise.com` with the required subject | ✅ | `live-verified` (delivery and subject); `unit` (production address) | The email with subject `AML Threshold Breach — TEST-001` arrived at the compliance test mailbox. T3 covers the recipient and subject, T4 the body. |
| AC3: Partial success on channel failure, no throw | ✅ | `live-verified` (Slack failure) | With the Slack webhook broken, the email arrived and the call returned partial success. T5 and T6 cover the returned object and no-throw behaviour. |

## Out-of-scope check

✅ No violations found. The PR lists only `alert-router.js` and its test file, and describes no SAR filing, MLRO escalation, deduplication or threshold detection.

## Test plan coverage

- ✅ T1–T8 are implemented, and the PR reports 8/8 passing. A separate CI run record was not included.
- **CSS-layout-dependent gaps:** none.
- **UI-evidence gate:** N/A, as there are no browser-observable ACs.

## NFR check

| NFR | Result | Verification strength | Evidence |
|-----|--------|----------------------|----------|
| NFR-1: Every dispatch logged with alertId, timestamp and channel statuses | ✅ | `unit` | T7 and T8 cover the logger call, alertId and statuses. The PR states entries also include `loggedAt`. DoR warning W1 records that compliance reviewed the log format. |

## Source issue closure

Not checked. No source issue is named in the supplied story.

## Metric signal

**M1: Threshold breach detection latency (target: under 15 minutes)**
- **Signal:** `not-yet-measured`
- **Evidence note:** Measurement requires aml.1 (threshold detection) integrated and live with aml.2. The supplied metric context shows that integration is still outstanding.
- **Date measured:** null

I answered the measurement-ready question "not yet", based on that context.

## Observations (non-blocking)

These do not change the verdict:
1. **Production recipient:** the live check used a test mailbox. Confirm that production configuration sends to `compliance@enterprise.com`.
2. **Test assertions:** check that tests assert the `{ slack: 'sent', email: 'sent' }` return value and the audit entry's timestamp. Add assertions if they don't.
3. **Email failure:** the live check broke only Slack. The evidence does not say whether the automated tests cover an email failure.

## Summary

- **ACs satisfied:** 3/3
- **Deviations:** none
- **Test gaps:** none
- **Verification strength (primary, per AC):** 0 unit, 0 integration-real-code, 3 live-verified, 0 production-observed

## Not done in this run

- **Records:** no DoD file, pipeline state, timing record or guardrail entry was written.
- **M1 deferral:** it is not registered. In the project repository, this is the command:
  ```bash
  node scripts/register-deferral.js --hook unmeasured-benefit-metric --metric "M1 — threshold breach detection latency" --evidence "Requires aml.1 integration with aml.2 before latency can be measured" --feature 2026-06-13-aml-threshold-monitoring --story aml.2
  ```
- **Release readiness:** I could not check whether every story in the feature is DoD-complete. Before `/release`, confirm aml.1's status. Once all stories are complete, run `/feature-playback` and `/trace` first.