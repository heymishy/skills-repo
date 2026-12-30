# Definition of Done: rtp.3 (Enforce 10-second acknowledgement SLA)

**Verdict: COMPLETE WITH DEVIATIONS**

Eval mode applies: I have not saved an artefact or updated `pipeline-state.json`. I also have no tool access in this session, so the source-issue closure check (Step 1) and the saved DoD path are not produced here. The DoR artefact was not included, so I treat it as present and passed, as instructed.

**Entry conditions:** PR #209 is reported merged. Story, test plan, and DoR are treated as present.

## 1. AC coverage

| AC | Evidence | Verification strength | Status |
|----|----------|-----------------------|--------|
| AC1: Positive pacs.002 ACK within 10s on completion | T1 (Jest fake timers), S1 PASS | `unit` | ⚠️ |
| AC2: Negative pacs.002 ACK before deadline when processing exceeds 9,500ms | T2 (Jest fake timers), S2 PASS | `unit` | ⚠️ |
| AC3: Receipt timestamp, ack timestamp, elapsed written to log | T3, T4 (unit), S3 PASS | `unit` | ✅ |
| NFR-1: P99 < 9,000ms at 40 tps, 200 messages | T_NFR_1 (real timers), S4 PASS | `integration-real-code` (harness stub status not stated) | ✅ |

**Why AC1 and AC2 are ⚠️:** Both claim an ACK was *sent* to a counterparty, which is a real-world effect. The evidence is unit tests with fake timers, which prove the code path runs but not that a pacs.002 reached the network within the window. The 9,500ms timer is also never exercised in real time. Under the verification-strength rule these cannot be marked ✅ on this evidence alone.

**Why AC3 is ✅:** The claim is internal (a log entry), and unit tests on the logger call are adequate for it. The sink is assumed, not confirmed, so this is still a minor note.

**NFR-1 notes:** The test passes its assertion (P99 < 9,000ms) over 200 messages at 40 tps. The run took 5,221ms, which is consistent with 200 messages at 40 tps. The measured P99 value is not recorded, so the margin under the 9,000ms target is unknown.

## 2. Out-of-scope check

The diff touches only four files: `rtp-sla-timer.js`, `rtp-message-handler.js`, and two test files. None touch fraud vendor integration, outbound RTP, AML load infrastructure, or batch reconciliation. **Passes.**

Deviation to note: the out-of-scope narrative refers to "the Contract Proposal" rather than the rtp.3 story and epic. This looks like copied text from another artefact and should be corrected.

## 3. Test plan coverage

All five planned tests are reported passing (`npm test`). No gaps. No `CSS-layout-dependent` gaps, so the layout audit does not apply.

Coverage gap: the negative path (processing genuinely exceeding 9,500ms) is only covered with fake timers. The real-timer perf test covers normal-load throughput, not the timeout branch.

## 4. UI-evidence gate

Not applicable. No AC describes browser-observable behaviour.

## 5. NFR check

NFR-1 is evidenced by the passing perf test. Recording the measured P99 value would close the margin question.

## 6. Metric signal

No metric context was included in the bundle, so no signal can be recorded. Recorded as **not assessed**. This needs to be filled in from the feature's `metrics` array.

## Follow-up actions

1. **AC1 and AC2 live verification:** confirm pacs.002 ACKs are transmitted within 10s (and the negative ACK before the deadline) against a sandbox or staging endpoint. Until then, these ACs stay ⚠️.
2. **Record measured P99:** add the actual P99 value from the 200-message run to the DoD, and state whether the harness uses the real handler or a stub.
3. **Negative-path real-timer test:** add a test where processing truly exceeds 9,500ms, so the timeout branch is exercised without fake timers.
4. **Metric signal:** supply the rtp.3 metric context and record the signal.
5. **Out-of-scope wording:** replace "Contract Proposal" with the rtp.3 story and epic references.
6. **Source issue:** run the source-issue closure check once tools are available.

## Pipeline state (would be written if not in eval mode)

- `dodStatus: complete`, `prStatus: merged`, `stage: definition-of-done`
- `health: amber`, `releaseReady: false`
- `blocker`: AC1 and AC2 unverified against real transmission; see follow-up 1