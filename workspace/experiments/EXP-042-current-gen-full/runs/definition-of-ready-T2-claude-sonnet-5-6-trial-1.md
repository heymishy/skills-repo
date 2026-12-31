# Definition of Ready: ham.12, DR failover activation sequence and CDE scope gate

**Verdict: ❌ BLOCKED.** Review finding R3 (HIGH, Category E) is still open. It fails H7 and H9, so ham.12 should not go to the coding agent yet.

**Entry condition:** ❌ not met, because the review has an unresolved HIGH finding. This would normally stop the run here. I completed the other checks anyway so you can fix everything in one pass.

---

## 1. Contract Proposal

**What will be built**
- `scripts/activate-dr-failover.sh`, running these steps in order:
  1. Read `replication_lag_seconds` from the ham.8 monitor. If it is above 30, log the AC1 abort message and exit 1.
  2. Run the ham.10 health check suite and abort unless it is green.
  3. Print the activation plan with each step's estimated duration and cumulative RTO impact.
  4. Prompt the operator to confirm.
  5. Prompt for the QSA acceptance reference. If it is empty or whitespace only, exit 1 with the AC4 error.
  6. Re-check replication lag, since time may have passed at the prompts.
  7. Set the payment processing service to `mode: active`.
  8. Append a timestamped event, including the QSA reference, to `logs/dr-activation.jsonl`.
- `docs/dr-activation-runbook.md`, describing the same sequence, abort conditions and operator actions.

**What will NOT be built**
- Automated QSA notification
- Failback to Auckland (epic 4)
- Load balancer reconfiguration (infrastructure team)
- A configurable lag threshold (deferred to ham.14)
- A separate `logs/qsa-gates.jsonl` (R1, post-MVP)
- Verification of the QSA reference, unless R3 is resolved that way

**How each AC will be verified**

| AC | Test approach | Type |
|----|---------------|------|
| AC1 | T1: stub lag above 30s; assert exit 1, exact message, and no mode change | Integration |
| AC2 | T2: stub lag at or below 30s and green checks; assert plan steps, durations and cumulative RTO | Integration |
| AC3 | T3: confirm the plan and supply a reference; assert `mode: active` and a timestamped log event | Integration |
| AC4 | T4: empty reference exits with the error. T5: non-blank reference proceeds | Integration |

**Assumptions**
- `mode: active` is what starts live transaction processing, so the QSA gate must come before it.
- An unreadable or missing lag metric aborts the activation.
- A failed health check or a declined confirmation aborts with no mode change.
- ham.8 and ham.10 are complete (not verified here).

**Estimated touch points**
- **Files:** `scripts/activate-dr-failover.sh`, `docs/dr-activation-runbook.md`, activation tests (path to be set)
- **Services:** payment processing service, replication monitor, health check suite
- **APIs:** interfaces for reading lag and setting service mode (not specified in the story)

**Schema dependencies:** `schemaDepends: []`. The upstream dependencies are runtime ones, and this story consumes no pipeline-state fields from them.

## 2. Contract Review

✅ **Contract review passed.** The proposal matches all four ACs. This does not override the hard blocks below.

Tighten these while the story is open:
- **Whitespace-only reference:** AC4 requires rejection, but T4 as summarised only covers an empty string. Add the whitespace case.
- **Boundary:** add a test at exactly 30s, which must pass, and just above it, which must abort.
- **Unstated failure paths:** the ACs don't cover failed health checks, a declined confirmation or a missing lag metric. All three matter for a script that activates live payments.
- **Ordering:** AC3 and AC4 should say explicitly that the QSA gate comes before `mode: active`.

## 3. Checklist

### Hard blocks

