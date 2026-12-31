# Definition of Ready: ham.11, Payment status change audit trail

**Verdict: PROCEED, conditional on a named human sign-off.** No hard block fails, and one warning (W4) is acknowledged.

> **Story loaded:** Payment status change audit trail (ham.11)
> **Review:** PASS, 0 HIGH, 1 MEDIUM (acknowledged). Run number and date were not in the extract.
> **Test plan:** 5 tests covering 4 ACs
> **Verification script:** assumed to exist; scenario count not supplied

**This session has no file access**, so nothing has been saved or logged. The text to save is below. `.github/context.yml` was not supplied, so I use the canonical gate names.

---

## CONTRACT PROPOSAL

**What will be built:**
- **New module `src/payments/audit-trail.js`**, exporting only `appendAuditRecord(event)` and `_getLogPath()`.
- **Record construction:** `appendAuditRecord` builds a record from exactly six fields (`timestamp`, `paymentRef`, `fromStatus`, `toStatus`, `operator`, `correlationId`). It appends one JSON line to `logs/payment-audit.jsonl` with `fs.appendFileSync`.
- **Error handling:** write errors propagate unchanged.
- **Production wiring:** `appendAuditRecord` is subscribed directly to the ham.7 state machine's status change event, so real transitions produce records.

**What will NOT be built:**
- Retry or alerting after a failed write: deferred to ham.13 under DEC-2026-05-14-audit-error-handling.
- Tamper-evident hashing: deferred by the 2026-05-10 decision.
- Application-layer encryption, log rotation and archival: owned by infrastructure.
- Query or reporting UI: a separate future story.

**How each AC will be verified:**

| AC | Test approach | Type |
|----|---------------|------|
| AC1 | T1: drive `pending` → `processing` through the real state machine; assert the record, all six fields and elapsed time ≤ 1 s | integration |
| AC2 | T2: parse the written line and validate the schema; T3: pass an event with extra fields and assert they are absent | unit |
| AC3 | T4: assert the exported keys are exactly the two permitted functions | unit |
| AC4 | T5: mock `fs.appendFileSync` to throw; assert the same error object reaches the caller | unit |

**Assumptions:**
1. The ham.7 event carries `paymentRef`, both statuses, `operator` and `correlationId`.
2. System-triggered transitions supply an `operator` value. The story only defines it as the session user.
3. An event missing a required field causes a throw, not a partial record.
4. Event delivery is synchronous, so a thrown error can reach the state machine.
5. The log directory exists and is writable in both primary and DR environments.
6. Log shipping provides the 5-year retention.

**Estimated touch points:**
- **Files:** `src/payments/audit-trail.js`, the ham.7 state machine or its wiring module (path not supplied), and the ham.11 test file
- **Services:** none
- **APIs:** none

**`schemaDepends: []`**: ham.7 is a runtime event dependency. This story reads no `pipeline-state.json` fields.

---

## CONTRACT REVIEW

> ✅ **Contract review passed**: the proposed implementation aligns with all ACs.

These points do not block, but the sign-off owner should see them:

- **Transition coverage:** the story and M2 cover *every* transition, but AC1 names only `pending` → `processing`. The instructions below add a test across all ham.7 transitions.
- **Wiring:** T1's summary starts at the event, so it could pass with nothing subscribed in production. The contract therefore runs T1 through the real state machine.
- **Listener interaction:** ham.9 uses the same events. With a synchronous emitter, an audit write error could stop the webhook listener from running.
- **Strength of "immutable":** this story prevents overwriting through the module's API. It does not stop someone with filesystem access from altering the log.
- **Retention:** no test here proves the 5-year obligation. It depends entirely on infrastructure log shipping, including after a DR failover.

---

## CHECKLIST

### Hard blocks

