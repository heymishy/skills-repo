# Definition of Ready: ham.9, Payment status webhook notification handler

**Result: BLOCKED.** 2 hard blocks failed (H2, H8-ext). Coding agent instructions are withheld until they pass.

**Run notes:**
- This is a non-interactive run, so I took my recommended option at each prompt and state each choice below.
- I have no file-system or shell access in this run. I worked from the story, test plan, review, and approval extracts supplied in the request. I could not read the epic, `pipeline-state.json`, `pipeline-state.schema.json`, `/decisions`, or the NFR profile.
- I could not write any files. The artefacts and state updates below are the content to save, not saved files.

---

## Entry condition check

| Item | Status |
|------|--------|
| Story artefact | ✅ Supplied |
| Review report, no HIGH findings | ✅ Supplied (R1 MEDIUM open, R2 LOW deferred) |
| Test plan | ✅ Supplied (`ham.9-test-plan.md`) |
| AC verification script | ✅ Supplied (extract only, 1 scenario for AC1) |

Entry conditions are met.

---

## Step 1: Story loaded

- **Story:** Payment status webhook notification handler (ham.9)
- **Review:** no HIGH findings. Entry condition treated as PASS.
- **Test plan:** 5 tests (T1–T5) covering AC1 and three prose requirements
- **Verification script:** 1 scenario (AC1), reviewed by the payments operations lead before coding

**Choice:** proceeding with the check.

---

## Step 2: Contract Proposal

> **Contract Proposal: Payment status webhook notification handler (ham.9)**
>
> **What will be built:**
> - `src/payments/webhook-dispatcher.js`: subscribes to ham.7 status-change events, filters by `statusFilter`, builds the `{ paymentRef, status, timestamp }` body, computes the HMAC-SHA256 `X-Hamilton-Signature` from `process.env.WEBHOOK_SECRET` at dispatch time, sends HTTPS POST via Node `https`, runs the retry schedule (1s, 2s, 4s), and appends exhausted events to `logs/webhook-dead-letter.jsonl`.
> - `src/payments/subscriber-registry.js`: in-memory `Map` of subscriber endpoint and `statusFilter`.
>
> **What will NOT be built:**
> - Database-backed registry (in-memory Map only for MVP)
> - Per-subscriber rate limiting
> - Replay of historical events for new subscribers
> - Subscriber-side signature verification
> - Configurable dead-letter path (R2, deferred)
>
> **How each AC will be verified:**
>
> | AC | Test approach | Type |
> |----|---------------|------|
> | AC1: settled event → POST within 500ms, body shape correct | T1: dispatcher run against a local HTTPS stub with a real clock, not mocked timers | Integration |
> | AC1: `X-Hamilton-Signature` present and correct | T2: unit test recomputes HMAC over the body and compares | Unit |
> | Retry: 3 failures → dead-letter (prose, no AC) | T3: final state only. Backoff intervals not asserted (GAP-1) | Integration |
> | Filtering (prose, no AC) | T4: matching and non-matching subscribers | Unit |
> | Secret read at dispatch time (prose, no AC) | T5: spy confirms read timing | Unit |
>
> **Assumptions:**
> - ham.7 emits a status-change event containing `paymentRef`, `status`, and a timestamp.
> - `WEBHOOK_SECRET` is set in the environment at runtime and is never logged or returned in responses.
> - The registry starts empty on process start, and this is acceptable for MVP.
> - Retries count as dispatches for secret-read purposes. **This is unconfirmed. See finding F2.**
>
> **Estimated touch points:**
> - Files: `src/payments/webhook-dispatcher.js`, `src/payments/subscriber-registry.js`, `logs/webhook-dead-letter.jsonl` (runtime output), tests for each
> - Services: ham.7 payment status state machine (event source)
> - APIs: outbound HTTPS POST to subscriber endpoints (external)

---

## Step 3: Contract review

**AC1:** The contract verifies it with T1 (real clock) and T2 (signature recompute). The proposed implementation aligns with AC1. ✅

**Prose requirements (retry, filtering, rotation):** These are stated as requirements but are not ACs, so the contract has no AC to check them against. This is the root cause of H2 below.

**Additional finding F1 (benefit mismatch, not in the H/W list):**
- The benefit linkage targets M3: **≤200ms** from status change to delivery.
- AC1 allows **500ms**.
- A subscriber could meet AC1 and still miss M3, and the retry path can take 7s or more.
- **Recommendation:** resolve before sign-off. Either tighten the AC to 200ms (first attempt) or restate the metric target so it matches the AC.

**Additional finding F2 (secret rotation, ties to review R1):**
- The rule "read secret at dispatch time" is ambiguous for retries.
- A delivery in its 4s backoff that begins after rotation would be signed with the new secret, but the subscriber may still hold the old one. This is the exact failure the rotation requirement is meant to prevent.
- The review's R1 (MEDIUM, open) names this gap. Test T5 does not cover the in-flight case.
- **Recommendation:** the author must state which secret a retry uses, and add a test for it.

