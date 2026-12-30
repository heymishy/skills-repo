# Definition of Ready: ham.9, Payment status webhook notification handler

**Result: BLOCKED.** 2 hard blocks failed in the checklist, and contract review found 2 mismatches. I could not write the state file, the timing record, or the capture log because I have no file tools. Those writes are listed at the end for you to apply.

**Entry conditions:** The story artefact, review report, and test plan were provided. You stated that the verification script exists and passed, so I did not re-check it.

---

## CONTRACT PROPOSAL: Payment status webhook notification handler

**What will be built:**
- `src/payments/webhook-dispatcher.js`: subscribes to status-change events from the ham.7 state machine. For each event, it builds the payload `{ paymentRef, status, timestamp }` and sends an HTTPS POST to each matching subscriber using Node's `https` module. It computes `X-Hamilton-Signature` as HMAC-SHA256 over the payload, using `process.env.WEBHOOK_SECRET` read at dispatch time. It retries failed deliveries 3 times with 1s, 2s, and 4s backoff, then appends failures to `logs/webhook-dead-letter.jsonl`.
- `src/payments/subscriber-registry.js`: an in-memory Map of subscribers, each with a `statusFilter` array. An empty array means the subscriber receives all events.

**What will NOT be built:**
- Database-backed subscriber persistence. The story puts this out of scope for the MVP.
- Per-subscriber rate limiting, since the MVP volume does not need it.
- Replay of historical events for new subscribers.
- Subscriber-side signature verification, which is the subscriber's responsibility.
- A configurable dead-letter path (R2, deferred to post-MVP).
- A drain or coordination mechanism for secret rotation beyond reading the secret at dispatch time. This depends on how R1 is resolved.

**How each AC will be verified:**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: settled event triggers POST within 500ms, correct body, valid signature | T1: integration test against a local mock HTTPS server, timing asserted; T2: recompute the HMAC in the test and compare it to the header | Integration |
| Retry: 3 attempts with 1s/2s/4s backoff, then dead-letter | T3: fake timers to assert the backoff intervals and the dead-letter entry. This is a revision: the test plan currently checks only the final state | Unit |
| Subscriber filtering | T4: matching and non-matching `statusFilter` cases | Unit |
| Secret rotation | T5: spy confirms the secret is read at dispatch time. Plus a test that in-flight deliveries keep the old secret (see contract review) | Unit |

**Assumptions:**
- ham.7 is complete and emits status-change events that include `paymentRef`, `status`, and `timestamp`.
- The subscriber registry runs in a single process, so an in-memory Map is sufficient.
- The 500ms budget is measured from the moment the event is emitted.

**Estimated touch points:**
- Files: `src/payments/webhook-dispatcher.js`, `src/payments/subscriber-registry.js`, runtime output `logs/webhook-dead-letter.jsonl`
- Services: ham.7 payment status state machine (event source)
- APIs: outbound subscriber HTTPS endpoints

---

## CONTRACT REVIEW

❌ **Contract mismatch 1, hard block**
- **AC:** Secret rotation: "in-flight deliveries using the old secret must complete before the new secret takes effect."
- **Proposed approach:** T5 verifies only that the secret is read at dispatch time.
- **Issue:** A dispatch-time read does not show that in-flight deliveries finish on the old secret. The test checks a different property. This is also the open MEDIUM finding R1, which says the coordination mechanism is undefined.
- **Revision needed:** Define the mechanism (for example, capture the secret per delivery attempt and make the rotation boundary explicit) and add a test that an in-flight delivery signs with the old secret after rotation.

❌ **Contract mismatch 2, hard block**
- **AC:** Retry behaviour: exponential backoff of 1s, 2s, and 4s.
- **Proposed approach:** T3 checks only the dead-letter entry after 3 failures.
- **Issue:** The stated backoff intervals are not verified. The test plan accepted this gap as GAP-1, but the contract should still cover the requirement. Fake timers make this cheap to test.
- **Revision needed:** Revise T3 to assert the 1s, 2s, and 4s intervals using fake timers.

⚠️ **Note (not a hard block): latency target mismatch**
AC1 allows 500ms. The benefit metric M3 targets ≤200ms. The author should confirm which budget applies and align the AC or the metric. The contract tests the 500ms AC as written.

❌ **Contract review: FAILED.** Revise the contract before proceeding.

---

## CHECKLIST

