# Test plan: FRAUD-1.1, publish payment events to fraud detection

**The plan is drafted, but AC2 has no automated coverage and no confirmed way to check it manually.** I couldn't read or write files here, so both outputs are below for you to save.

**Choices made for you**

| Step | Choice |
|---|---|
| Story | FRAUD-1.1, 3 ACs, review assumed passed (report not seen) |
| Stack | Option 1, the repo's configured stack. **Not confirmed**, as I couldn't read `package.json` |
| Test data | Option 6, mixed |
| AC2 | Option 1, manual verification only. I also recommend rewriting it (see below) |
| Browser/layout check | No AC depends on layout, so no browser tests |

**Resolve before `/definition-of-ready`**

1. **AC2 depends on a third party.** "The fraud detection system records a fraud evaluation event" is not something your team can build or observe. The supplier must provide evidence (screen, report or export). I suggest rewriting AC2 around an agreed message contract that the supplier accepts, keeping the live check as a release step.
2. **The message may lack fields the fraud models need.** AC1 has no currency and no success/failure status. Without them, an amount is ambiguous and a failed payment looks like a successful one. Confirm with the supplier.
3. **AC3 leaves behaviour undefined:** first retry delay, maximum delay, publish timeout, duplicate handling and ordering. AC3 also doesn't cover a crash before the event is queued, or the queue itself failing. Either could lose events despite "every payment event".
4. **NFRs say "None", without "confirmed".** For a payment flow carrying customer IDs, check security (topic access, encryption), retention and peak volume.

---

## File 1: `artefacts/2026-03-15-fraud-detection-integration/test-plans/fraud-1.1-publish-payment-events-test-plan.md`

### Test plan: FRAUD-1.1

**Test runner:** `<TEST_COMMAND>`, to be confirmed from `package.json` or the repo's equivalent. Tests below are framework-neutral.

### Test data strategy

| AC | Source | Availability |
|---|---|---|
| AC1 | Synthetic events; mock/spy `MessagePublisher`; local broker container | Self-contained |
| AC3 | Synthetic events; failing or hanging publisher; fake clock; real database and broker containers | Self-contained |
| AC2 | Synthetic payments in a connected end-to-end environment | ⚠️ **Not confirmed** |

- **Sensitivity:** no real or production data. The five fields contain no card data. Customer IDs must be synthetic.
- ⚠️ **TEST DATA GAP (AC2):** the environment, any merchant or customer records the fraud system needs, and access to its evidence are unconfirmed. Suggested owner: platform team with the supplier.

**Standard event:** `txn-test-001`, amount `125.50`, `merchant-test-01`, `customer-test-01`, timestamp `2026-01-15T10:00:00Z`. Use current time in latency tests.

### AC coverage

| AC | Unit | Integration | Manual | Status |
|---|---|---|---|---|
| AC1 | U1–U3 | I1, I2 | Scenario 1 | Covered |
| AC2 | — | — | Scenario 2 | ⚠️ Manual only |
| AC3 | U4–U9 | I3, I4 | Scenario 3 | Covered, subject to open points |

### Unit tests

All must fail before implementation.

| ID | Test name | AC | Precondition | Action | Expected result | Edge |
|---|---|---|---|---|---|---|
| U1 | publishes all fields for a successful payment | AC1 | Spy publisher | Process successful standard event | Exactly one publish to `payments.fraud-detection` with the five exact values | No |
| U2 | publishes all fields for a failed payment | AC1 | Spy publisher; payment set to fail | Process event | Same as U1; payment still reports failure | Yes |
| U3 | calls publisher within 500ms of the event | AC1 | Spy publisher; fake clock | Process event | Publish called no more than 500ms after the event occurs | No |
| U4 | queues the event when publish rejects | AC3 | Publisher rejects | Process event | One retry entry containing the topic and all five values | No |
| U5 | keeps the payment outcome when publish rejects | AC3 | Publisher rejects; run for success and failure | Process event | No publish error reaches the caller; outcome is unchanged; event is queued | Yes |
| U6 | does not hold up payment when publish hangs | AC3 | Publisher never resolves | Process event, then advance past publish timeout | Payment completes without waiting for publish; event is queued after the timeout | Yes |
| U7 | retries with exponential backoff | AC3 | Queued event; publisher rejects; test config of 1s base, factor 2 | Advance fake clock | Retries occur after successive delays of 1s, 2s, 4s and 8s, not earlier | No |
| U8 | stops retrying after successful delivery | AC3 | Publisher fails twice, then succeeds | Advance fake clock | Entry is removed or marked delivered; no further publishes | No |
| U9 | keeps the event through a long outage | AC3 | Publisher rejects 20 times, then succeeds | Advance fake clock | Entry is retained throughout and then delivered | Yes |

The delays in U7 are test settings, not agreed requirements. U5 also asserts queuing because "payment unaffected" alone would pass before implementation.

### Integration tests