| # | Result | Evidence |
|---|--------|----------|
| H1 | ✅ PASS | As / Want / So format; persona is the Hamilton compliance officer |
| H2 | ✅ PASS | 4 ACs in Given / When / Then |
| H3 | ✅ PASS | AC1: T1; AC2: T2, T3; AC3: T4; AC4: T5 |
| H4 | ✅ PASS | 4 specific exclusions |
| H5 | ✅ PASS | M2, audit trail completeness ≥ 99.9% |
| H6 | ✅ PASS | Complexity 1 |
| H7 | ✅ PASS | No HIGH findings |
| H8 | ✅ PASS | All ACs have full coverage; no gaps |
| H8-ext | ✅ PASS | Upstream ham.7 is listed and `schemaDepends: []` is declared; no fields to check against the schema |
| H9 | ✅ PASS | Constraints populated, including ADR-011; no Category E HIGH |
| H-E2E | ✅ PASS | No CSS-layout-dependent ACs |
| H-NFR | ✅ PASS | Feature NFR profile exists |
| H-NFR2 | ✅ PASS | AML/CFT Schedule 2, s 4(b) signed off by Priya Sharma, 2026-04-20 (DEC-2026-04-20-amlcft-scope) |
| H-NFR3 | ✅ PASS | Classification is RESTRICTED |
| H-NFR-profile | ✅ PASS | Profile is at the referenced path |
| H-GOV | ✅ PASS | Priya Sharma, Head of Platform Partnerships, 2026-04-15; non-engineering approver, so positive M1 signal |
| H-ADAPTER | ✅ PASS | No `setX()` adapter; AC3 prohibits additional exports |
| H-INF | ➖ SKIPPED | No `hasInfraTrack: true` shown |
| H-MIG | ➖ SKIPPED | No `hasMigrationTrack: true` shown |
| H-DESIGN | ➖ SKIPPED | No `hasDesignSystemTrack: true` shown |

**17 passed, 3 skipped, 0 failed.** The skips assume those flags are absent or false, because the pipeline-state entry was not supplied. If any is true, run that gate before sign-off.

### Warnings

| # | Result | Evidence |
|---|--------|----------|
| W1 | ✅ Clear | NFRs populated through the feature profile |
| W2 | ✅ Clear | Scope is Stable |
| W3 | ✅ Clear | R1 acknowledged in DEC-2026-05-14-audit-error-handling |
| W4 | ⚠️ Acknowledged | No evidence of domain expert review |
| W5 | ✅ Clear | No UNCERTAIN items |

> ⚠️ **Warning W4: Verification script reviewed by a domain expert**
> Risk if proceeding: the script could pass while missing something a compliance officer needs as AML/CFT evidence.
>
> **Option taken: 2, acknowledge and proceed**, with compliance review required before merge.

**RISK-ACCEPT to log through /decisions (not yet logged):**

```markdown
## RISK-ACCEPT: ham.11 W4, verification script not confirmed as expert-reviewed
Date: 2026-12-30
Story: ham.11
Risk: The verification script may omit evidence needed for AML/CFT compliance.
Decision: Proceed to coding without confirmed domain expert review.
Mitigation: A Hamilton compliance officer reviews the script before merge.
Source: /definition-of-ready, non-interactive run
Accepted by: [name and role, to be confirmed at sign-off]
```

### Oversight level

> 🔴 **High oversight (provisional)**: named sign-off required.

The parent epic was not included, so its level is unknown. I chose High because the story handles RESTRICTED data under a regulatory obligation. If the epic states another level, that level applies.

**Sign-off:** [name, role, date]. Priya Sharma is a suitable candidate, but her earlier approvals do not count as sign-off for this story.

### Standards injection

Story has no `domain` field: skipped silently.

---

## READY/BLOCKED

> ✅ **Definition of ready: PROCEED - Payment status change audit trail**
>
> Hard blocks: 17/17 applicable passed
> Warnings: 1 acknowledged / 0 resolved
> Oversight: High (provisional)

**Before assigning:**
1. Confirm the epic's oversight level and record the sign-off.
2. Log the W4 RISK-ACCEPT.
3. Confirm ham.7 is complete and the three track flags are absent or false.

---

## Coding Agent Instructions

**Proceed:** Yes, once the sign-off above is recorded
**Story:** ham.11, Payment status change audit trail
**Test plan:** `artefacts/2026-04-15-hamilton-dr-failover/test-plans/ham.11-test-plan.md`
**Contract:** `artefacts/2026-04-15-hamilton-dr-failover/dor/ham.11-dor-contract.md`

**Goal:** make every test in the test plan pass and satisfy all four ACs. Do not add behaviour beyond the contract.

**Before coding**
- Confirm ham.7 is complete and its event supplies every required field, including `operator` for system-triggered transitions. If not, stop and report it; do not invent placeholder values.
- Confirm this story artefact is committed (ADR-011).

