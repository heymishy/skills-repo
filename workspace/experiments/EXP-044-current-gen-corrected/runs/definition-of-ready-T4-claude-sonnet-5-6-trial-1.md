# Definition of Ready: ham.11, Payment status change audit trail

**Result: ✅ PROCEED.** All applicable hard blocks pass and there are no warnings. Read the [risks outside the gate](#risks-the-gate-does-not-catch) before assigning, especially the first.

> **Story loaded:** Payment status change audit trail
> **Review:** PASS, no HIGH findings (R1 MEDIUM, acknowledged)
> **Test plan:** 5 tests covering 4 ACs
> **Verification script:** 4 scenarios

I proceeded as if you had replied "go". I couldn't read or write repository files in this run, so nothing has been saved.

---

## Contract Proposal

**What will be built**
- `src/payments/audit-trail.js`, exporting only `appendAuditRecord(event)` and `_getLogPath()`.
- `appendAuditRecord` builds a new object from exactly six fields (`timestamp`, `paymentRef`, `fromStatus`, `toStatus`, `operator`, `correlationId`). It does not spread the incoming event.
- It writes one JSON line to `logs/payment-audit.jsonl` with `fs.appendFileSync`. Write errors propagate unchanged.
- The ham.7 state machine calls `appendAuditRecord` on every status transition.

**What will NOT be built**
- Query or reporting UI (a separate future story).
- Log rotation, archival and encryption at rest (infrastructure).
- Tamper-evident hashing (deferred, /decisions 2026-05-10).
- New retry or alerting logic for failed writes (R1, deferred to ham.13).

**How each AC will be verified**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: record appended within 1s | T1: send a `pending` → `processing` event, check all field values and elapsed time | integration |
| AC2: exact schema | T2 schema validation; T3 extra event fields are not written | unit |
| AC3: no overwrite or truncate path | T4: exported keys are exactly the two named functions | unit |
| AC4: errors propagate | T5: mock `appendFileSync` to throw, check the same error reaches the caller | unit |

**Assumptions**
- The status change event carries `operator` and `correlationId`, or the state machine can supply them.
- System-triggered transitions have a defined `operator` value. The story only describes a session user.
- The `logs/` directory exists, or deployment creates it.

**Estimated touch points**
- **Files:** `src/payments/audit-trail.js`, its test file, and the ham.7 state machine module (path to be confirmed)
- **Services:** payment status state machine
- **APIs:** none external

**Schema dependencies:** `schemaDepends: []`. The ham.7 dependency is on runtime events, not on any `pipeline-state.json` field.

## Contract Review

✅ **Contract review passed.** The proposed implementation matches all four ACs.

## Checklist

### Hard blocks

| Check | Result | Evidence |
|---|---|---|
| H1 User story format | PASS | Hamilton compliance officer |
| H2 At least 3 Given/When/Then ACs | PASS | 4 ACs |
| H3 Every AC tested | PASS | T1–T5 |
| H4 Out of scope populated | PASS | 4 items |
| H5 Named metric | PASS | M2 |
| H6 Complexity rated | PASS | 1 |
| H7 No unresolved HIGH findings | PASS | None raised |
| H8 No uncovered ACs | PASS | No gaps |
| H8-ext Schema dependencies | PASS | `schemaDepends: []` declared, so there are no fields to check |
| H9 Architecture constraints | PASS | Populated, no Category E HIGH |
| H-E2E | PASS | No CSS-layout-dependent ACs |
| H-NFR NFR profile exists | PASS | Feature profile |
| H-NFR2 Compliance sign-off | PASS | Priya Sharma, 2026-04-20 (see risk 3) |
| H-NFR3 Data classification | PASS | RESTRICTED |
| H-NFR-profile | PASS | Story references an existing profile |
| H-GOV Governance approval | PASS | Priya Sharma, Head of Platform Partnerships, 2026-04-15. Non-engineering approver, so a positive M1 signal. Judged from the supplied extract. |
| H-ADAPTER | PASS | No `setX()` adapters introduced |
| H-INF, H-MIG, H-DESIGN | SKIPPED | I assumed `hasInfraTrack`, `hasMigrationTrack` and `hasDesignSystemTrack` are absent or false, as pipeline state wasn't supplied |

### Warnings

| Check | Result |
|---|---|
| W1 NFRs populated | Clear |
| W2 Scope stability | Clear (Stable) |
| W3 MEDIUM findings acknowledged | Clear (DEC-2026-05-14-audit-error-handling) |
| W4 Domain expert reviewed verification script | Clear (payments operations lead) |
| W5 No unaddressed UNCERTAIN gaps | Clear |

**Oversight:** Low (from the epic). No sign-off is required.
**Standards injection:** the story has no `domain` field, so it was skipped.

## Risks the gate does not catch

1. **No AC or test proves the state machine calls the writer.** All five tests could pass while production records nothing, which would fail M2. I put the wiring in the contract and agent instructions. I recommend adding an AC such as: *"Given a payment transitions through the state machine, when the transition completes, then one matching audit record exists."*
2. **A failed write could lose a record.** If the state machine commits the transition before appending, AC4's thrown error leaves a status change with no audit entry. R1's risk was accepted and deferred to ham.13, so confirm ham.13 covers this case.
3. **Check the legal citation.** The profile cites "Schedule 2, section 4(b)" of the AML/CFT Act 2009. From memory, record keeping is in sections 49–51, so have the compliance owner verify it against the legislation. The gate passes because a named sign-off exists.
4. **This story alone does not deliver 5-year retention.** Retention depends on log shipping and archival, which are out of scope. Confirm that infrastructure work has an owner.

---

## Coding Agent Instructions

**Story:** ham.11, Payment status change audit trail
**Feature:** `2026-04-15-hamilton-dr-failover`
**Oversight:** Low

**Goal:** make AC1–AC4 pass, with an append-only audit record for every payment status transition.

**Build**
- Create `src/payments/audit-trail.js`, exporting only `appendAuditRecord(event)` and `_getLogPath()`.
- Append to `logs/payment-audit.jsonl` with `fs.appendFileSync`, one JSON object per line.
- Write exactly: `timestamp` (ISO8601), `paymentRef`, `fromStatus`, `toStatus`, `operator`, `correlationId` (non-empty).
- Call it from the ham.7 state machine on every transition. Add an integration test proving a real transition produces a record.

**Constraints**
- Do not add any function that truncates, overwrites or deletes the log, including for test cleanup.
- Do not catch and swallow write errors, either in the module or at the new call site.
- The data is RESTRICTED. Do not add fields or copy record contents to other logs.
- ADR-011: the story artefact must be committed before the implementation is merged.
- Stay within the story's out-of-scope list.
- If ham.7 is incomplete, or `operator` or `correlationId` is unavailable, stop and raise it. Do not invent values.

**Inner loop, in this order**
1. `/branch-setup`: isolated worktree, clean baseline
2. `/implementation-plan`: bite-sized tasks, with the wiring as its own task
3. `/subagent-execution` (recommended) or `/tdd` per task
4. `/implementation-review`: review and save the review record
5. `/verify-completion`: full test suite and all 4 verification scenarios
6. `/branch-complete`: open a **draft** PR, never mark it ready for review

Produce every inner loop artefact listed in `governance/inner-loop-artefacts.json`, and save them all before `/branch-complete`. Skip one only when the owner says so. Get the owner's say-so before anyone writes this line in the feature's `decisions.md`:

`Skip: <story-id> <artefact-id>, approved by <name>`

The branch complete gate refuses a story that lacks an artefact and has no such line.

---

## Saving and state

**Files to save**
- `artefacts/2026-04-15-hamilton-dr-failover/dor/ham.11-dor.md`: this output. Check it against `templates/definition-of-ready-checklist.md`, which I couldn't read.
- `artefacts/2026-04-15-hamilton-dr-failover/dor/ham.11-dor-contract.md`: the Contract Proposal section.

**Pipeline state: not updated.** Apply these to `.github/pipeline-state.json`, on the ham.11 story:

```json
{
  "stage": "definition-of-ready",
  "dorStatus": "signed-off",
  "health": "green",
  "updatedAt": "<time of write>"
}
```

Merge these by `id` into the feature-level `guardrails[]`:

```json
[
  { "id": "ADR-011", "category": "adr", "label": "Artefact-first", "status": "met", "assessedBy": "/definition-of-ready", "assessedAt": "<time of write>" },
  { "id": "NFR-audit-append-latency", "category": "nfr", "label": "Audit append within 1 second", "status": "met", "assessedBy": "/definition-of-ready", "assessedAt": "<time of write>" },
  { "id": "NFR-audit-append-only", "category": "nfr", "label": "No delete or overwrite path", "status": "met", "assessedBy": "/definition-of-ready", "assessedAt": "<time of write>" },
  { "id": "NFR-aml-5-year-retention", "category": "nfr", "label": "5-year record retention", "status": "not-assessed", "assessedBy": "/definition-of-ready", "assessedAt": "<time of write>" }
]
```

"Met" here means the design satisfies the item; nothing has been tested yet. No timing record was appended to `.github/pipeline-timings.jsonl`.

**Capture note** for `workspace/capture-log.md` (source: agent-auto): "ham.11 passed DoR; no AC covers state machine wiring, and the AML/CFT clause citation needs checking."

**Next step:** assign the story using the instructions above, or run `/issue-dispatch` to create the GitHub issue. After the PR is merged, run `/definition-of-done`.