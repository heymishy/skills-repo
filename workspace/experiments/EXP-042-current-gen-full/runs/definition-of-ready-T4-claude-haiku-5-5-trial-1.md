# Definition of Ready: ham.11, Payment status change audit trail

**Result: BLOCKED.** One hard block failed (H8-ext). Coding agent instructions are withheld until it passes.

**Environment note:** This run has no file read or write access. The DoR artefact, the contract file, the pipeline-state update, and the capture-log entry below are written out in full so they can be saved. Nothing has been written to disk.

**Entry conditions:** The story, review (PASS, no HIGH findings), and test plan were provided. The verification script was not included. Per the operator instruction, I assume it exists and passed. W4 below covers its expert review.

---

## Contract Proposal (draft for story author confirmation)

**What will be built:**
- `src/payments/audit-trail.js`, exporting `appendAuditRecord(event)` and `_getLogPath()` (test helper only).
- `appendAuditRecord` builds a record `{ timestamp, paymentRef, fromStatus, toStatus, operator, correlationId }` and appends it as one JSON line to `logs/payment-audit.jsonl` with `fs.appendFileSync`.
- Subscription to the payment status change event emitted by the ham.7 state machine (the same event ham.9 subscribes to).

**What will NOT be built:**
- Any truncate, overwrite, or delete function. AC3 forbids these.
- Error swallowing or retry logic. AC4 requires errors to propagate unchanged.
- Log rotation, archival, application-layer encryption, query UI, or per-record tamper hashing. All are out of scope.
- Any change to the ham.9 webhook dispatcher.

**How each AC will be verified:**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: transition appends a record within 1s with all fields correct | T1: emit a `pending`→`processing` event, read the file, assert field values and timing | integration |
| AC2: record parses and matches the schema | T2: parse the written line, validate against the six-field schema | unit |
| AC3: no truncate or overwrite export | T4: inspect the module's exported keys, assert only `appendAuditRecord` and `_getLogPath` exist | unit |
| AC4: write failure propagates | T5: mock `fs.appendFileSync` to throw, assert the same error reaches the caller | unit |
| Extraneous fields absent (supports AC2) | T3: assert no top-level keys beyond the six | unit |

**Assumptions:**
- The ham.7 event carries `paymentRef`, `fromStatus`, `toStatus`, `operator`, and `correlationId`.
- `timestamp` is generated at append time.
- `operator` comes from the session user context.
- No AC explicitly covers registering the subscriber to the ham.7 event. AC1 covers receiving the event, so the registration is assumed to be in scope. The author should confirm this or add an AC.

**Estimated touch points:**
- Files: `src/payments/audit-trail.js`, its test file, and the runtime artefact `logs/payment-audit.jsonl`
- Services: ham.7 state machine event emitter (read-only dependency)
- APIs: none

---

## Contract Review

No mismatches between the proposed approach and the ACs. Each AC has a matching test approach.

✅ **Contract review passed.** The subscriber-registration assumption above is flagged for the author but is not a mismatch.

---

## Checklist

### Hard blocks

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| H1 | As / Want / So with named persona | PASS | "Hamilton compliance officer" is a role persona. |
| H2 | ≥3 ACs in Given / When / Then | PASS | Four ACs, all in GWT form. |
| H3 | Every AC has a test | PASS | AC1 to AC4 map to T1, T2/T3, T4, T5. |
| H4 | Out-of-scope populated | PASS | Four explicit items. |
| H5 | Benefit linkage names a metric | PASS | M2. |
| H6 | Complexity rated | PASS | 1. |
| H7 | No unresolved HIGH review findings | PASS | Only R1 (MEDIUM). |
| H8 | No uncovered ACs | PASS | Gap table empty. |
| **H8-ext** | **schemaDepends declaration for upstream dependencies** | **FAIL** | The story lists ham.7 as an upstream dependency, but the DoR contract has no `schemaDepends` declaration. I cannot check declared fields against `pipeline-state.schema.json` in this run, so no field-level result is given. |
| H9 | Architecture Constraints populated; no Category E HIGH | PASS | Populated. Review has no Category E findings. |
| H-E2E | CSS-layout-dependent ACs need E2E tooling or RISK-ACCEPT | PASS | No CSS-layout-dependent ACs. |
| H-NFR | NFR profile exists or NFRs declared None | PASS | Profile at `artefacts/2026-04-15-hamilton-dr-failover/nfr-profile.md`, per operator. |
| H-NFR-profile | Profile exists when story declares NFRs | PASS | Same profile. |
| H-NFR2 | Compliance NFR with clause has human sign-off | PASS | AML/CFT Act 2009 Sch. 2 s4(b). Sign-off by Priya Sharma, 2026-04-20, cited in the profile as DEC-2026-04-20-amlcft-scope. I have not read the /decisions entry itself. |
| H-NFR3 | Data classification not blank | PASS | RESTRICTED. |
| H-GOV | Approved By has a named non-engineering entry | PASS | "Priya Sharma — Head of Platform Partnerships — 2026-04-15", read from the discovery artefact. |
| H-ADAPTER | Injectable adapter wiring | N/A | No `setX()` adapters introduced. |
| H-INF | Infra-plan gate | N/A | `hasInfraTrack` not set. |
| H-MIG | Migration-review gate | N/A | `hasMigrationTrack` not set. |
| H-DESIGN | Design-token gate | N/A | `hasDesignSystemTrack` not set. |