**Contract review: PASS for AC1. The prose requirements must become ACs (see H2). F1 and F2 need author decisions.**

---

## Hard blocks

| # | Check | Result | Detail |
|---|-------|--------|--------|
| H1 | As / Want / So with named persona | ✅ PASS | "Hamilton platform integration partner" is a role persona. Noted as a role, not a named individual. |
| H2 | ≥3 ACs in Given / When / Then | ❌ **FAIL** | Only AC1 is in GWT form. Retry, filtering, and rotation are prose requirements, not ACs. |
| H3 | Every AC has a test | ✅ PASS | AC1 covered by T1, T2. |
| H4 | Out-of-scope populated | ✅ PASS | Four items listed. |
| H5 | Benefit links to named metric | ✅ PASS | M3. See F1 for the target mismatch. |
| H6 | Complexity rated | ✅ PASS | 2. |
| H7 | No unresolved HIGH review findings | ✅ PASS | None. |
| H8 | Test plan has no uncovered ACs, or gaps acknowledged | ✅ PASS | GAP-1 is acknowledged in the gap table. See W5. |
| H8-ext | `schemaDepends` declared for upstream dependency | ❌ **FAIL** | Upstream ham.7 is listed, but there is no `schemaDepends` declaration. I could not check any field against `pipeline-state.schema.json`. |
| H9 | Architecture Constraints populated; no Category E HIGH | ✅ PASS | Populated. No Category E findings. |
| H-E2E | CSS-layout-dependent ACs | ✅ N/A | Backend only. |
| H-NFR | NFR profile or explicit "None" | ✅ PASS | "NFRs: None, reviewed 2026-05-10". Note: an HMAC secret and a payments event stream are a security concern. Consider whether the NFR "None" should be re-confirmed. |
| H-NFR-profile | Profile exists if NFRs declared | ✅ N/A | NFR declared as None. |
| H-NFR2 | Compliance NFRs have sign-off | ✅ N/A | None declared. |
| H-NFR3 | Data classification not blank | ✅ N/A | No NFR profile exists. Payments data is likely classifiable, so confirm this. |
| H-GOV | Discovery `## Approved By` has a non-engineering named approver | ✅ PASS | "Priya Sharma, Head of Platform Partnerships, 2026-04-15". Format is correct. This is a positive M1 signal. I used the extract supplied, not a live file read. |
| H-ADAPTER | Injectable adapters have wiring ACs | ✅ N/A | No `setX()` adapters declared. |
| H-INF | Infra-plan gate | ✅ N/A | `hasInfraTrack` not supplied, so treated as absent. |
| H-MIG | Migration-review gate | ✅ N/A | No migration track. |
| H-DESIGN | Design-token gate | ✅ N/A | No UI and no design track. |

**Failed blocks:**

> ❌ **BLOCKED: 2 hard blocks failed**
>
> **H2 Given/When/Then ACs:** only AC1 is in GWT form.
> *Fix:* promote the retry, filtering, and rotation requirements to GWT ACs. Draft wording below. The author must resolve F2 before the rotation AC can be written.
> - *AC2 (retry):* Given a delivery returns non-2xx or times out, when the dispatcher retries, then it retries up to 3 times at 1s, 2s, and 4s intervals, and after the third failure appends the event to `logs/webhook-dead-letter.jsonl`.
> - *AC3 (filter):* Given subscriber A has `statusFilter: ["settled"]` and subscriber B has an empty filter, when a payment transitions to "failed", then only subscriber B receives the event.
> - *AC4 (rotation):* [Blocked on F2. The author must state which secret a retry uses.]
>
> **H8-ext schema dependency:** no `schemaDepends` declaration for upstream ham.7.
> *Fix:* add `schemaDepends: [paymentRef, status, timestamp]`, or the actual ham.7 event field names. Confirm each one exists in `pipeline-state.schema.json`. I could not check this.
>
> **Knock-on:** once AC2–AC4 are added, H3 and H8 apply to them. AC2's backoff timing has no test (GAP-1), so H3 will fail unless a timing test is added or the author records a RISK-ACCEPT that is specific to AC2.
>
> Resolve these and re-run /definition-of-ready.

---

## Warnings

