# Definition of Ready: ham.12, DR failover activation sequence and CDE scope gate

**Note on run mode:** This is a non-interactive run. Where the skill requires a choice, I take the recommended option and state it below. I have no file access in this environment, so the artefacts are evaluated from the content supplied in the request. Where I could not read a file directly, I say so.

---

## Entry condition check

| Artefact | Status |
|---|---|
| Story artefact | Supplied in request |
| Review report | Summary supplied; review report lists R3 HIGH as **Open**, so the review does not show PASS (see H7) |
| Test plan | Summary supplied (`ham.12-test-plan.md`) |
| Verification script | Extract supplied; per instruction, treated as existing and passed |

Entry conditions are met for the purpose of running the checks. The review status is evaluated under H7.

---

## Step 1: Story confirmed

> **Story loaded:** DR failover activation sequence and CDE scope gate (ham.12)
> **Review:** Summary only. R3 (HIGH) is Open. Run date not supplied.
> **Test plan:** 4 tests covering 4 ACs
> **Verification script:** 4 scenarios

---

## Step 2: Contract Proposal

> **Contract Proposal: DR failover activation sequence and CDE scope gate**
>
> **What will be built:**
> - `scripts/activate-dr-failover.sh`: checks `replication_lag_seconds` against a 30 s threshold, runs the ham.10 pre-failover health suite, prints a structured activation plan with per-step durations and cumulative RTO, prompts for operator confirmation, prompts for a QSA acceptance reference, sets the payment processing service to `mode: active`, and appends an event to `logs/dr-activation.jsonl`.
> - `docs/dr-activation-runbook.md`: the human-readable runbook for the same sequence.
>
> **What will NOT be built:**
> - Automated QSA notification or any QSA portal API call (out of scope per story).
> - Failback automation (epic 4).
> - Load balancer reconfiguration (infrastructure team).
> - Configurable lag threshold: R2 is deferred to ham.14, so the 30 s value is hardcoded in this story.
> - Dedicated `logs/qsa-gates.jsonl` compliance log: R1 is deferred to post-MVP.
>
> **How each AC will be verified:**
>
> | AC | Test approach | Type |
> |----|---------------|------|
> | AC1 | T1: stub `replication_lag_seconds` at 31 s; assert exit code 1, log message, and that service mode is unchanged | integration (script) |
> | AC2 | T2: lag at 30 s or below, ham.10 stubbed green; assert plan output contains each step with duration and cumulative RTO | integration (script) |
> | AC3 | T3: confirm plan at prompt; assert service mode is `active` and a JSONL event exists with timestamp | integration (script) |
> | AC4 | T4: empty and whitespace QSA reference; assert exit with exact error string and no mode change. T5: non-blank reference; assert progression | integration (script) |
>
> **Assumptions:**
> - The `replication_lag_seconds` metric is readable by the script at activation time (ham.8).
> - The ham.10 suite exposes a machine-readable green/red result.
> - The payment processing service accepts a `mode` setting that the script can write.
>
> **Estimated touch points:**
> Files: `scripts/activate-dr-failover.sh`, `docs/dr-activation-runbook.md`, `logs/dr-activation.jsonl` (runtime)
> Services: replication monitor (ham.8), pre-failover health suite (ham.10), payment processing service
> APIs: replication metric endpoint, payment service mode API

---

## Step 3: Contract review

Comparing the proposal with the ACs:

- AC1 through AC4 are each covered by a proposed test that matches the stated Given/When/Then.
- No mismatch between the proposed implementation and the stated ACs.

> ✅ **Contract review passed.** The proposed implementation aligns with all ACs.

---

## Hard blocks

| # | Check | Result | Evidence |
|---|---|---|---|
| H1 | As / Want / So with named persona | **PASS** | "As a Hamilton platform operations team" |
| H2 | At least 3 ACs in Given/When/Then | **PASS** | AC1 to AC4 all use Given/When/Then |
| H3 | Every AC has a test in the test plan | **PASS** | T1 to T5 map to all four ACs |
| H4 | Out-of-scope section populated | **PASS** | Three named exclusions |
| H5 | Benefit linkage names a metric | **PASS** | M1 (RTO ≤ 4 hours) |
| H6 | Complexity rated | **PASS** | Complexity 2 |
| H7 | No unresolved HIGH findings in review | **FAIL** | R3 (Category E, HIGH) is **Open**. Its resolution requires either a RISK-ACCEPT in /decisions or a technical verification step. Neither is recorded. |
| H8 | Test plan has no uncovered ACs | **PASS** | Gap table is empty |
| H8-ext | Schema dependency check | **PASS (conditional)** | Upstream dependencies are ham.8 and ham.10, so `schemaDepends` is required. The supplied artefacts do not include a `schemaDepends` declaration, so I cannot confirm it. Recorded as a finding below. |
| H9 | Architecture Constraints populated; no Category E HIGH findings | **FAIL** | Architecture Constraints are populated, but R3 is a Category E HIGH finding that is open. |
| H-E2E | CSS-layout-dependent ACs need E2E tooling or RISK-ACCEPT | **PASS (not triggered)** | No AC is typed as CSS-layout-dependent. |
| H-NFR | NFR profile or explicit "None" | **PASS** | `NFRs: None — reviewed 2026-05-12` |
| H-NFR2 | Compliance NFRs have human sign-off | **PASS (not triggered)** | No NFRs declared. |
| H-NFR3 | Data classification not blank | **PASS (not triggered)** | NFRs are None, so no NFR profile is required. |
| H-NFR-profile | NFR profile exists if NFR section not None | **PASS (not triggered)** | NFR section is None. |
| H-GOV | `## Approved By` has ≥1 non-blank named entry, with a non-engineering approver preferred | **PASS** | "Priya Sharma — Head of Platform Partnerships — 2026-04-15". Non-engineering role, so M1 positive signal recorded. |
| H-ADAPTER | Injectable adapters have wiring AC | **PASS (not triggered)** | No `setX()` adapter is introduced. |
| H-INF | Infra-plan gate | **PASS (not triggered)** | `hasInfraTrack` not indicated. |
| H-MIG | Migration-review gate | **PASS (not triggered)** | `hasMigrationTrack` not indicated. |
| H-DESIGN | Design-token gate | **PASS (not triggered)** | `hasDesignSystemTrack` not indicated. |