**Hard blocks: 14 of 15 applicable passed. 1 failed (H8-ext).**

### Warnings

| # | Check | Result | Action |
|---|-------|--------|--------|
| W1 | NFRs populated | ✅ | Profile referenced. |
| W2 | Scope stability declared | ✅ | "Stable." |
| W3 | MEDIUM findings acknowledged in /decisions | ✅ | R1 acknowledged in DEC-2026-05-14-audit-error-handling. |
| W4 | Verification script reviewed by domain expert | ⚠️ | No evidence of review. **Chosen: option 2, acknowledge risk.** Risk: AC verification may miss compliance-relevant gaps. RISK-ACCEPT text is below. |
| W5 | No unaddressed UNCERTAIN items | ✅ | Gap table empty. |

**RISK-ACCEPT entry for /decisions (not yet logged):**
> RISK-ACCEPT — ham.11 — W4: verification script has no recorded domain-expert review at DoR. Accepted for the DoR run of 2026-12-30. Owner to confirm before the coding agent begins. Logged by: [owner name].

### Oversight level

Not determined. The parent epic's oversight level was not supplied. The story involves RESTRICTED data and a compliance obligation, so High oversight is likely. Confirm when the story is resubmitted.

### Standards injection

Skipped. The story has no `domain` field.

---

## READY / BLOCKED

### ❌ BLOCKED: 1 hard block failed

**H8-ext FAIL:** The story depends on ham.7, but the DoR contract has no `schemaDepends` declaration.

**Fix (author action required):**
1. Add this to the DoR contract, listing the `pipeline-state.schema.json` fields the audit writer reads:
   ```
   schemaDepends: [<field1>, <field2>]
   ```
   I cannot name these fields reliably without reading the schema. The author should identify them.
2. Check each declared field against `pipeline-state.schema.json`. If any field is missing, add it to the schema or correct the declaration.
3. Re-run `/definition-of-ready`.

**Coding agent instructions: withheld.** They are produced only when all hard blocks pass.

---

## State update (not applied in this run)

The following update to `.github/pipeline-state.json` needs to be applied:

```json
{
  "storyId": "ham.11",
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H8-ext FAIL: upstream dependency ham.7 declared but no schemaDepends declaration in DoR contract",
  "updatedAt": "2026-12-30"
}
```

Guardrail entries for H9 and the NFR items, to merge by `id`:
- H9: `assessedBy: "/definition-of-ready"`, status `not-met`, pending the schemaDepends fix. If H9 itself passed, use `met`.
- NFR items (`NFR-…`): category `nfr`, status `met` (H-NFR and H-NFR2 passed) with `assessedBy: "/definition-of-ready"`.

**Pipeline state updated ✅: NOT confirmed.** No write access in this run.

**Timing record:** `appendTimingRecord` was not called, so the `startedAt` timestamp is not recorded.

**Capture log entry** (for `workspace/capture-log.md`, source: agent-auto):
> ham.11 DoR blocked on H8-ext: schemaDepends not declared for upstream ham.7. Ambiguity: the story does not state whether the subscriber registration to the ham.7 event is in scope. Scope decision needed from author. W4 risk accepted pending domain-expert review of the verification script.