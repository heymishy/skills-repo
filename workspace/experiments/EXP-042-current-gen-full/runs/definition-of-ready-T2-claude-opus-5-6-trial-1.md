# Definition of Ready: ham.12, DR failover activation sequence and CDE scope gate

**Verdict: ❌ BLOCKED.** H7 and H9 both fail on review finding R3 (HIGH, Architecture, Open).

> ❌ **Entry condition not met**
> The review report has an unresolved HIGH finding, so it does not show PASS.

This would normally stop the run. As nobody can reply, I ran the remaining checks so you can see everything to fix in one pass.

> **Story loaded:** DR failover activation sequence and CDE scope gate
> **Review:** NOT PASS (1 HIGH open, 2 MEDIUM)
> **Test plan:** 5 tests covering 4 ACs
> **Verification script:** not supplied, assumed to exist

---

## CONTRACT PROPOSAL

*Draft, not approved.*

**What will be built:**
- `scripts/activate-dr-failover.sh`, which runs these steps in order:
  1. Read `replication_lag_seconds` and abort if it is above 30.
  2. Run the ham.10 health check suite.
  3. Print the activation plan with step durations and cumulative RTO impact.
  4. Prompt the operator to confirm.
  5. Prompt for the QSA reference.
  6. Set the payment service to `mode: active`.
  7. Append the event to `logs/dr-activation.jsonl`.
- `docs/dr-activation-runbook.md`, matching that sequence.

**What will NOT be built:**
- QSA portal notification: AC4 is a manual entry.
- Failback to Auckland: epic 4.
- Load balancer reconfiguration: owned by the infrastructure team.
- Configurable lag threshold: deferred to ham.14.

**How each AC will be verified:**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: lag abort | T1: stub lag above 30; assert exit code 1, log message and mode unchanged | Integration |
| AC2: activation plan | T2: stub lag at or below 30 and a green suite; assert steps, durations and cumulative RTO | Integration |
| AC3: activation | T3: confirm the plan and supply a reference; assert `mode: active` and a timestamped event | Integration |
| AC4: QSA gate | T4: empty and whitespace-only input; assert error and mode unchanged. T5: valid reference proceeds | Integration |

**Assumptions:**
- The QSA prompt comes before `mode: active` is set. AC3 does not say this.
- Missing or unreadable lag data aborts activation.
- A red health check suite aborts activation. No AC covers this.
- ham.8 and ham.10 are complete before implementation starts.

**Estimated touch points:**
- **Files:** `scripts/activate-dr-failover.sh`, `docs/dr-activation-runbook.md`, `logs/dr-activation.jsonl` (runtime output), test files
- **Services:** Hamilton payment processing service, replication monitor
- **APIs:** none identified

**schemaDepends:** `[]`. The upstream dependencies are a runtime metric and a script suite, not pipeline-state fields.

---

## CONTRACT REVIEW

> ✅ **Contract review passed:** the proposed implementation aligns with all ACs, given the ordering assumption above.

This does not resolve R3. The contract implements AC4 as written, and R3 challenges AC4's design.

---

## CHECKLIST

| # | Result | Evidence |
|---|--------|----------|
| H1 | PASS | As / I want / So that, with a named operations team persona |
| H2 | PASS | 4 ACs in Given / When / Then |
| H3 | PASS | Every AC has at least one test |
| H4 | PASS | 3 specific exclusions |
| H5 | PASS | M1, RTO ≤ 4 hours |
| H6 | PASS | Rated 2 |
| **H7** | **❌ FAIL** | R3 is HIGH and Open |
| H8 | PASS | No AC is wholly uncovered, but some clauses are untested (see below) |
| H8-ext | PASS | Upstream stories exist; `schemaDepends: []` is declared, so there are no fields to check |
| **H9** | **❌ FAIL** | Constraints are populated, but R3 is a Category E HIGH |
| H-E2E | PASS | No CSS-layout-dependent ACs |
| H-NFR | PASS | "None — reviewed 2026-05-12" (see below) |
| H-NFR2 | PASS | No compliance NFR is declared |
| H-NFR3 | PASS (assumed) | NFR profile not supplied |
| H-NFR-profile | SKIPPED | NFRs are "None" |
| H-GOV | PASS | Priya Sharma, Head of Platform Partnerships, 2026-04-15. Non-engineering approver; positive M1 signal |
| H-ADAPTER | PASS | No injectable adapters introduced |
| H-INF | NOT TRIGGERED | No `hasInfraTrack` flag in the supplied material; confirm in pipeline state |
| H-MIG | NOT TRIGGERED | No `hasMigrationTrack` flag supplied |
| H-DESIGN | NOT TRIGGERED | No `hasDesignSystemTrack` flag supplied |

