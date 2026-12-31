# Definition of Ready: ham.12, DR failover activation sequence and CDE scope gate

**Verdict: ❌ BLOCKED.** Review finding R3 (HIGH, Category E) is still open, which fails H7 and H9. ham.12 must not go to the coding agent yet.

## Entry check and story confirmation

| Item | Result |
|---|---|
| Story artefact | Present |
| Review report | ❌ **Not a PASS: 1 unresolved HIGH (R3)** |
| Test plan | Present: 5 tests covering 4 ACs |
| Verification script | Present: 4 scenarios |

The entry condition is not met. I ran the remaining checks anyway, because nobody can reply and this lets you fix everything in one pass.

---

## CONTRACT PROPOSAL

**What will be built:**
- `scripts/activate-dr-failover.sh`, which runs in this order:
  1. Read `replication_lag_seconds` and abort if it is above 30.
  2. Run the ham.10 health check suite.
  3. Print the activation plan with per-step duration and cumulative RTO impact.
  4. Prompt the operator to confirm.
  5. Prompt for the QSA reference.
  6. Set the payment processing service to `mode: active`.
  7. Append a timestamped event to `logs/dr-activation.jsonl`.
- `docs/dr-activation-runbook.md`, covering the same sequence for operators.

**What will NOT be built:**
- Automated QSA notification: AC4 is a manual reference entry.
- Failback to Auckland: this belongs to epic 4.
- Load balancer reconfiguration: the infrastructure team owns it.
- A configurable lag threshold: deferred to ham.14 (R2).
- QSA reference verification: not in the current ACs, and the subject of the R3 block.

**How each AC will be verified:**

| AC | Test approach | Type |
|---|---|---|
| AC1 | T1: stub lag above 30s; assert exit code 1, exact log message and mode unchanged | integration |
| AC2 | T2: lag at or below 30s with a green suite; assert each step, its duration and cumulative RTO impact | integration |
| AC3 | T3: confirm the plan and give a valid QSA reference; assert `mode: active` and a timestamped event | integration |
| AC4 | T4: empty and whitespace-only input give the exact error and mode is unchanged; T5: a non-blank reference proceeds | integration |

**Assumptions:**
- The QSA prompt always comes before `mode: active`. AC3 does not say this explicitly.
- A failed health check or a declined plan stops the script. No AC covers either case.
- The QSA reference is written to the activation log. R1 says so, but no AC requires it.

**Estimated touch points:**
- Files: `scripts/activate-dr-failover.sh`, `docs/dr-activation-runbook.md`, `logs/dr-activation.jsonl` (runtime output), test files
- Services: Hamilton payment processing service, ham.8 replication monitor, ham.10 health check suite
- APIs: none identified

**schemaDepends:** `[]`. The upstream dependencies are a runtime metric and a script suite, not pipeline-state fields.

---

## CONTRACT REVIEW

✅ **Contract review passed.** The proposed implementation aligns with all four ACs, provided the QSA gate runs before `mode: active`. This does not clear the hard blocks below.

---

## CHECKLIST

### Hard blocks

| # | Result | Evidence |
|---|---|---|
| H1 | PASS | As / I want / So that, with the Hamilton platform operations team as persona |
| H2 | PASS | 4 ACs in Given / When / Then |
| H3 | PASS | Every AC has at least one test |
| H4 | PASS | 3 specific exclusions |
| H5 | PASS | M1 (RTO ≤ 4 hours) |
| H6 | PASS | Complexity 2 |
| **H7** | **❌ FAIL** | **R3 is HIGH and open** |
| H8 | PASS | No AC is uncovered, though some clauses are untested (see fixes below) |
| H8-ext | PASS | `schemaDepends: []` declared, so there are no fields to check. Confirm the empty list is right |
| **H9** | **❌ FAIL** | **Constraints are populated, but R3 is an open Category E HIGH** |
| H-E2E | PASS | No CSS-layout-dependent ACs |
| H-NFR | PASS | `NFRs: None — reviewed 2026-05-12` (content challenged under W1) |
| H-NFR2 | N/A | No compliance NFR is declared |
| H-NFR3 | N/A | No NFR profile is in play |
| H-NFR-profile | Skipped | NFR section is "None" |
| H-GOV | PASS | Priya Sharma, Head of Platform Partnerships, 2026-04-15. Non-engineering role; positive M1 signal |
| H-ADAPTER | N/A | No `setX()` adapter introduced |
| H-INF, H-MIG, H-DESIGN | Skipped | No track flags were supplied. Confirm `hasInfraTrack` in particular, since this is DR infrastructure work |

