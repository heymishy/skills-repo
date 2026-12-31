# Definition of Done: Route threshold breach alerts to compliance channels (aml.2)

**Feature:** 2026-06-13-aml-threshold-monitoring
**PR:** #187, merged 2026-06-13
**DoR:** PROCEED, Medium oversight, W1 acknowledged
**Assessed:** 2026-12-31

## Verdict: COMPLETE WITH DEVIATIONS ⚠️

Alert routing works against real Slack and email, including when Slack fails. Two evidence gaps remain: AC1's success return value and NFR-1's timestamp have no named test or live check. Neither is a known defect.

This is an inline run, so I assessed the supplied evidence and did not inspect the code, diff or CI run.

## AC coverage

| AC | Status | Evidence | Verification strength |
|----|--------|----------|-----------------------|
| AC1: Slack message sent, returns both `sent` | ⚠️ | A test alert appeared in the real `#aml-alerts`. T1 and T2 cover the channel and alertId. **No listed test or live check covers the `{ slack: 'sent', email: 'sent' }` return value.** | `live-verified` (delivery); return value not evidenced |
| AC2: Email with correct recipient and subject | ✅ | An email with subject `AML Threshold Breach — TEST-001` arrived. T3 and T4 cover recipient, subject and alertId. | `live-verified` (delivery and subject); `unit` (production address) |
| AC3: Partial success, no throw | ✅ | With the Slack webhook broken, the email arrived and the call returned partial success. T5 and T6 cover the return object and no-throw behaviour. | `live-verified` (Slack failure) |

**Limits of the live evidence:**
- **AC2:** Staging used the compliance test mailbox, so delivery to `compliance@enterprise.com` itself is unconfirmed.
- **AC3:** Only a Slack failure is specifically evidenced. Email failure and failure of both channels are not.

**UI-evidence gate:** N/A, no browser-observable ACs.

## Scope check

✅ No violation is evident. The PR lists only the alert router and its test file, with no sign of SAR filing, MLRO escalation, deduplication or threshold detection.

## Test plan coverage

| Item | Result |
|------|--------|
| Planned tests implemented | 8/8 (T1–T8) |
| Passing | 8/8, per the PR description; no CI run link supplied |
| CSS-layout-dependent gaps | None |

**Test gaps:** The plan rates both of these "Full", but its test descriptions do not support that:
1. **AC1:** T1 and T2 do not mention the success return value.
2. **NFR-1:** T8 checks alertId and statuses, but not the timestamp.

**Decision taken:** Option 2, create a follow-up. Two small assertions are preferable to a RISK-ACCEPT on a compliance alert path.

## NFR check

| NFR | Status | Evidence | Verification strength |
|-----|--------|----------|-----------------------|
| NFR-1: Audit log entry per dispatch | ⚠️ | T7 covers logging on every invocation. T8 covers alertId and channel statuses. The PR says entries include `loggedAt`, but no listed test asserts it, and staging verification did not report checking an audit entry. | `unit` |

The audit log format was reviewed by the compliance team (W1). No regulatory clause or additional sign-off requirement was supplied.

## Metric signal

**M1: Threshold breach detection latency (target: under 15 minutes)**
- **Measurement ready:** Not yet
- **Signal:** `not-yet-measured`
- **Evidence note:** Requires aml.1 integration. M1 is measurable only once aml.1 and aml.2 are both live.
- **Date measured:** null

The staging test shows that alerts are delivered, not that end-to-end detection meets the target.

## Source issue closure

Not checked. No source issue was included in the story.

## Deviations

| # | Deviation | Impact |
|---|-----------|--------|
| D1 | AC1 success return value not evidenced | A caller could receive an incorrect status without a test catching it |
| D2 | NFR-1 timestamp untested, and no real audit entry confirmed | Audit records could be incomplete without detection |

## Follow-up actions

| # | Action | Suggested owner | When |
|---|--------|-----------------|------|
| 1 | Assert that `routeAlert(payload)` returns `{ slack: 'sent', email: 'sent' }` on success | Engineering | Before release |
| 2 | Assert the audit timestamp, and inspect one real staging audit entry | Engineering | Before release |
| 3 | Confirm production email configuration uses `compliance@enterprise.com` and that the mailbox receives alerts | Engineering and compliance | At release |
| 4 | Test email-only and dual-channel failures | Engineering | Recommended |
| 5 | Measure M1 end to end | Metric owner | Once aml.1 and aml.2 are live |

## Completion summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> **ACs satisfied:** 2/3 fully, 1/3 partially evidenced
> **Deviations:** 2 recorded
> **Test gaps:** 2 gaps
> **Verification strength:** 3 ACs live-verified for delivery behaviour, with the limits noted above; NFR-1 unit only
> **UI-evidence gate:** N/A
> **Release ready:** No, pending actions 1 and 2

**State:** No artefact was saved, and pipeline state, timing and deferral records were not updated, as inline mode requires. When this is recorded in the project, use `releaseReady: false` and `health: "amber"`, and register M1 as a deferred item.

**Next step:** Close actions 1 and 2. I can't confirm the status of the feature's other stories, including aml.1, so `/release` should wait until all are DoD-complete and `/trace` has been run.