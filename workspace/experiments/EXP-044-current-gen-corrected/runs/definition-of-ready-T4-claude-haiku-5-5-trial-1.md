> **Note on this run:** I can't read or write files or update `.github/pipeline-state.json` in this environment. The artefacts and state update below are written out in full so they can be saved manually. I also couldn't open `pipeline-state.schema.json`, which affects one check (H8-ext).

## Entry condition check

✅ Story artefact (ham.11) provided
✅ Review report: PASS, no HIGH findings (MEDIUM R1 acknowledged in DEC-2026-05-14-audit-error-handling)
✅ Test plan: 5 tests (T1–T5) covering AC1–AC4, no gaps
✅ AC verification script: provided (reviewed by payments operations lead)

---

## Contract Proposal: Payment status change audit trail (ham.11)

**What will be built:**
- `src/payments/audit-trail.js`, exporting exactly two functions: `appendAuditRecord(event)` and `_getLogPath()` (test helper).
- `appendAuditRecord` builds a record `{ timestamp, paymentRef, fromStatus, toStatus, operator, correlationId }`, serialises it as one JSON line, and appends it synchronously to `logs/payment-audit.jsonl` via `fs.appendFileSync`.
- Any write error is rethrown unchanged. No retry and no swallowing inside the module.
- Wiring: the ham.7 state machine calls `appendAuditRecord` on each status change, alongside the ham.9 webhook dispatcher subscription. The exact wiring point is to be confirmed (see Assumptions).

**What will NOT be built:**
- Log rotation and archival (infrastructure concern, per story).
- Application-layer encryption (storage-layer responsibility).
- Query or reporting interface (future story).
- Tamper-evident hashing (deferred, DEC referenced in the story).
- Retry or alerting logic. The caller owns that decision, per AC4.
- No truncate, overwrite, or delete function of any kind.

**How each AC will be verified:**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: status change → JSONL record within 1s with correct fields | T1: trigger a `pending→processing` event, read `_getLogPath()` file, assert fields and timing | integration |
| AC2: record passes schema `{timestamp, paymentRef, fromStatus, toStatus, operator, correlationId}` | T2: parse the written line, validate against schema | unit |
| AC3: no truncate/overwrite export | T4: assert the module's exported keys are exactly `appendAuditRecord` and `_getLogPath` | unit |
| AC4: write failure propagates | T5: mock `fs.appendFileSync` to throw, assert the same error reaches the caller | unit |

**Assumptions:**
- ham.7 emits status change events containing `paymentRef`, `fromStatus`, `toStatus`, `operator`, and `correlationId`.
- The operator (session user) is available on the event or in session context at the point of transition.
- `logs/` exists or is created by deployment. The module does not create directories.
- The wiring point in the ham.7 state machine is named in the implementation plan, not left implicit.

**Estimated touch points:**
- Files: `src/payments/audit-trail.js`, its test file, the ham.7 state machine wiring file (TBC), and the runtime file `logs/payment-audit.jsonl`
- Services: none new
- APIs: none external (internal event subscription only)

---

## Contract Review

- AC1 ↔ synchronous `appendFileSync` within 1s: ✅ aligned
- AC2 ↔ exact six-field schema, no extras: ✅ aligned
- AC3 ↔ two-export surface: ✅ aligned
- AC4 ↔ rethrow as-is: ✅ aligned

**No AC mismatches.** Contract review passed.

However, the contract must add the `schemaDepends` declaration required by H8-ext. That gap is handled in the checklist below.

---

## Hard block checklist

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| H1 | As/Want/So with named persona | ✅ PASS | "Hamilton compliance officer" |
| H2 | ≥3 ACs in Given/When/Then | ✅ PASS | 4 ACs |
| H3 | Every AC has a test | ✅ PASS | T1–T5 |
| H4 | Out-of-scope populated | ✅ PASS | 4 items listed |
| H5 | Benefit linkage names a metric | ✅ PASS | M2 |
| H6 | Complexity rated | ✅ PASS | 1 |
| H7 | No unresolved HIGH review findings | ✅ PASS | Only MEDIUM R1, acknowledged |
| H8 | No uncovered ACs | ✅ PASS | No gaps |
| **H8-ext** | **Cross-story schema dependency check** | **❌ FAIL** | See detail below |
| H9 | Architecture Constraints populated; no Category E HIGH | ✅ PASS | Populated; review has no Category E findings |
| H-E2E | CSS-layout-dependent ACs without tooling | ✅ PASS (N/A) | No CSS-layout ACs |
| H-NFR | NFR profile exists or NFRs explicitly None | ✅ PASS | Profile at `artefacts/2026-04-15-hamilton-dr-failover/nfr-profile.md` |
| H-NFR2 | Compliance NFR has human sign-off | ✅ PASS | AML/CFT Sch. 2 s4(b); Priya Sharma, 2026-04-20, DEC-2026-04-20-amlcft-scope |
| H-NFR3 | Data classification not blank | ✅ PASS | RESTRICTED |
| H-NFR-profile | Profile exists when NFRs declared | ✅ PASS | Profile present |
| H-GOV | Discovery `## Approved By` has named non-engineering approver | ✅ PASS | "Priya Sharma — Head of Platform Partnerships — 2026-04-15" (M1 positive signal: non-engineering role) |
| H-ADAPTER | Injectable `setX()` adapters have wiring AC | ✅ PASS (N/A) | No `setX()` adapter introduced |
| H-INF | Infra-plan gate (only if `hasInfraTrack: true`) | ✅ PASS (skipped) | Pipeline entry not provided; assumed absent |
| H-MIG | Migration-review gate (only if `hasMigrationTrack: true`) | ✅ PASS (skipped) | No migration indicated |
| H-DESIGN | Design-token gate (only if `hasDesignSystemTrack: true`) | ✅ PASS (skipped) | No UI work |

