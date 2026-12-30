## Definition of Ready: ham.12, DR failover activation sequence and CDE scope gate

**Result: BLOCKED.** Three hard blocks fail. No Coding Agent Instructions block is produced.

I have no file tools in this run, so I could not read the artefacts from disk. I worked from the content in your message and assumed the earlier artefacts (test plan, verification script) exist and passed. The Contract Proposal below is my draft from the story text, not an author-approved contract.

---

### Step 2: Contract Proposal (drafted)

**What will be built**
- `scripts/activate-dr-failover.sh`: reads `replication_lag_seconds` from the ham.8 monitor and aborts with exit 1 if lag exceeds 30s. Runs the ham.10 pre-failover suite, renders the activation plan with per-step durations and cumulative RTO, asks for interactive confirmation, sets the payment service to `mode: active`, appends the activation event to `logs/dr-activation.jsonl`, and prompts for the QSA acceptance reference, rejecting blank or whitespace-only input.
- `docs/dr-activation-runbook.md`: the operator runbook for the same sequence.

**What will NOT be built**
- Automated QSA verification or notification. The AC4 gate is a manual reference entry only.
- Failback (Hamilton → Auckland), which is epic 4.
- Load balancer reconfiguration, which belongs to the infrastructure team.
- A configurable lag threshold (R2). The 30s value stays hardcoded until ham.14.

**How each AC will be verified**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: lag > 30s aborts, exit 1, logs message, no mode change | Run script with stubbed lag of 31s; assert exit code, log line, service mode unchanged | Integration |
| AC2: lag ≤ 30s and ham.10 green → structured plan printed | Run with stubbed lag and green ham.10; assert plan lists each step with duration and cumulative RTO | Integration |
| AC3: confirmed plan → mode `active` and JSONL event written | Run with confirmation input; assert service mode and a timestamped event in `logs/dr-activation.jsonl` | Integration |
| AC4: blank QSA reference rejected; non-blank proceeds | Run with empty/whitespace input (assert error text and no mode change), then non-blank input (assert progression) | Integration |

**Assumptions**
- The ham.8 lag metric and the ham.10 green/red status are reachable or stubbable in test.
- `logs/` is writable at activation time.
- Per-step durations come from a configured estimate table.

**Estimated touch points**
- Files: `scripts/activate-dr-failover.sh`, `docs/dr-activation-runbook.md`, `logs/dr-activation.jsonl`
- Services: replication monitor (ham.8), pre-failover health suite (ham.10), Hamilton payment service (mode setting)
- APIs: `replication_lag_seconds` metric endpoint, payment service mode API

---

### Contract review

I found no mismatch between the proposed approach and the four ACs. ✅ **Contract review passed** (on the draft above).

---

### Checklist

| # | Check | Result | Notes |
|---|-------|--------|-------|
| H1 | As / Want / So with named persona | PASS | Persona is a team ("Hamilton platform operations team"), not an individual. Accepted, but consider naming a role. |
| H2 | ≥3 ACs in Given / When / Then | PASS | 4 ACs, all GWT |
| H3 | Every AC has a test | PASS | T1–T5 cover AC1–AC4 |
| H4 | Out of scope populated | PASS | Three items listed |
| H5 | Benefit linkage names a metric | PASS | M1, RTO ≤ 4h |
| H6 | Complexity rated | PASS | 2 |
| H7 | No unresolved HIGH review findings | **FAIL** | R3 (HIGH, Category E) is Open |
| H8 | No uncovered ACs | PASS | No gaps |
| H8-ext | `schemaDepends` declared when upstream dependencies exist | **FAIL** | Upstream ham.8 and ham.10 are declared, but no `schemaDepends` declaration is in the story or contract. I could not check fields against `pipeline-state.schema.json`, which was not supplied. |
| H9 | Architecture Constraints populated; no Category E HIGH findings | **FAIL** | Constraints are populated, but R3 is a Category E HIGH finding |
| H-E2E | CSS-layout-dependent ACs | PASS (N/A) | Shell and integration only |
| H-NFR | NFR profile or explicit "None" | PASS | "NFRs: None — reviewed 2026-05-12" |
| H-NFR-profile | Profile exists if NFRs declared | PASS (skipped) | NFRs declared as None |
| H-NFR2 / H-NFR3 | Compliance sign-off; data classification | PASS (N/A) | No NFR profile exists. See note below. |
| H-GOV | Named non-engineering approver in discovery | PASS | Priya Sharma, Head of Platform Partnerships, 2026-04-15. Positive M1 signal. |
| H-ADAPTER | Injectable adapter wiring AC | PASS (N/A) | No adapter introduced |
| H-INF | Infra-plan gate | PASS (skipped) | `hasInfraTrack` not stated |
| H-MIG | Migration-review gate | PASS (skipped) | `hasMigrationTrack` not stated |
| H-DESIGN | Design-token gate | PASS (skipped) | `hasDesignSystemTrack` not stated |