| ID | Test name | AC | Setup and action | Expected result |
|---|---|---|---|---|
| I1 | delivers a successful payment event through the broker | AC1 | Local broker and test consumer; process successful payment | Consumer receives all five exact values within 500ms of the event |
| I2 | delivers a failed payment event through the broker | AC1 | As I1 with a failed payment | Same as I1 |
| I3 | recovers after a broker outage | AC3 | Stop broker; process payment; restart broker | Payment outcome unchanged; entry appears in the database; event then arrives at the consumer and the entry is cleared |
| I4 | delivers a queued event after service restart | AC3 | Stop broker; process payment; restart service; restart broker | Queued event survives and is delivered |

I1 and I2 measure latency to consumer receipt, which is stricter than measuring publish time. I3 and I4 must allow for duplicate delivery until that rule is agreed.

### NFR tests

None. The story states "None for this story". The 500ms limit is part of AC1 and is tested there.

### Gap table

| AC | Gap | Gap type | Handling | Risk |
|---|---|---|---|---|
| AC2 | No automated test; no access to the fraud system's internal state | External dependency | Manual Scenario 2; log RISK-ACCEPT | Events could be published but rejected or misread by the fraud system, and CI would not detect it |
| AC2 | No confirmed environment or evidence source | Test data / environment | Log as DEPENDENCY | Scenario 2 cannot be run |
| AC3 | Duplicates, ordering, crash before queuing, queue failure | Unspecified behaviour | Return to the story owner | Lost or duplicated events |

---

## File 2: `artefacts/2026-03-15-fraud-detection-integration/verification-scripts/fraud-1.1-publish-payment-events-verification.md`

### Verification script: payment events reach fraud detection

**Setup**
- Use a test environment only, never production.
- You need a way to make successful and declined test payments, and a viewer for the message channel `payments.fraud-detection`.
- For Scenario 2, you also need the fraud system connected and its supplier's screen or report.
- For Scenario 3, you need someone who can switch the message channel off and on.
- Automated tests: run `<TEST_COMMAND>` (not yet confirmed).

**Scenario 1: payment details are sent (AC1)**
1. Make a test payment that succeeds. Write down the transaction ID, amount, merchant, customer and time.
2. Open the message viewer for `payments.fraud-detection`.
3. Check there is a message for that transaction with all five details matching.
4. Check the message appeared within half a second of the payment. Use the recorded times, not a stopwatch.
5. Repeat with a payment that is declined. A message must appear for it too.

**Broken looks like:** no message, a missing or wrong detail, or a delay over half a second.

**Scenario 2: the fraud system records the payment (AC2, manual only)**
1. Make a new successful test payment and write down the five details.
2. Open the fraud system's screen or report and search for the transaction ID.
3. Check there is a fraud evaluation record with the same transaction ID, amount, merchant, customer and time. Allow for time zone differences in how the time is shown.
4. Repeat with a declined payment.

**Broken looks like:** no record, or any detail that differs. If you can't access the screen or report, record this scenario as **not run**, not as passed.

**Scenario 3: payments carry on while the channel is down (AC3)**
1. Ask for the message channel to be switched off.
2. Make a test payment. It should succeed as normal, with no error and no noticeable delay.
3. Ask for the channel to be switched back on.
4. Watch the message viewer. The payment's message should arrive without anyone resending it. This may take a while because the wait between retries grows.
5. Extra check: repeat, but have the payment service restarted while the channel is off. The message should still arrive.

**Broken looks like:** the payment fails or hangs, or the message never arrives.

**Reset:** switch the channel back on, let waiting messages arrive, and use a new payment for each scenario.

---

## Records to add (not written)

**`.github/pipeline-state.json`**, merged into the FRAUD-1.1 story entry:
```json
{
  "stage": "test-plan",
  "updatedAt": "2026-12-31",
  "testPlan": {
    "status": "written",
    "totalTests": 13,
    "passing": 0,
    "artefact": "artefacts/2026-03-15-fraud-detection-integration/test-plans/fraud-1.1-publish-payment-events-test-plan.md"
  },
  "acTotal": 3,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```
`health` is "green" because the skill requires it. It does not mean the AC2 gap is resolved.

**`/decisions`**
- RISK-ACCEPT (proposed, needs a named approver): AC2 is verified manually only.
- DEPENDENCY: end-to-end environment and supplier evidence for AC2.

**`workspace/capture-log.md`**
> 2026-12-31 (source: agent-auto): FRAUD-1.1 AC2 is manual only because the fraud system is an external service. Recommended rewriting AC2 around an agreed message contract. Currency and payment status are missing from the AC1 message.

**Status:** 9 unit, 4 integration and 0 NFR tests. AC1 and AC3 have automated tests; AC2 is manual only. **Pipeline state has not been updated**, and no timing record was added to `.github/pipeline-timings.jsonl`.

**Next step:** have a fraud operations expert check the verification script, and settle points 1–3 above with the story owner and supplier before `/definition-of-ready`.