| # | Check | Result | Decision |
|---|-------|--------|----------|
| W1 | NFRs populated or "None confirmed" | ✅ Resolved | Story says "None, reviewed". Treated as confirmed. |
| W2 | Scope stability declared | ✅ Resolved | "Stable". |
| W3 | MEDIUM review findings in /decisions | ⚠️ **Acknowledged, not verified** | R1 is MEDIUM and still marked Open. The story says it was acknowledged in /decisions, but I cannot read that log. **Choice: option 2 (acknowledge and log).** A RISK-ACCEPT for R1 must be recorded. R1 is directly relevant to F2. |
| W4 | Verification script reviewed by domain expert | ✅ Resolved | Reviewed by the payments operations lead before coding. The script covers AC1 only. Retry, filter, and rotation have no verification scenarios, so add them when AC2–AC4 are written. |
| W5 | UNCERTAIN gap items addressed | ⚠️ **Acknowledged, not logged** | GAP-1 is marked "Accepted" with a reason, but no decision reference is given. **Choice: option 2.** A RISK-ACCEPT for GAP-1 must be recorded, specific to AC2 once it exists. |

**Outstanding decisions to log (cannot write in this run):**
1. RISK-ACCEPT: R1, secret rotation coordination, MEDIUM, open. Linked to F2.
2. RISK-ACCEPT: GAP-1, retry backoff timing not asserted. Accepted for MVP.

---

## Oversight level

I could not read the parent epic, so the level is not confirmed. **Choice: High.** Reasons: this is a payments flow with signed outbound calls to external partners, and the secret-rotation behaviour is unresolved. Confirm the epic's level before sign-off.

> 🔴 **High oversight.** Named sign-off required before assignment. Once blocks pass, the sign-off must be recorded in the DoR artefact (name and date). Suggested signer: the approver already on record, Priya Sharma, or the payments operations lead, who reviewed the verification script. Confirm which.

---

## Standards injection

The story has no `domain` field. Skipped silently, as the skill specifies.

---

## Coding Agent Instructions

**Withheld.** The skill requires this block only when all hard blocks pass. Issuing it now would hand the coding agent a story with unresolved rotation semantics and an unverified ACs set.

**When the block is issued, it must include:**
- Follow the inner coding loop in order (`/branch-setup` → `/implementation-plan` → `/subagent-execution` or `/tdd` → `/implementation-review` → `/verify-completion` → `/branch-complete`).
- Produce every inner-loop artefact listed in `governance/inner-loop-artefacts.json`. Skip an artefact only when the owner approves, and record `Skip: ham.9 <artefact-id>, approved by <name>` in the feature's `decisions.md`.
- Never log or return `WEBHOOK_SECRET`.
- Write the dead-letter entries to `logs/webhook-dead-letter.jsonl` without the secret.
- Commit this story artefact before merging the implementation (ADR-011).
- Open the PR as draft only.

---

## Completion output

> ❌ **Definition of ready: BLOCKED. ham.9, Payment status webhook notification handler**
>
> Hard blocks: 17/19 passed (2 failed: H2, H8-ext; N/A checks counted as passed)
> Warnings: 3 resolved / 2 acknowledged, RISK-ACCEPTs pending
> Oversight: High (provisional, epic not read)
>
> **Before re-running:**
> 1. Add AC2–AC4 in Given/When/Then form (draft above).
> 2. Resolve F1: align AC1's 500ms with M3's 200ms, or restate M3.
> 3. Resolve F2: state which secret a retry uses, and add a test for it.
> 4. Add the `schemaDepends` declaration and confirm the fields against `pipeline-state.schema.json`.
> 5. Log RISK-ACCEPTs for R1 and GAP-1 in /decisions.
> 6. Confirm the epic's oversight level and the named signer.
>
> Reply: done, and I'll re-run the check.

---

## State update

**I cannot write `pipeline-state.json` or the timing record in this run.** The mandatory state update therefore has not been completed. Apply the following:

```json
{
  "storyId": "ham.9",
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H2: only AC1 in Given/When/Then form (retry, filter, rotation are prose). H8-ext: no schemaDepends declaration for upstream ham.7.",
  "updatedAt": "[now]"
}
```

**Guardrails update, to be applied by a tool-enabled run:**
- H9 guardrails: no guardrail IDs are referenced in the supplied Architecture Constraints, so no entries to update.
- H-NFR: no NFR profile exists and the story declares None, so no NFR entries are written.

**Timing record:** `appendTimingRecord({ skill: "definition-of-ready", featureSlug: "hamilton-dr-failover", storySlug: "ham.9", stage: "definition-of-ready", startedAt: "[ISO timestamp captured at start of this run]" })`. I did not capture a start time in this run, so this record needs the real value.

**Capture log (`workspace/capture-log.md`, source: agent-auto):**
- Ambiguity: "in-flight deliveries must complete before new secret takes effect" does not define a coordination mechanism (R1, F2).
- Scope decision pending: retry, filter, and rotation requirements are not ACs (H2).
- Benefit gap: AC1 500ms vs M3 200ms (F1).

Pipeline state updated: **not confirmed**. This run had no file access.