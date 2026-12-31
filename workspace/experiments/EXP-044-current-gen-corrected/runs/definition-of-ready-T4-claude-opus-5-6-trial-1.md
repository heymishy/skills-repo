# Definition of Ready: ham.11, Payment status change audit trail

**Result: PROCEED.** No hard blocks failed and no warnings are open. **I had no file access in this run, so nothing has been saved.** The artefact contents and state changes are below for you to apply.

> **Story loaded:** Payment status change audit trail (ham.11)
> **Review:** PASS, 0 HIGH, 1 MEDIUM (acknowledged). The extract gives no run number or date.
> **Test plan:** 5 tests covering 4 ACs
> **Verification script:** 4 scenarios

Choice taken: **go**.

---

## CONTRACT PROPOSAL

**What will be built:**
- A new module, `src/payments/audit-trail.js`, exporting only `appendAuditRecord(event)` and `_getLogPath()`.
- `appendAuditRecord` builds a six-field record and writes it as one JSON line to `logs/payment-audit.jsonl` using `fs.appendFileSync`. Write errors are not caught.
- A subscription connecting ham.7's status change events to `appendAuditRecord`. It sits outside the module, because AC3 limits the module's exports.
- Tests T1 to T5.

**What will NOT be built:**
- Log rotation, archival or shipping, which belong to infrastructure.
- Application-layer encryption, which is handled at the storage layer.
- An audit query or reporting UI, which is a separate future story.
- Tamper-evident hashing, deferred in the 2026-05-10 decision.
- Retry or alerting after a failed write. This is deferred to ham.13 under DEC-2026-05-14-audit-error-handling.

**How each AC will be verified:**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: record appended within 1s | T1: trigger `pending` → `processing` through the real ham.7 state machine, then check all six fields and elapsed time | Integration |
| AC2: schema valid | T2: parse the written line and validate it. T3: check there are no extra top-level fields | Unit |
| AC3: no overwrite path | T4: check the exports are exactly the two permitted functions | Unit |
| AC4: write errors propagate | T5: mock `fs.appendFileSync` to throw, then check the same error reaches the caller | Unit |

**Assumptions:**
1. ham.7 is complete, and its events carry `operator` and `correlationId`.
2. ham.7 delivers events synchronously. If not, a thrown error may never reach the state machine, as AC4 intends.
3. `timestamp` is the time of the transition, not the time of the write.
4. An event missing a required field throws and writes nothing, so no invalid record enters the log.
5. The `logs/` directory exists and is writable in each environment.

**Estimated touch points:**
- **Files:** `src/payments/audit-trail.js` (new), the existing file where ham.7 event subscribers are registered (path not given in the story), and the ham.11 test file(s)
- **Services:** none
- **APIs:** none

**Schema dependency:** `schemaDepends: []`. The ham.7 dependency is on runtime events, not on any `pipeline-state.json` field.

---

## CONTRACT REVIEW

> ✅ **Contract review passed**: the proposed implementation aligns with all ACs.

T1 must go through the real state machine. Calling `appendAuditRecord` directly would pass even if the subscription were never connected.

---

## CHECKLIST

### Hard blocks

| # | Result | Evidence |
|---|--------|----------|
| H1 | PASS | As / I want / So that; persona is the Hamilton compliance officer |
| H2 | PASS | 4 ACs in Given / When / Then format |
| H3 | PASS | AC1: T1; AC2: T2, T3; AC3: T4; AC4: T5 |
| H4 | PASS | 4 out-of-scope items |
| H5 | PASS | M2, AML/CFT audit trail completeness |
| H6 | PASS | Complexity 1 |
| H7 | PASS | No HIGH findings |
| H8 | PASS | All ACs covered; no gaps |
| H8-ext | PASS | Upstream ham.7 is listed, so a declaration is required. `schemaDepends: []` names no fields to check |
| H9 | PASS | Constraints populated; no Category E HIGH findings |
| H-E2E | PASS | No CSS-layout-dependent ACs |
| H-NFR | PASS | Feature NFR profile exists |
| H-NFR2 | PASS | Priya Sharma, 2026-04-20, DEC-2026-04-20-amlcft-scope |
| H-NFR3 | PASS | RESTRICTED |
| H-NFR-profile | PASS | Story declares NFRs and the profile exists |
| H-GOV | PASS | Priya Sharma, Head of Platform Partnerships, 2026-04-15. Non-engineering approver; positive M1 signal |
| H-ADAPTER | N/A | No `setX()` adapter introduced |
| H-INF | N/A | No infra track indicated in the supplied material |
| H-MIG | N/A | No migration track indicated in the supplied material |
| H-DESIGN | N/A | No design-system track indicated in the supplied material |

I could not read `pipeline-state.json`. If `hasInfraTrack`, `hasMigrationTrack` or `hasDesignSystemTrack` is true for ham.11, run the matching gate before assignment.

### Warnings

| # | Result | Evidence |
|---|--------|----------|
| W1 | Clear | NFRs populated through the feature profile |
| W2 | Clear | Scope declared stable |
| W3 | Clear | R1 acknowledged in DEC-2026-05-14-audit-error-handling |
| W4 | Clear | Reviewed by the payments operations lead |
| W5 | Clear | No UNCERTAIN items |

No new RISK-ACCEPT entries are needed.

### Observations (non-blocking)

