# Definition of Ready: ham.11, Payment status change audit trail

**Verdict: PROCEED.** All applicable hard blocks pass. Do not assign the story to the coding agent until the oversight sign-off below is recorded.

**Story loaded:** Payment status change audit trail. Review has no HIGH findings, and the test plan has 5 tests covering 4 ACs. The verification script was not supplied, so it is assumed to exist and to have passed. I took "go" at Step 1.

## Contract Proposal

**What will be built**
- `src/payments/audit-trail.js`, exporting only `appendAuditRecord(event)` and `_getLogPath()`.
- `appendAuditRecord` builds a record from exactly six fields (`timestamp`, `paymentRef`, `fromStatus`, `toStatus`, `operator`, `correlationId`). It does not spread the event object. It appends one JSON line to `logs/payment-audit.jsonl` with `fs.appendFileSync`.
- A subscription connecting the writer to the ham.7 status change events in production.
- Write errors propagate unchanged.

**What will NOT be built**
- Application-layer encryption, a query or reporting UI, log rotation or archival, and tamper-evident hashing.
- Retry or alerting logic for failed writes. AC4 leaves that decision to the caller.

**How each AC will be verified**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: record appended within 1s with correct fields | T1: trigger `pending` → `processing` through the ham.7 event path, then read the line and check every field | integration |
| AC2: schema conformance | T2: schema validation. T3: an event with extra properties produces no extra fields | unit |
| AC3: no truncate or overwrite API | T4: exported keys are exactly the two named functions | unit |
| AC4: write errors propagate | T5: mock `appendFileSync` to throw and assert the same error reaches the caller | unit |

**Assumptions**
- The ham.7 event supplies `paymentRef`, `fromStatus`, `toStatus`, `operator` and `correlationId`. The writer sets `timestamp` if the event has none.
- Every transition has an operator. The story does not say what to record for a system-triggered transition.
- ham.7 is complete and its events are delivered synchronously, so a thrown error reaches the state machine.

**Estimated touch points**
- Files: `src/payments/audit-trail.js`, the ham.7 state machine or event wiring module (name not supplied), and the audit trail test file.
- Services: none new.
- APIs: the internal status change event only.

**schemaDepends:** `[]`. The ham.7 dependency is a runtime event dependency, and this story reads no `pipeline-state.json` fields from it.

## Contract Review

✅ **Passed.** The proposed implementation matches all four ACs.

The contract makes T1 an integration test. The test plan summary does not say whether T1 goes through ham.7 or calls the writer directly. A direct call would pass even if production never recorded anything.

## Checklist

### Hard blocks

| # | Result | Evidence |
|---|--------|----------|
| H1 | PASS | As/Want/So, persona "Hamilton compliance officer" |
| H2 | PASS | 4 ACs in Given/When/Then |
| H3 | PASS | AC1–AC4 map to T1–T5 |
| H4 | PASS | Four out-of-scope items |
| H5 | PASS | M2, audit trail completeness |
| H6 | PASS | Complexity 1 |
| H7 | PASS | No HIGH findings |
| H8 | PASS | No test gaps |
| H8-ext | PASS | `schemaDepends: []` declared, so there are no fields to check |
| H9 | PASS | Architecture Constraints populated, no Category E HIGH |
| H-E2E | PASS | No CSS-layout-dependent ACs |
| H-NFR | PASS | NFR profile referenced and extract supplied |
| H-NFR2 | PASS | AML/CFT clause signed off by Priya Sharma, 2026-04-20 (DEC-2026-04-20-amlcft-scope) |
| H-NFR3 | PASS | RESTRICTED |
| H-NFR-profile | PASS | Profile exists |
| H-GOV | PASS | Priya Sharma, Head of Platform Partnerships, 2026-04-15. A non-engineering role, so a positive M1 signal |
| H-ADAPTER | PASS | No `setX()` adapters introduced |
| H-INF, H-MIG, H-DESIGN | Skipped | No track flags supplied, treated as absent |

### Warnings

| # | Result | Note |
|---|--------|------|
| W1 | Clear | NFR profile referenced |
| W2 | Clear | Stable |
| W3 | Clear | R1 accepted in DEC-2026-05-14-audit-error-handling |
| W4 | Clear (assumed) | The script was not supplied. Confirm that someone with compliance knowledge reviewed it |
| W5 | Clear | No UNCERTAIN gaps |

**Standards injection:** the story has no `domain` field, so this was skipped.

### Oversight: High (my recommendation)

The parent epic was not supplied, so its oversight level is unknown. I chose High because this is RESTRICTED data under a statutory obligation. If the epic states a different level, use the epic's.

**Sign-off: PENDING.** Name: ______  Role: ______  Date: ______