| # | Result | Evidence |
|---|--------|----------|
| H1 | ✅ PASS | As / Want / So, persona is the Hamilton platform operations team |
| H2 | ✅ PASS | Four Given/When/Then ACs |
| H3 | ✅ PASS | Every AC has at least one test |
| H4 | ✅ PASS | Three out-of-scope items |
| H5 | ✅ PASS | M1, RTO ≤ 4 hours |
| H6 | ✅ PASS | Complexity 2 |
| **H7** | ❌ **FAIL** | R3 is HIGH and open |
| H8 | ✅ PASS | No uncovered ACs (see the whitespace case above) |
| H8-ext | ✅ PASS | `schemaDepends: []` declared, so no fields to check |
| **H9** | ❌ **FAIL** | Constraints are populated, but R3 is a Category E HIGH |
| H-E2E | N/A | No CSS-layout-dependent ACs |
| H-NFR | ✅ PASS | `NFRs: None — reviewed 2026-05-12` |
| H-NFR2 | N/A | No compliance NFR declared |
| H-NFR3 | N/A | No NFR profile required |
| H-NFR-profile | N/A | NFRs are "None" |
| H-GOV | ✅ PASS | Priya Sharma, Head of Platform Partnerships, 2026-04-15 (non-engineering approver; positive M1 signal) |
| H-ADAPTER | N/A | No injectable adapters described |
| H-INF | Skipped | No `hasInfraTrack` flag shown |
| H-MIG | Skipped | No `hasMigrationTrack` flag shown |
| H-DESIGN | Skipped | No `hasDesignSystemTrack` flag shown |

**10 passed, 2 failed, 8 not applicable or skipped.** Both failures come from R3.

### Warnings

| # | Result | Note |
|---|--------|------|
| W1 | ✅ | "None" is explicitly recorded. I would still revisit it, given the 4-hour RTO, PCI DSS scope and audit logging |
| W2 | ✅ | Stable |
| W3 | ⚠️ | R1 is logged in /decisions. R2 is deferred to ham.14, but no /decisions entry is shown |
| W4 | ✅ | Verification script not included; assumed reviewed |
| W5 | ✅ | No uncertain gaps |

**W3 risk:** environments with different replication behaviour are stuck with a 30s threshold, and the deferral could be lost. I recommend **option 2, acknowledge and log**. I couldn't invoke /decisions, so this entry still needs to be recorded:

> RISK-ACCEPT (ham.12, R2): the 30s lag threshold stays hardcoded. Configurability through `DR_LAG_THRESHOLD_SECONDS` is deferred to ham.14.

### Oversight
The parent epic wasn't included. I recommend treating this as **High**, because it activates live payment processing and expands CDE scope. Check the epic's level. If it is High, a named sign-off is needed.

## 4. Result: ❌ BLOCKED

### H7 and H9: resolve R3
Any non-blank text, including "done", currently gets past the QSA gate. The team has two choices:

- **(b) Add verification (my recommendation).** Check the entered reference against a register of QSA-approved references maintained by compliance. Keep a copy on Hamilton so it works when Auckland is down. Unknown references, or an unreadable register, abort the activation. This needs a revised AC4, new tests and a re-review.
- **(a) Accept the risk.** Record a RISK-ACCEPT in /decisions that states the residual risk and a compensating control. One possible control is a second person checking the reference against the QSA document before it is entered, as a required runbook step. The accountable person has to make this decision; I have not accepted it for them.

Either way, update the review so R3 shows as resolved and the review passes, then re-run /definition-of-ready.

**No Coding Agent Instructions block is issued**, because hard blocks failed.

## State update (not written)
I have no file access here, so **pipeline state has not been updated**, and no DoR artefact, contract file or timing record was saved. Apply this to ham.12 in `.github/pipeline-state.json`:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H7: review finding R3 (HIGH) unresolved - QSA acceptance reference is not verified and no RISK-ACCEPT is recorded",
  "updatedAt": "<time of write>"
}
```

Also set the feature-level guardrail entries for the story's architecture constraints, including ADR-019, to `"not-met"` with `"assessedBy": "/definition-of-ready"`, since H9 failed. For `workspace/capture-log.md` (source: agent-auto): "ham.12 blocked at DoR on R3; AC3/AC4 ordering and failure paths need clarifying."