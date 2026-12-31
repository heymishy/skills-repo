# Definition of Done: aml.2, Route threshold breach alerts to compliance channels

**Feature:** 2026-06-13-aml-threshold-monitoring
**PR:** #187, merged 2026-06-13
**Assessed:** 2026-12-30
**Mode:** Inline artefacts. Nothing was saved, no pipeline state was updated and no commands were run.

## Verdict: COMPLETE WITH DEVIATIONS ⚠️

The routing logic is built and unit-tested. **Actual delivery to Slack and email has not been verified**, so AC1 and AC2 can't be marked ✅.

## AC coverage

| AC | Status | Evidence | Verification strength | Notes |
|----|--------|----------|----------------------|-------|
| AC1: Slack message to `#aml-alerts`, returns both `sent` | ⚠️ | T1, T2 | `unit` | No proof that a real message arrives. No listed test asserts the success return `{ slack: 'sent', email: 'sent' }`. T2 checks only `alertId`, not the other alert details. |
| AC2: Email to `compliance@enterprise.com` with the required subject | ⚠️ | T3, T4 | `unit` | Recipient and subject are asserted against the transport call. No proof of real delivery. |
| AC3: Partial success on channel failure, no throw | ✅ | T5, T6; PR confirms the Slack 5xx case | `unit` | The evidence names only a Slack failure. Email failure and both channels failing are not shown. |

I've inferred `unit` from the injected `slackClient` and `emailTransport`.

## Out-of-scope check
✅ No violations. The PR lists only the router and its tests, with no SAR filing, MLRO escalation, deduplication or threshold detection.

## Test plan coverage
✅ T1–T8 are reported implemented and passing (8/8) in the PR description. I have no separate CI output. There are no declared test gaps and no CSS-layout-dependent gaps.

The "no gaps" rating overlooks the assertion gaps noted under AC1, AC3 and NFR-1.

## NFR check

| NFR | Status | Evidence |
|-----|--------|----------|
| NFR-1: Every dispatch logged with `alertId`, timestamp and channel statuses | ✅ with a note | T7, T8; the PR confirms `loggedAt` and per-channel statuses, using `src/audit/audit-logger.js` |

- **Timestamp:** `loggedAt` meets the requirement, but T8 as described does not assert it.
- **Audit format:** DoR warning W1 records that the compliance team review was acknowledged.

## Metric signal

**M1: Threshold breach detection latency (target under 15 minutes)**
- **Signal:** `not-yet-measured`
- **Evidence note:** Measurement needs aml.1 and aml.2 both live, and aml.1 integration is still outstanding.
- **Date measured:** null

I answered "not yet" to the measurement-ready question, based on the metric context supplied. The deferred-item registration for M1 was not run.

## UI-evidence gate
N/A. There are no browser-observable ACs.

## Source issue closure
N/A. The story as supplied names no source issue.

## Follow-up actions
1. **Verify live delivery (AC1, AC2).** Send a test alert with real credentials and confirm that it appears in `#aml-alerts` and reaches the compliance mailbox with the correct subject. Warn the recipients first. The PR merged over six months ago, so existing audit or delivery logs may already hold this evidence.
2. **Confirm production wiring.** The PR's listed changes don't show real clients being supplied to the router or anything calling `routeAlert`. Check this along with the aml.1 integration. Until then, breaches may not alert anyone.
3. **Add the missing assertions:** success return value, alert details in the Slack message, email-only and dual-channel failure, and `loggedAt`.
4. **Measure M1** once aml.1 and aml.2 are both live.

## Summary

- **ACs satisfied:** 1/3 fully verified, 2/3 awaiting live verification
- **Deviations:** 1 (delivery claimed by AC1 and AC2 is not live-verified)
- **Test gaps:** no planned tests missing; assertion gaps listed above
- **Verification strength:** 3 unit, 0 integration-real-code, 0 live-verified, 0 production-observed
- **Release readiness:** not ready. I recommend `releaseReady: false` and `health: amber` until follow-ups 1 and 2 are closed.

Before any `/release`, run `/trace` once every story in the feature is DoD-complete.