### Warnings

I took option 1 (resolve now) for both open warnings. I have not logged any RISK-ACCEPT, because that needs a named person.

| # | Result | Detail |
|---|---|---|
| **W1** | ⚠️ Open | "NFRs: None" conflicts with the story, which has a 4-hour RTO, PCI DSS scope expansion and audit logging. Declaring these NFRs will require an NFR profile with a data classification |
| W2 | Clear | Stable |
| **W3** | ⚠️ Open | R1 is acknowledged in /decisions. R2 is deferred to ham.14, but no /decisions entry is shown |
| W4 | Clear | Reviewed by the payments operations lead |
| W5 | Clear | No UNCERTAIN items |

**Oversight level:** not determined, because the parent epic's content was not included. I recommend **High**, with named sign-off, because this story activates live payments and expands CDE scope.

---

## ❌ BLOCKED: 2 hard blocks failed, one root cause

**H7, unresolved HIGH finding:** R3 is open. AC4 accepts any non-blank string, so an operator could type "done" and enter live transaction mode.

**H9, Category E HIGH finding:** the same finding leaves the ADR-019 QSA gate without technical enforcement.

**Fix: choose one route for R3.**
- **(b) Add a verification step (recommended).** Check the entered reference against a list of QSA acceptance references registered before any disaster. This enforces the gate without needing to reach a QSA during an outage. Update AC4, add a test for an unregistered reference, then re-run /review.
- **(a) Accept the risk.** Record a RISK-ACCEPT in /decisions with the residual risk, the compensating control and a named accepter, then mark R3 resolved in the review. If the control relies on an audit trail, reconsider deferring R1, which covers the dedicated compliance log.

### Fix in the same pass

1. **The lag check may block failover in a real disaster.** If `replication_lag_seconds` keeps rising once Auckland is down, it will pass 30 seconds and AC1 will abort with no override. That would defeat M1. Confirm how ham.8 calculates lag during a primary outage, and define what happens when the metric is stale or missing.
2. **AC3 does not mention the QSA gate.** Add "and a valid QSA reference has been accepted" to its preconditions.
3. **Failure paths are missing.** Add ACs for a failed health check and a declined activation plan.
4. **The test plan's "no gaps" claim is too strong.** As summarised, the tests omit:
   - AC1: live mode is not entered
   - AC2: cumulative RTO impact
   - AC4: whitespace-only input
5. **The QSA reference log write has no AC.** Add one, since R1 relies on it.

---

## CODING AGENT INSTRUCTIONS

**Withheld.** This block is only produced when all hard blocks pass. Standards injection was not run for the same reason.

---

## State update

**Pipeline state has not been updated**, because I have no file access in this run. No DoR artefact, timing record or capture-log entry was written either. Apply these values to ham.12 in `.github/pipeline-state.json`:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H7: unresolved HIGH review finding R3 - QSA acceptance reference is not verified (also fails H9)",
  "updatedAt": "[time of write, ISO 8601]"
}
```

In the feature-level `guardrails[]`, set the ADR-019 entry to `"status": "not-met"` with `"assessedBy": "/definition-of-ready"`.

**Next step:** resolve R3, make the fixes above, re-run /review until it shows PASS, then re-run /definition-of-ready.