**Hard blocks: 6 of 9 core checks pass; H7, H8-ext and H9 fail.** Checks marked PASS (skipped) or N/A did not apply.

**Hard block failures**

❌ **H7 FAIL: unresolved HIGH finding R3.** The story has no technical enforcement on the QSA reference. Any string, including "done", passes the AC4 gate and enters live mode on a PCI DSS CDE.
- Fix: choose (a) or (b). **My recommendation is (b).** Add verification: for example, validate the reference against the QSA acceptance register format and require a second operator confirmation before `mode: active`. Option (a), a RISK-ACCEPT, is weaker here because it accepts a CDE scope change with only a procedural control. If (a) is chosen anyway, record it in `/decisions` with the compensating control.

❌ **H8-ext FAIL: no `schemaDepends` declaration.**
- Fix: add `schemaDepends: [...]` to the contract, listing the `pipeline-state.schema.json` fields the activation script reads or writes (for example, the service mode field). I could not check these names against the schema because it was not supplied.

❌ **H9 FAIL: Category E HIGH finding R3.**
- Fix: resolving R3 (see H7) clears this block. Re-run the architecture guardrail check afterwards.

**Warnings**

- ⚠️ **W1 (NFRs):** Acknowledged. "None" is recorded, but the story cites PCI DSS CDE expansion, a compliance regime. Confirm whether a PCI NFR profile is needed, since H-NFR2 would then apply.
- ⚠️ **W2 (Scope stability):** Stable. Pass.
- ⚠️ **W3 (MEDIUM findings in /decisions):** R1 is recorded as post-MVP. R2 is deferred to ham.14, but I could not confirm a `/decisions` entry for it. Log it.
- ⚠️ **W4 (Verification script domain review):** Not evidenced in this input. Confirm an expert has reviewed the script.
- ✅ **W5 (UNCERTAIN gaps):** None.

**Oversight level:** I recommend **High**, not Medium or Low. The story expands PCI DSS CDE scope, which needs named sign-off. The epic's own oversight level was not supplied, so this is my recommendation rather than a confirmed value.

**Standards injection:** The story has no `domain` field, so this step was skipped.

---

### READY / BLOCKED

🛑 **BLOCKED: 3 hard blocks failed (H7, H8-ext, H9).**

Resolve these and re-run `/definition-of-ready`:
1. Resolve R3 (recommended: option b, technical verification of the QSA reference plus a second operator confirmation), then add the R3 resolution to the story. This clears H7 and H9.
2. Add `schemaDepends: [...]` to the contract to clear H8-ext.
3. Log R2 and any RISK-ACCEPT in `/decisions`.
4. Confirm the epic oversight level and whether a PCI NFR profile is needed.

---

### Coding Agent Instructions

Not produced. This block is only generated when all hard blocks pass.

---

### State update

I cannot write files in this run, so the state update below is **not yet applied**. Apply it in the project repository:

- `.github/pipeline-state.json` for ham.12: `dorStatus: "blocked"`, `health: "red"`, `blocker: "H7: unresolved HIGH finding R3 (QSA reference is not technically enforced); H8-ext: schemaDepends not declared; H9: Category E HIGH finding R3"`, `updatedAt: [now]`
- Guardrails: H9 entries set to `"not-met"`, `assessedBy: "/definition-of-ready"`. Use only schema-valid values.
- Timing record: append to `.github/pipeline-timings.jsonl` with `skill: "definition-of-ready"`, `stage: "definition-of-ready"`, `storySlug: "ham.12"`.
- `workspace/capture-log.md` (source: agent-auto): the R3 gap (procedural-only CDE gate) and the H8-ext missing declaration.

Pipeline state updated: **not confirmed**. The writes above still need to be applied.