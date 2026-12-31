# Definition of Ready: ham.12, DR failover activation sequence and CDE scope gate

**❌ BLOCKED.** Review finding R3 (HIGH, Category E) is still open, so H7 and H9 fail. Do not assign this story to the coding agent.

The open finding also fails the entry condition, which would normally stop the run here. I have run the remaining checks anyway so you can fix everything in one pass.

## 1. Contract Proposal

**What will be built**
- `scripts/activate-dr-failover.sh`, which runs these steps in order:
  1. Read `replication_lag_seconds` and abort if it is over 30
  2. Run the ham.10 health check suite
  3. Print the activation plan with step durations and cumulative RTO impact
  4. Prompt the operator to confirm
  5. Prompt for the QSA acceptance reference and reject blank or whitespace-only input
  6. Set the payment service to `mode: active`
  7. Append a timestamped event to `logs/dr-activation.jsonl`
- `docs/dr-activation-runbook.md`, describing the same sequence.

The QSA gate comes **before** `mode: active`. AC3 and AC4 don't state this order explicitly, and setting the mode first would bypass the gate.

**What will NOT be built:** automated QSA notification, failback to Auckland, load balancer reconfiguration, a configurable lag threshold (R2, ham.14) and a separate `logs/qsa-gates.jsonl` (R1, post-MVP).

| AC | Test approach | Type |
|----|---------------|------|
| AC1 | T1: stub lag above 30s; assert exit 1, exact log message, mode unchanged | Integration |
| AC2 | T2: stub lag at or below 30s and a green suite; assert plan, durations and cumulative RTO | Integration |
| AC3 | T3: confirm the plan and supply a reference; assert `mode: active` and the event record | Integration |
| AC4 | T4: blank reference aborts with the exact error; T5: non-blank reference proceeds | Integration |

**Assumptions**
- ham.8 and ham.10 are complete and callable from Hamilton while Auckland is unavailable.
- `schemaDepends: []`: the upstream dependencies are runtime ones, with no pipeline-state fields consumed. Please confirm.

**Estimated touch points**
- **Files:** `scripts/activate-dr-failover.sh`, `docs/dr-activation-runbook.md`, test files
- **Services:** Hamilton payment processing, replication monitor, health check suite
- **APIs:** none identified

## 2. Contract Review

✅ **Passed.** The proposal matches all four ACs, given the gate ordering above. This does not clear the hard blocks.

These gaps are not hard blocks under the listed checks, but I recommend fixing them while the story is open:

| Gap | Suggested fix |
|-----|---------------|
| No AC says what happens if health checks fail | Abort with non-zero exit and leave the mode unchanged |
| No AC covers a missing or stale lag metric, which is plausible when Auckland is down | Fail closed, and define how old a reading may be |
| No AC covers the operator declining confirmation | Exit without changing anything |
| AC3 and AC4 leave the gate order implicit | State that the QSA gate precedes `mode: active` |
| AC4 covers whitespace-only input, but T4 is described only as "empty" | Add a whitespace-only test case |
| Nothing tests the exact 30s boundary | Add a case for 30s (proceed) and just over (abort) |
| AC3 does not require the QSA reference in the activation event, though R1 says it is stored there | Add it to AC3 and T3 |

## 3. Checklist

| Check | Result | Note |
|-------|--------|------|
| H1 User story format | PASS | |
| H2 At least 3 Given/When/Then ACs | PASS | 4 ACs |
| H3 Every AC tested | PASS | |
| H4 Out of scope populated | PASS | |
| H5 Named metric | PASS | M1 |
| H6 Complexity rated | PASS | 2 |
| **H7 No unresolved HIGH findings** | **FAIL** | R3 is open |
| H8 No uncovered ACs | PASS | Edge cases noted above |
| H8-ext Schema dependencies | PASS | `schemaDepends: []`, to be confirmed |
| **H9 Architecture constraints, no Category E HIGH** | **FAIL** | Field is populated, but R3 is Category E HIGH |
| H-E2E | PASS | No CSS-layout-dependent ACs |
| H-NFR | PASS | Explicit "None — reviewed 2026-05-12" |
| H-NFR2 Compliance sign-off | PASS | No compliance NFR declared |
| H-NFR3 Data classification | PASS | Profile not supplied; assumed to pass |
| H-NFR-profile | SKIPPED | Story NFRs are "None" |
| H-GOV | PASS | Priya Sharma, Head of Platform Partnerships, a non-engineering approver |
| H-ADAPTER | PASS | No injectable adapters |
| H-INF, H-MIG, H-DESIGN | SKIPPED | Pipeline state not supplied; track flags assumed absent |

**Result: 14 passed, 2 failed, 4 skipped.**

### Warnings
- **W1 (NFRs), W2 (scope), W4 (expert review), W5 (test gaps):** no warning. On W1, "NFRs: None" looks wrong for a story that expands PCI DSS scope and has a 4-hour RTO, so please revisit it.
- ⚠️ **W3 (MEDIUM findings in /decisions):** R1 is recorded, but R2 is only shown as deferred to ham.14. My recommended option is to log it with /decisions. I have not logged it.

### Oversight
The parent epic wasn't supplied, so the level is unconfirmed. I recommend **High**, with named sign-off, because this story moves a platform into live payment processing and expands CDE scope.

## 4. Verdict: ❌ BLOCKED

**H7 and H9: R3 is unresolved.** Any non-blank text, such as "done", passes the QSA gate. Choose one:

- **(a) Verify the reference (my recommendation).** Check it against a register of QSA acceptances that compliance maintains and that is readable from Hamilton. This needs changes to AC4, new tests for unknown references, and a re-review.
- **(b) Accept the risk.** A named risk or compliance owner records a RISK-ACCEPT in /decisions. Draft wording, **not logged or approved**:
  > RISK-ACCEPT (ham.12, R3): The QSA gate checks only that a reference is non-blank, not that it matches a QSA assessment. Compensating control: [e.g. second-person verification of the reference before activation, plus post-activation reconciliation]. Accepted by: [name, role, date].

After either option, update the review so R3 shows as resolved, then re-run /definition-of-ready.

## 5. Coding Agent Instructions

**Not produced**, because hard blocks failed.

## Records not written
I can't write files here, so **pipeline state has not been updated**, and no DoR artefact, contract, timing record or capture-log entry was saved. Apply this to the ham.12 entry in `.github/pipeline-state.json`, adding the current time as `updatedAt`:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H7: review finding R3 (HIGH, Category E) unresolved - QSA acceptance reference is not verified"
}
```

The H9 failure should also be recorded as `not-met` against the relevant guardrail (likely ADR-019) in `guardrails[]`.