**Implementation constraints**
- Create `src/payments/audit-trail.js`, exporting only `appendAuditRecord(event)` and `_getLogPath()`.
- Write with `fs.appendFileSync` to `logs/payment-audit.jsonl`, one JSON object per line.
- Select the six record fields explicitly; do not spread the event into the record.
- Throw if a required field is missing.
- Do not catch, wrap or swallow write errors.
- Add no truncate, overwrite, delete or path-setting function.
- Subscribe the writer to the ham.7 event in production code, as a separate task from the module itself.
- Do not introduce a `setX()` adapter. If one seems necessary, stop and return to /definition-of-ready.
- Do not put payment data in diagnostic logs or real payment data in fixtures.

**Tests**
- Implement T1–T5, writing each failing test first.
- Run T1 through the real state machine and production subscription.
- Add a test that every valid ham.7 transition produces exactly one record.
- Add a test that a second append leaves the first record unchanged.
- Check how an audit write error affects the ham.9 listener. If it prevents webhook dispatch, report it in the PR; do not swallow the error.
- Keep test output out of the real audit log.

**Out of scope:** encryption, querying or reporting UI, rotation or archival, record hashing, and retry or alerting logic.

**Inner loop (follow in order)**
1. /branch-setup
2. /implementation-plan
3. /subagent-execution (recommended) or /tdd per task
4. /implementation-review
5. /verify-completion
6. /branch-complete: open a **draft** PR and never mark it ready for review

Produce every inner loop artefact listed in `governance/inner-loop-artefacts.json`. Skip one only when the owner says so. The owner's say-so is required before anyone writes this line in the feature's `decisions.md`:

`Skip: <story-id> <artefact-id>, approved by <name>`

The branch complete gate refuses a story that lacks an artefact and has no such line.

**Stop and ask if** an AC is ambiguous, the ham.7 event differs from the contract, or a change is needed outside the listed touch points. Record the issue as a PR comment if a PR is open.

**Before merge:** a Hamilton compliance officer reviews the verification script (W4 mitigation).

---

## Next steps after sign-off

Run `/issue-dispatch` to create the GitHub issue, then start the inner loop. The dispatch skill adds the `Closes #[issueNumber]` line automatically. After the PR is merged, run /definition-of-done.

## Files and state to write

**Pipeline state has not been updated.**

- **DoR artefact:** save this output to `artefacts/2026-04-15-hamilton-dr-failover/dor/ham.11-dor.md`, checking it against `templates/definition-of-ready-checklist.md`, which I could not read.
- **Contract:** save the Contract Proposal to `artefacts/2026-04-15-hamilton-dr-failover/dor/ham.11-dor-contract.md`.
- **Timing record:** not captured, because no start time was available.

**Story fields for `.github/pipeline-state.json`, to apply when sign-off is recorded:**

```json
{
  "stage": "definition-of-ready",
  "dorStatus": "signed-off",
  "health": "green",
  "updatedAt": "[ISO 8601 time of write]"
}
```

**Feature-level `guardrails[]` entries, to merge by `id`:**

```json
[
  { "id": "ADR-011", "category": "adr", "label": "Artefact-first", "status": "met", "assessedBy": "/definition-of-ready", "assessedAt": "[now]" },
  { "id": "NFR-audit-append-latency", "category": "nfr", "label": "Audit record append within 1 second", "status": "not-assessed", "assessedBy": "/definition-of-ready", "assessedAt": "[now]" },
  { "id": "NFR-amlcft-retention", "category": "nfr", "label": "AML/CFT 5-year record retention", "status": "not-assessed", "assessedBy": "/definition-of-ready", "assessedAt": "[now]" },
  { "id": "NFR-audit-append-only", "category": "nfr", "label": "Audit log append-only, no delete or overwrite path", "status": "not-assessed", "assessedBy": "/definition-of-ready", "assessedAt": "[now]" }
]
```

The NFR entries are `not-assessed` because no implementation exists yet to measure. ADR-011 is `met` for the H9 check only; the artefact must still be committed before merge.

**Entry for `workspace/capture-log.md`:**

```markdown
- 2026-12-30 | ham.11 | source: agent-auto | AC1 names one transition while M2 requires all; T1 may not prove production wiring; 5-year retention relies on infrastructure with no verifying test in this story; an audit write error may affect the ham.9 listener.
```