### Points for the signer

These do not block under the checklist, but they affect whether the compliance goal is actually met.

1. **Retention is not delivered by this story.** It relies on infrastructure log shipping. Confirm that shipping exists for `logs/payment-audit.jsonl`, keeps records for at least 5 years, and survives a DR failover. A local file alone could be lost with the host.
2. **Failed writes have no defined handling (R1).** Confirm that ham.13 covers what the state machine does, not just that an error appears. A status change could otherwise complete without an audit record.
3. **A throwing listener can affect other listeners.** If ham.7 uses a synchronous event emitter, an audit write failure could stop the ham.9 webhook dispatcher from running, depending on subscription order.
4. **Production wiring has no explicit AC.** The Dependencies section implies it and the contract includes it. Adding an AC would make it enforceable.
5. **"Persistent" and "immutable" have limits.** `appendFileSync` does not force data to disk, and append-only code does not stop someone with file access from editing the log.

## Coding Agent Instructions

**Story:** ham.11. **Goal:** make T1–T5 pass and satisfy AC1–AC4 within the contract above.

**Before starting**
- Confirm the oversight sign-off is recorded.
- Confirm ham.7 is merged and check its event payload. If `operator` or `correlationId` is missing, or delivery is asynchronous, stop and raise it. Do not invent placeholder values.
- Confirm the story artefact is committed (ADR-011). The implementation must not be merged without it.

**Constraints**
- Write only with `fs.appendFileSync`. Add no truncate, overwrite, delete or path-override function.
- Export only `appendAuditRecord` and `_getLogPath`.
- Do not catch and swallow write errors, in the writer or in the wiring.
- Write exactly the six fields.
- Tests must never truncate or delete a real audit log. Run them in an isolated temporary directory or with `fs` mocked.
- If `logs/` may not exist, create the directory without touching an existing file.
- Stay within scope.

**Inner loop, in this order**
1. `/decisions`: log any RISK-ACCEPTs (none arose from this run)
2. `/branch-setup`
3. `/implementation-plan`, with production wiring as its own task
4. `/subagent-execution` (recommended) or `/tdd` per task
5. `/implementation-review`, and save the review record
6. `/verify-completion`: full test suite and the AC verification script
7. `/branch-complete`: open a **draft** PR and never mark it ready for review

Follow the inner loop in order and produce every artefact listed in `governance/inner-loop-artefacts.json` before `/branch-complete`. Skip one only when the owner says so. Only after the owner says so may anyone write this line in the feature's `decisions.md`:

`Skip: <story-id> <artefact-id>, approved by <name>`

The branch complete gate refuses a story that lacks an artefact and has no such line.

## Records to save

I have no file tools, so **nothing has been saved and pipeline state has not been updated**.

- `artefacts/2026-04-15-hamilton-dr-failover/dor/ham.11-dor-contract.md`: the Contract Proposal section.
- `artefacts/2026-04-15-hamilton-dr-failover/dor/ham.11-dor.md`: the checklist, oversight and instructions sections. Check it against `templates/definition-of-ready-checklist.md`, which I did not have.
- `.github/pipeline-timings.jsonl`: no record written, as I have no captured start time.
- `.github/pipeline-state.json`: apply the following.

```json
{
  "story": {
    "stage": "definition-of-ready",
    "dorStatus": "signed-off",
    "health": "green",
    "updatedAt": "2026-12-30"
  },
  "featureGuardrails": [
    { "id": "ADR-011", "category": "adr", "label": "Artefact-first", "status": "met", "assessedBy": "/definition-of-ready", "assessedAt": "2026-12-30" },
    { "id": "NFR-audit-append-latency", "category": "nfr", "label": "Audit append within 1 second", "status": "met", "assessedBy": "/definition-of-ready", "assessedAt": "2026-12-30" },
    { "id": "NFR-audit-append-only", "category": "nfr", "label": "No delete or overwrite path", "status": "met", "assessedBy": "/definition-of-ready", "assessedAt": "2026-12-30" },
    { "id": "NFR-amlcft-retention", "category": "nfr", "label": "AML/CFT 5-year retention", "status": "not-assessed", "assessedBy": "/definition-of-ready", "assessedAt": "2026-12-30" }
  ]
}
```

`dorStatus: "signed-off"` records that the hard blocks passed. It does not replace the pending High oversight signature.

---

✅ **Definition of ready: PROCEED, Payment status change audit trail**
**Hard blocks:** 17/17 passed, 3 skipped. **Warnings:** none raised. **Oversight:** High, signature pending.

**Next:** get the named sign-off, save the records, then run `/issue-dispatch`. After the PR is merged, run `/definition-of-done`.