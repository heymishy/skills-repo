# Definition of Done: rtp.3 - Enforce 10-second acknowledgement SLA

**Verdict: COMPLETE WITH DEVIATIONS ⚠️**

All 5 tests pass and scope is clean. However, AC1 and AC2 promise that an ACK is actually sent within a deadline, and the only identifiable evidence is unit tests using fake timers. That shows the timer logic works, not that a real pacs.002 leaves the system in time.

**Not release-ready** until follow-ups 1 and 2 are closed.

| Field | Value |
|---|---|
| PR | #209, merged per operator instruction (merge date not supplied) |
| Assessed | 2026-12-30 |
| ACs / tests | 3 / 5 |
| Mode | Inline: Step 1 confirmation skipped, no artefact saved |

## Entry conditions

| Condition | Result |
|---|---|
| PR merged | ✅ Stated by operator |
| Story and test plan | ✅ Supplied inline |
| DoR artefact | ✅ Not included; assumed to exist and have passed, per run instructions |

**Source issue closure:** Not checked. No source issue was supplied.

## AC coverage

| AC | Status | Evidence | Verification strength | Deviation |
|---|---|---|---|---|
| AC1: Positive ACK within 10s | ⚠️ | T1 and S1 PASS | `unit` | No evidence of a real ACK being sent within 10s |
| AC2: Negative ACK before the 10s deadline when processing exceeds 9,500ms | ⚠️ | T2 and S2 PASS; 9,500ms `setTimeout` in `withSlaTimer` | `unit` | Trigger is proven, but dispatch within the remaining 500ms is not |
| AC3: Receipt timestamp, ack timestamp and elapsed time logged per message | ✅ | T3, T4 and S3 PASS; PR states all three fields are always logged | `unit` | None. Confirm in the real log during follow-up 1 |

S1-S4 are recorded as PASS without an environment or method, so I have not counted them as live verification.

**UI-evidence gate:** N/A, no browser-observable ACs.

### Risk to resolve: work may continue after a negative ACK

`Promise.race` does not cancel the losing promise. Unless the code handles this separately, processing that passes 9,500ms can continue after the negative ACK is sent. It could then:

- complete the payment after the sender was told it was rejected
- send a second, positive ACK for the same message

The PR summary mentions no cancellation or guard, and no listed test covers late completion. This is a **potential defect to check in the code**, not a confirmed one.

## Out-of-scope check

✅ **No violations found.** The four changed files are limited to the SLA timer, message handler and tests. The performance harness supports NFR-1 and is not AML load testing infrastructure. This is based on the PR summary, not the diff itself.

## Test plan coverage

| Test | Covers | Implemented | Result |
|---|---|---|---|
| T1 | AC1 | ✅ | PASS |
| T2 | AC2 | ✅ | PASS |
| T3 | AC3 | ✅ | PASS |
| T4 | AC3 | ✅ | PASS |
| T_NFR_1 | NFR-1 | ✅ | PASS |

- **Planned test gaps:** None.
- **Additional coverage gap:** Late completion after a timeout, as described above.
- **CI:** Test output was supplied, but no CI run reference.
- **CSS-layout-dependent gaps:** None listed.

## NFR check

| NFR | Status | Evidence |
|---|---|---|
| NFR-1: P99 < 9,000ms at 40 tps, 200 messages | ✅ Met as specified | T_NFR_1 PASS with real timers (5,221ms test duration) |

Limits of this evidence:

- **Measured P99 is not recorded.** The output shows only that the threshold passed. The 5,221ms figure is the whole test's duration, not P99.
- **The load is brief.** At 40 tps, 200 messages is about 5 seconds of traffic, and P99 rests on roughly the slowest two messages.
- **Real dependency latency is not shown.** The AML screening is still a stub, so the result should not be read as production latency.

No security, data residency, availability or compliance NFRs were included in the supplied story.

## Metric signal

No metric context was supplied, so I cannot name the metrics linked to this story.

- **Signal:** not-yet-measured
- **Evidence note:** Only test results were supplied; there is no production ACK timing data or metric definition.
- **Date measured:** null

Once deployed, the AC3 log fields could provide the data for an SLA compliance measure.

## Deviations and decisions

| # | Deviation | Option taken |
|---|---|---|
| D1 | AC1 and AC2 lack evidence of real ACK dispatch within the deadline | Record as ⚠️ and follow up; no RISK-ACCEPT |
| D2 | Late completion after a negative ACK is untested | Create a follow-up; no RISK-ACCEPT, because the possible impact is a payment mismatch |

## Follow-up actions

Owners need to be assigned.

1. **Before release: verify AC1 and AC2 in a running environment.** Send one normal message and one delayed beyond 9,500ms. Confirm at the receiving end that each ACK arrives within 10 seconds, and check all three AC3 log fields for both.
2. **Before release: check late-completion behaviour.** Confirm that a timed-out message cannot complete the payment or send a second ACK. Add a regression test, and fix the code if there is no guard.
3. **Record the measured P99** from T_NFR_1, along with which dependencies were stubbed.
4. **Link the story's metric** and set a date for its first production measurement.
5. **Add the missing audit references:** merge date, CI run and source issue, if any.

## Completion summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> ACs satisfied: 1/3 fully, 2/3 with evidence gaps
> Deviations: 2 recorded
> Test gaps: 0 planned tests missing; 1 additional scenario uncovered
> Verification strength: 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: N/A - no browser-observable ACs

**Pipeline state:** Not updated, as required for inline mode. The matching values would be `releaseReady: false` and `health: "amber"`, with D1 and D2 noted in `blocker`.

**Next step:** Close follow-ups 1 and 2 before `/release`. I could not check whether the feature's other stories are DoD-complete. If this is the last one, run `/trace` before `/release`.