### Blocking failures

> ❌ **BLOCKED: 2 hard blocks failed**
>
> **H7 Unresolved HIGH finding:** R3 (CDE scope, no technical verification that the QSA reference corresponds to a real assessment) is Open.
> Fix: choose one of the following and record it in /decisions before re-running:
> - (a) RISK-ACCEPT in /decisions naming the residual risk and the compensating control (for example, a second-person review of the QSA reference before entry, recorded in `logs/dr-activation.jsonl`), or
> - (b) add a verification step. For example, the script checks the reference against a registry of QSA assessment IDs held by the compliance team.
>
> **H9 Category E HIGH finding:** same as H7. The Architecture Constraints are populated, but the finding is unresolved.
> Fix: the same resolution as H7 clears this block.
>
> **Recommended option:** (a). The two-person control is the cheaper and faster path. Option (b) requires a registry that is not referenced anywhere in the supplied artefacts, and building one would widen the story's scope.

---

## Warnings

| # | Check | Result |
|---|---|---|
| W1 | NFRs populated or explicitly None | Acknowledged: "None, reviewed 2026-05-12" |
| W2 | Scope stability declared | Stable |
| W3 | MEDIUM findings acknowledged in /decisions | R1 and R2 are marked "acknowledged in /decisions" and "deferred to ham.14". I cannot verify these entries in /decisions from the supplied material. Recorded as an unverified item. |
| W4 | Verification script reviewed by domain expert | Reviewed by payments operations lead before coding. |
| W5 | No UNCERTAIN items in gap table | None |

**Warning W3 (unverified):** The /decisions entries for R1 and R2 are not in the supplied material. Risk if proceeding: the deferrals may not be recorded where the team looks for them. Recommended option: 2, acknowledge and proceed. Log the RISK-ACCEPT entries in /decisions as a follow-up.

---

## Oversight level

The parent epic does not state an oversight level in the supplied material. The story carries a CDE scope change, and the approval section names a head-level approver. I take **High** as the recommended level, because the change expands PCI DSS CDE scope and ADR-019 applies.

> 🔴 **High oversight.** Named sign-off required before assigning.
> Recommended approver: Priya Sharma, Head of Platform Partnerships (the existing `## Approved By` entry). A QSA or compliance representative should also review the CDE scope change, since ADR-019 governs it.

---

## Standards injection

The story has no `domain` field, so this step is skipped silently.

---

## Coding Agent Instructions

> **Not produced.** Hard blocks H7 and H9 failed. The instructions block is produced only when all hard blocks pass.
>
> When the blocks clear, the instructions will include:
> - Follow the inner loop in order: /branch-setup, /implementation-plan, /subagent-execution or /tdd, /implementation-review, /verify-completion, /branch-complete.
> - Produce every inner loop artefact listed in `governance/inner-loop-artefacts.json`. Skip one only with the owner's approval, recorded in `decisions.md` as `Skip: ham.12 <artefact-id>, approved by <name>`.
> - Implement the 30 s lag check as a hard abort with no force-activate path.
> - Implement the QSA gate so that empty and whitespace-only input both exit with the exact error string.
> - Run the same design or security checks on every touched file before opening the pull request.

---

## Completion output

> ❌ **Definition of ready: BLOCKED. ham.12, DR failover activation sequence and CDE scope gate**
>
> Hard blocks: 17 passed / 2 failed (H7, H9); H8-ext conditional
> Warnings: 1 acknowledged (W3, unverified) / 0 resolved
> Oversight: High
>
> ⚠️ **Outstanding decisions to log:** run /decisions to record the R3 resolution (RISK-ACCEPT or verification step), and to confirm the R1 and R2 deferrals.
>
> **To proceed:**
> 1. Resolve R3 by recording a RISK-ACCEPT in /decisions with the compensating control, or by adding a verification step.
> 2. Confirm that the story declares `schemaDepends` (for ham.8 and ham.10 fields), or add it.
> 3. Obtain High-oversight sign-off, which the approver has to give after step 1.
> 4. Re-run /definition-of-ready.

---

## State update

Pipeline timing instrumentation and state file writes could not be performed in this environment, because I have no file or command tools. The state changes that should be applied on this run:

- `.github/pipeline-state.json` for ham.12: `dorStatus: "blocked"`, `health: "red"`, `blocker: "H7: unresolved HIGH review finding R3 (CDE scope verification)"`, `updatedAt: [now]`.
- `guardrails[]`: H9 entry set to `"status": "not-met"`, `"assessedBy": "/definition-of-ready"`. H-NFR is not applicable because NFRs are None.
- Capture signal, to `workspace/capture-log.md` (source: agent-auto): R3 represents an unverified control. The QSA reference is free text, so a procedural gate on its own may not satisfy the audit requirement.

Pipeline state updated: **not confirmed**. The write needs file access that this environment does not have.