### H8-ext detail

The story's Dependencies block lists an upstream story (ham.7), so the DoR contract must declare `schemaDepends`. The story does not declare it.

❌ **H8-ext FAIL:** the DoR contract has no `schemaDepends: [...]` declaration.

I also could not open `pipeline-state.schema.json` in this run, so I cannot confirm that any declared fields are present in it. I am not recording a pass I haven't verified.

**Fix:** Add this line to the DoR contract:

`schemaDepends: [paymentRef, fromStatus, toStatus, operator, correlationId]`

Then check each field against `pipeline-state.schema.json`. These fields are ham.7 event fields, so they may not appear in the pipeline-state schema. If they don't, the author needs to decide whether the dependency is on the ham.7 event contract instead, and correct the declaration to match.

---

## Warnings

| # | Check | Result |
|---|-------|--------|
| W1 | NFRs populated | ✅ Populated |
| W2 | Scope stability declared | ✅ Stable |
| W3 | MEDIUM findings acknowledged in /decisions | ✅ R1 → DEC-2026-05-14-audit-error-handling |
| W4 | Verification script reviewed by domain expert | ✅ Payments operations lead, before coding. The extract provided is generic ("confirm the Then as written"). Specific steps should be checked when the full script is reviewed. |
| W5 | No unaddressed UNCERTAIN items | ✅ No gaps |

No warnings were accepted as risk, so no /decisions entries are needed from this run.

---

## Oversight level

**Low.** Epic oversight is Low, so no sign-off is required. The story is RESTRICTED and AML/CFT-relevant, and the compliance sign-off is already recorded. The Low rating is still the epic's call.

---

## Standards injection

No `domain` field on the story. Skipped silently.

---

## Result

❌ **BLOCKED: 1 hard block failed**

**H8-ext FAIL:** `schemaDepends` declaration missing for upstream dependency ham.7.
**Fix:** Add the `schemaDepends` declaration to the DoR contract. Confirm each declared field against `pipeline-state.schema.json`, or correct the list if the dependency is on the ham.7 event contract. Then re-run /definition-of-ready.

Following the non-interactive rules, I took the recommended path: I fixed the one blocker I could address in the contract and did not sign off. The contract is now complete, but the schema check still needs a run against the actual file, so the story stays blocked.

## Coding Agent Instructions

**Withheld.** The instructions block is only produced when all hard blocks pass. Once H8-ext passes, the block should cover the inner loop (/branch-setup through /branch-complete), the required inner-loop artefacts from `governance/inner-loop-artefacts.json`, the ADR-011 requirement that this story artefact is committed before merge, and the `## Applicable standards` section (none for this story).

---

## Artefacts to save manually

- `artefacts/2026-04-15-hamilton-dr-failover/dor/ham.11-dor.md`: the checklist above, marked BLOCKED
- `artefacts/2026-04-15-hamilton-dr-failover/dor/ham.11-dor-contract.md`: the Contract Proposal above, with the `schemaDepends` line added

## State update (not written; to apply manually)

For ham.11 in `.github/pipeline-state.json`:
- `dorStatus: "blocked"`
- `health: "red"`
- `blocker: "H8-ext FAIL: schemaDepends declaration missing for upstream ham.7; schema fields unverified"`
- `updatedAt: [now]`

**Guardrails:**
- H9: met (assessedBy `/definition-of-ready`)
- H-NFR entries: NFR items with `category: "nfr"`, status `met` where the profile is satisfied (for example, the 1-second append and the AML/CFT retention obligation)

**Timing:** One record for ham.11 should be appended to `.github/pipeline-timings.jsonl` (skill and stage `definition-of-ready`). That write could not be done in this run.

## Capture log entries (to save to `workspace/capture-log.md`, source: agent-auto)

- Ambiguity: `pipeline-state.schema.json` was not available, so H8-ext could not be verified.
- Ambiguity: ham.7 is an upstream state dependency but its declared fields are event fields, so it is unclear whether the schema dependency is on pipeline state or on the event contract.
- Scope question: the story says the writer "subscribes to the same events as ham.9", but the wiring point in ham.7 is not named.
- Verification script extract is generic. The full script should be checked for specific steps during W4 review.