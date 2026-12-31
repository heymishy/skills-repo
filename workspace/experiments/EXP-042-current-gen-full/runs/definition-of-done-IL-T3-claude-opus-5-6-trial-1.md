# Definition of Done: Route threshold breach alerts to compliance channels (aml.2)

**Verdict: COMPLETE WITH DEVIATIONS ⚠️. Not release-ready.**

The code merged and 8/8 planned tests are reported passing. However, no evidence shows a real Slack message or email being delivered, which is what AC1 and AC2 claim.

| Field | Value |
|---|---|
| Feature | 2026-06-13-aml-threshold-monitoring |
| PR | #187, merged 2026-06-13 |
| DoD date | 2026-12-30 |
| DoR | PROCEED, Medium oversight, W1 acknowledged |
| Evidence basis | Inline PR description and test plan summary only. I have not inspected the source, tests or CI run. |

**Entry conditions:** ✅ Met. The PR is merged, and the story, test plan and DoR are present.

## AC coverage

| AC | Status | Evidence | Verification strength | Deviation or gap |
|---|---|---|---|---|
| AC1: Slack message sent to `#aml-alerts`, returns both `sent` | ⚠️ | T1 (channel), T2 (body contains alertId) | `unit` | Real delivery is unproven. No listed test asserts the success return `{ slack: 'sent', email: 'sent' }`. "Alert details" is only evidenced for alertId. |
| AC2: Email to `compliance@enterprise.com` with specified subject | ⚠️ | T3 (to/subject), T4 (body contains alertId) | `unit` | Real delivery is unproven. |
| AC3: Partial success returned, no throw | ✅ | T5, T6; Slack 5xx returns `{ slack: 'failed', email: 'sent' }` | `unit` | The strength is adequate, as this is the function's own behaviour. Only Slack failure is described; email failure and dual failure are not. |

I tagged these `unit` because the PR says `slackClient` and `emailTransport` are injected for testability, and it mentions no live check. Passing tests would not reveal a missing bot permission, a wrong channel, bad SMTP credentials or a filtered email.

**Option taken for AC1 and AC2:** 1, create follow-up work. I did not choose RISK-ACCEPT because a compliance alerting gap needs a named human to accept it.

**UI-evidence gate:** N/A, no browser-observable ACs.

## Out-of-scope check

✅ **No violations evident.** The PR lists only `src/compliance/alert-router.js` and its test file. Nothing described touches SAR filing, MLRO escalation, deduplication or threshold detection.

## Test plan coverage

| Check | Result |
|---|---|
| Planned tests implemented | 8/8 (T1–T8) |
| Passing | 8/8 per the PR description; CI run not independently checked |
| CSS-layout-dependent gaps | None |
| Unimplemented tests | None |

The plan states "No gaps", but its listed tests leave these assertions unevidenced:
- The success return value (AC1)
- Email failure and dual-channel failure (AC3)
- The audit timestamp (NFR-1)

## NFR check

| NFR | Status | Evidence | Gap |
|---|---|---|---|
| NFR-1: Audit log for every dispatch | ✅ Addressed | T7 (called per invocation), T8 (alertId and statuses). The PR confirms `audit-logger.js` is used and entries include `loggedAt`. | T8 is not described as asserting the timestamp, so that field rests on the PR statement. |

No separate NFR profile was supplied, so I used the story-level NFR. W1 records that the compliance team reviewed the audit log format.

## Metric signal

**M1: threshold breach detection latency (target < 15 minutes)**
- **Measurement possible yet?** Not yet
- **Signal:** `not-yet-measured`
- **Evidence note:** aml.2 supplies only the routing step. M1 needs aml.1 and aml.2 both live and integrated, and the supplied context says aml.1 integration is outstanding.
- **Date measured:** null

## Source issue closure

Not checked. No source issue is referenced in the bundle.

## Deviations

| # | Deviation | Affects |
|---|---|---|
| D1 | Slack and email delivery verified only at `unit` strength | AC1, AC2 |
| D2 | Success return value has no listed assertion | AC1 |
| D3 | Email failure and dual failure not evidenced | AC3 |
| D4 | Timestamp not listed as test-asserted | NFR-1 |

## Follow-up actions

| # | Action | Suggested owner | Before release? |
|---|---|---|---|
| 1 | Send a test alert through the real Slack and email integrations. Confirm arrival in `#aml-alerts` and the compliance inbox, and record the evidence. | Engineering with compliance | **Yes** |
| 2 | Assert the success return value, and confirm which alert details compliance needs in the message. | Engineering | **Yes** |
| 3 | Add tests for email failure and both channels failing. | Engineering | Recommended |
| 4 | Assert `loggedAt` in the audit entry test. | Engineering | Recommended |
| 5 | Confirm the current status of aml.1, then verify a detected breach reaches `routeAlert` and measure M1. | Tech lead | **Yes**, for the end-to-end feature |

## Completion summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> ACs satisfied: 1/3 fully, 2/3 awaiting live verification
> Deviations: 4 recorded
> Test gaps: no planned tests missing; 3 assertion gaps
> Verification strength: 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: N/A

**State update:** Not performed. This is an inline run, so no artefact, pipeline state, timing record or metric deferral was written. In a normal run, this result would set `releaseReady: false` and `health: "amber"`, with D1 as the blocker.

**Next step:** Do not run `/release` yet. Complete action 1 first, then update this DoD. Run `/trace` once every story in the feature, including aml.1, is DoD-complete.