| # | Check | Result | Notes |
|---|-------|--------|-------|
| H1 | As / Want / So with named persona | ✅ PASS | "Hamilton platform integration partner" is a named role. |
| H2 | At least 3 ACs in Given / When / Then | ❌ **FAIL** | Only AC1 is in GWT form. Retry, filtering, and rotation are written as prose requirements ("must also handle"), not as ACs. |
| H3 | Every AC has a test | ✅ PASS | AC1 is covered by T1 and T2. The prose requirements are covered by T3 to T5. |
| H4 | Out-of-scope populated | ✅ PASS | Four items listed. |
| H5 | Benefit linkage names a metric | ✅ PASS | M3 is named. |
| H6 | Complexity rated | ✅ PASS | Rated 2. |
| H7 | No unresolved HIGH review findings | ✅ PASS | R1 is MEDIUM and R2 is LOW. |
| H8 | Test plan has no uncovered ACs, or gaps are acknowledged | ✅ PASS | GAP-1 (backoff timing) is explicitly acknowledged. See contract mismatch 2. |
| H8-ext | Schema dependency declaration for upstream ham.7 | ❌ **FAIL** | The story has upstream dependency ham.7, but the contract declares no `schemaDepends`. I also could not check any declared fields against `pipeline-state.schema.json`, because it was not provided. |
| H9 | Architecture Constraints populated; no Category E HIGH | ✅ PASS | Populated. ADR-011 artefact-first ordering applies. |
| H-E2E | CSS-layout-dependent ACs need E2E tooling | ✅ N/A | No CSS-layout-dependent ACs. |
| H-NFR | NFR profile or explicit "None" | ✅ PASS | "NFRs: None — reviewed 2026-05-10." |
| H-NFR2 | Compliance NFRs have human sign-off | ✅ N/A | No compliance NFRs declared. |
| H-NFR3 | Data classification not blank | ✅ PASS (concern) | No NFR profile exists because NFRs are declared None. The payload includes `paymentRef`, which may be classified as financial data. The author should confirm its classification. |
| H-NFR-profile | NFR profile exists if NFRs declared | ✅ N/A | NFRs declared None. |
| H-GOV | Named non-engineering approver in discovery | ✅ PASS | "Priya Sharma — Head of Platform Partnerships — 2026-04-15." Non-engineering role, so this is a positive M1 signal. |
| H-ADAPTER | Injectable adapter wiring | ✅ N/A | No `setX()` adapters introduced. |
| H-INF | Infra-plan gate | ✅ N/A | `hasInfraTrack` not provided. Confirm it is absent or false. |
| H-MIG | Migration-review gate | ✅ N/A | No migration track. |
| H-DESIGN | Design-token gate | ✅ N/A | No design-system track. |

**Hard blocks: 2 failed (H2, H8-ext), plus 2 contract mismatches.**

**Warnings** (choices made without you, per the non-interactive instruction):

- **W1 NFRs confirmed:** ✅ Acknowledged. The story declares "None" with a review date.
- **W2 Scope stability:** ✅ Stable.
- **W3 MEDIUM findings acknowledged in /decisions:** ⚠️ R1 is open. My recommended option is **1, resolve now**, not accept. R1 is the same issue as contract mismatch 1, so accepting the risk would leave the rotation requirement undefined.
- **W4 Verification script reviewed by domain expert:** ⚠️ Unconfirmed. I chose **1, resolve now**: confirm who reviewed the script for AC1's signature and timing checks.
- **W5 Unaddressed UNCERTAIN gaps:** ⚠️ GAP-1 is accepted in the test plan, but it overlaps with contract mismatch 2. I chose **1, resolve now**.

**Oversight level:** Cannot confirm. The parent epic was not provided. Because this is partner-facing payment state, I recommend treating it as **High** until the epic is checked. No sign-off is recorded here.

**Standards injection:** The story has no `domain` field, so this step was skipped silently.

---

## READY / BLOCKED

❌ **BLOCKED: 2 hard blocks failed**

- **H2 Given/When/Then ACs:** Only one AC is in GWT form. Retry, filtering, and rotation must each be written as a GWT AC, with its own test mapping. **Fix:** rewrite the prose requirements as ACs.
- **H8-ext schema dependency:** No `schemaDepends` declaration for the upstream ham.7 dependency. **Fix:** declare the fields the dispatcher reads from ham.7 events (likely `paymentRef`, `status`, `timestamp`) and check them against `pipeline-state.schema.json`.

**Also required before resubmission:**
- Resolve contract mismatch 1 (rotation semantics, R1) and contract mismatch 2 (backoff timing test).
- Clarify the 500ms versus 200ms latency target.
- Confirm the data classification of `paymentRef`.
- Confirm the verification-script reviewer (W4).

Re-run `/definition-of-ready` after these are fixed.

---

## CODING AGENT INSTRUCTIONS

**Withheld.** Instructions are produced only when all hard blocks pass. Do not assign ham.9 to the coding agent yet.

---

## Actions I could not complete (no file tools)

**1. Update `.github/pipeline-state.json` for ham.9:**
```json
{
  "stage": "definition-of-ready",
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H2: only 1 of 3 required ACs is in Given/When/Then format; retry, filtering, and rotation are prose requirements",
  "updatedAt": "<now>"
}
```
Also add a second blocker note for H8-ext and the two contract mismatches.

**2. Guardrails update:** H9 passed, so the relevant guardrails are `met`. H-NFR is "None", so no NFR entries are added. Use only schema-valid status values.

**3. Timing record:** Append one record to `.github/pipeline-timings.jsonl` via `appendTimingRecord({skill: "definition-of-ready", featureSlug: "2026-04-15-hamilton-dr-failover", storySlug: "ham.9", stage: "definition-of-ready", startedAt: <ISO 8601 start>})`.

**4. Capture log entries** for `workspace/capture-log.md` (source: agent-auto):
- Ambiguity: secret rotation in-flight semantics are undefined (R1).
- Scope/consistency: AC1 500ms versus M3 ≤200ms.
- Blocker cause: story ACs are mostly prose, not GWT, which is why H2 failed.

**5. /decisions:** No RISK-ACCEPT was recorded, because no human has accepted a risk. If the author chooses to accept any open item, log it with `/decisions` before the next run.