1. **Records could be lost in a failover.** The log is a local file, and `appendFileSync` does not guarantee a flush to disk. Records not yet shipped when the primary site fails could be lost, which affects M2 and the 5-year retention obligation. Confirm the log-shipping owner and the acceptable loss window with infrastructure before go-live.
2. **Check the statutory citation.** From memory, the AML/CFT Act's record-keeping duties are in the main body of the Act, around sections 49 to 55, not "Schedule 2, section 4(b)". Ask compliance or legal to confirm. The sign-off itself is documented, so H-NFR2 still passes.
3. **An audit failure could affect webhooks.** If ham.7 uses a standard Node `EventEmitter`, an error thrown by the audit subscriber stops later subscribers from running. That could include the ham.9 webhook dispatcher.
4. **Only one transition is named in the ACs.** The story and M2 cover every transition, but AC1 tests only `pending` → `processing`. I recommend running T1 across all transitions ham.7 supports.

---

## READY/BLOCKED

> ✅ **Definition of ready: PROCEED - Payment status change audit trail**
>
> Hard blocks: 16/16 applicable passed, 4 not applicable
> Warnings: 0 acknowledged / 0 outstanding
> Oversight: **Low**, no sign-off required by the epic

**Standards injection:** Story has no `domain` field, so this was skipped.

---

## Coding Agent Instructions

**Story:** ham.11, Payment status change audit trail
**Story artefact:** the ham.11 file under `artefacts/2026-04-15-hamilton-dr-failover/stories/`
**Test plan:** `artefacts/2026-04-15-hamilton-dr-failover/test-plans/ham.11-test-plan.md`
**Contract:** `artefacts/2026-04-15-hamilton-dr-failover/dor/ham.11-dor-contract.md`
**Oversight:** Low

**Goal:** Make T1 to T5 pass and satisfy AC1 to AC4. Do not add behaviour beyond the contract.

**Before coding, confirm the following. Stop and report if any is false:**
- ham.7 is complete.
- Its events include the payment reference, both statuses, `operator` and `correlationId`. Never fill in placeholder values.
- Its events are delivered synchronously, and a subscriber's error reaches the state machine.
- The ham.11 story artefact is committed (ADR-011).

**Build:**
- Create `src/payments/audit-trail.js`, exporting exactly `appendAuditRecord` and `_getLogPath`.
- Write one JSON object per line with exactly these fields: `timestamp`, `paymentRef`, `fromStatus`, `toStatus`, `operator`, `correlationId`.
- Use `fs.appendFileSync` only. Add no truncate, overwrite or delete path.
- Let write errors propagate unchanged. Do not catch, wrap or only log them.
- Throw on events with missing required fields, and write nothing.
- Register the subscription outside the module, as a separate task in the implementation plan.

**Test:**
- Write failing tests first.
- Drive T1 through the real state machine, covering every transition it supports.
- Check whether an audit write failure prevents the ham.9 dispatcher from running, and report the result in the PR. Do not redesign event handling to address it.
- Use a temporary location or cleanup so tests leave no records in the real audit log.
- Treat payment data as RESTRICTED: use synthetic data and keep record contents out of console output and the PR.

**Out of scope:** rotation, archival, shipping, encryption, query UI, record hashing, and retry or alerting.

**Follow the inner loop in order:**
1. `/branch-setup`
2. `/implementation-plan`
3. `/subagent-execution` (recommended) or `/tdd` per task
4. `/implementation-review`
5. `/verify-completion`
6. `/branch-complete`, opening a **draft** PR. Never mark it ready for review.

Produce every inner loop artefact listed in `governance/inner-loop-artefacts.json`. Skip one only when the owner says so. The owner's approval is required before anyone adds this line to the feature's `decisions.md`:

`Skip: <story-id> <artefact-id>, approved by <name>`

The branch complete gate refuses a story that lacks an artefact and has no such line.

**If anything is ambiguous:** stop and record the question in a PR comment. Do not guess.

---

## Next steps

1. Save the DoR output to `artefacts/2026-04-15-hamilton-dr-failover/dor/ham.11-dor.md`.
2. Save the Contract Proposal to `artefacts/2026-04-15-hamilton-dr-failover/dor/ham.11-dor-contract.md`.
3. Apply the state update below.
4. Assign the story to the coding agent, or run `/issue-dispatch`. It adds the `Closes #[issueNumber]` line to the PR automatically.
5. After the PR is merged, run `/definition-of-done`.

## State update: not written

**Story entry in `.github/pipeline-state.json`:** I treated your non-interactive instruction as confirmation to proceed. Applying `signed-off` records that human confirmation.

```json
{
  "stage": "definition-of-ready",
  "dorStatus": "signed-off",
  "health": "green",
  "updatedAt": "<ISO 8601 time of write>"
}
```

**Feature-level `guardrails[]`, merged by `id`:** the performance and security items are `not-met` because nothing has been built yet.

```json
[
  { "id": "ADR-011", "category": "adr", "label": "Artefact-first", "status": "met", "assessedBy": "/definition-of-ready", "assessedAt": "<ISO 8601 time of write>" },
  { "id": "NFR-audit-append-latency", "category": "nfr", "label": "Audit record append within 1 second", "status": "not-met", "assessedBy": "/definition-of-ready", "assessedAt": "<ISO 8601 time of write>" },
  { "id": "NFR-amlcft-retention-scope", "category": "nfr", "label": "AML/CFT 5-year retention obligation signed off", "status": "met", "assessedBy": "/definition-of-ready", "assessedAt": "<ISO 8601 time of write>" },
  { "id": "NFR-audit-append-only", "category": "nfr", "label": "Audit log is append-only", "status": "not-met", "assessedBy": "/definition-of-ready", "assessedAt": "<ISO 8601 time of write>" }
]
```

**Timing record:** not appended to `.github/pipeline-timings.jsonl`, as I had no clock reading for `startedAt`.

**For `workspace/capture-log.md` (source: agent-auto):** the four observations above, plus the `timestamp` and missing-field assumptions in the contract.