---

## BLOCKED

> ❌ **BLOCKED - 2 hard block(s) failed**
>
> **H7 No unresolved HIGH findings:** R3 is Open. Any non-blank string, such as "done", passes the QSA gate and allows live transaction mode.
> **Fix:** resolve R3 using one of the options below, then update the review report.
>
> **H9 Architecture Constraints:** R3 is also a Category E HIGH finding. Including AC4 meets ADR-019's requirement for a gate AC, but does not close R3.
> **Fix:** the same resolution clears this block.
>
> Resolve these and re-run /definition-of-ready.

### Options for resolving R3

**Option (b), add a verification step (recommended).** Check the reference against a local register of QSA acceptances approved in advance. This needs no QSA portal call, so it stays within scope and works during an outage. Suggested additional AC:

> Given the operator enters a QSA reference, when it does not match a current entry in the pre-approved QSA register, then the script exits with an error, and live transaction mode is not entered.

This also needs a matching test, a decision on who controls the register, and a re-review.

**Option (a), accept the risk.** A named, accountable person records a RISK-ACCEPT in /decisions covering the residual risk and the compensating control. I have not logged one, because that acceptance is not mine to make.

If the compensating control is an audit trail, add an AC for it. R1 says the reference is stored in the activation log, but no AC requires that.

### Other issues to fix in the same revision

These are not formal hard blocks, but the first two could cause a failed or unsafe failover.

1. **The lag check may block a real failover.** If `replication_lag_seconds` keeps rising or disappears when Auckland is down, AC1 aborts in the very scenario this story exists for. Confirm how the ham.8 metric behaves with the primary offline, and define the check accordingly, such as using the last known lag before the outage.
2. **AC3 and AC4 are ambiguous on order.** AC3 sets `mode: active` after plan confirmation without mentioning the QSA gate. State in AC3 that a valid reference is required first.
3. **Health check failure is undefined.** Add an AC for a red ham.10 suite.
4. **"Full" test coverage is overstated.** The test plan summary shows no check for:
   - whitespace-only input (AC4)
   - live mode not being entered (AC1)
   - cumulative RTO impact (AC2)
5. **"NFRs: None" looks wrong.** The story has a 4-hour RTO and expands PCI DSS scope. Reassess this; declaring NFRs will bring the NFR profile and any applicable compliance sign-off checks into play.

### Warnings to expect on re-run

Warnings are not formally processed while the story is blocked, and none have been acknowledged.

| # | Status |
|---|--------|
| W1 | Meets the wording, but see issue 5 |
| W2 | Clear: Stable |
| W3 | **Needs action.** R1 is acknowledged in /decisions; R2 is deferred to ham.14 with no /decisions entry shown |
| W4 | Verification script not supplied; expert review assumed |
| W5 | Clear as written; update the gap table for issue 4 |

**Oversight:** the parent epic was not supplied, so its level is unconfirmed. I recommend High, with named sign-off, given live payment activation and CDE expansion.

---

## CODING AGENT INSTRUCTIONS

**Withheld.** This block is only produced when all hard blocks pass. Do not assign ham.12 to the coding agent.

---

## State update

**Pipeline state has not been updated:** I have no file access in this run. No DoR artefact, contract, timing record or capture log entry was saved either. Apply this to the ham.12 entry in `.github/pipeline-state.json`:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H7: review finding R3 (HIGH, Category E) is open - QSA acceptance reference is not verified",
  "updatedAt": "[ISO 8601 time of write]"
}
```

Merge this into the feature-level `guardrails[]` by `id`:

```json
{
  "id": "ADR-019",
  "category": "adr",
  "label": "CDE scope change protocol",
  "status": "not-met",
  "assessedBy": "/definition-of-ready",
  "assessedAt": "[ISO 8601 time of write]"
}
```

Suggested entry for `workspace/capture-log.md` (source: agent-auto):

> ham.12 blocked at DoR on R3. Also found: the lag threshold may prevent activation during a real Auckland outage, and AC3/AC4 ordering is ambiguous.

**Next step:** choose option (a) or (b) for R3, revise the story and test plan, re-run /review, then re-run /definition-of-ready.