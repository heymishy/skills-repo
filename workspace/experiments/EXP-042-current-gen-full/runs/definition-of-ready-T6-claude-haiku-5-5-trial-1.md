# Definition of Ready: ham.14, Scheduled compliance report export

**Result: BLOCKED.** 2 hard blocks fail (H6, H8-ext) and contract review fails on one AC (AC1 scheduling).

**Entry conditions:**
- Story artefact: present.
- Review: PASS (0 HIGH, 0 MEDIUM, 1 LOW).
- Test plan: present (extract).
- Verification script: not supplied. Assumed to exist and pass, per the run instructions.

**Run limits:** I have no file-read or file-write tools in this run. I could not read `pipeline-state.schema.json`, `pipeline-state.json`, or the NFR profile directly, so I worked from the extracts provided. I also could not save the DoR artefact, the contract file, the pipeline-state update, the timing record, or the capture log. The intended content for each is at the end of this output.

---

## Step 2: Contract Proposal

> **Contract Proposal: Scheduled compliance report export (ham.14)**
>
> **What will be built:**
> - `src/compliance/report-exporter.js`: exports a function that reads aggregated daily indicators (transaction volume, flagged-transaction count, AML screening hit rate) from the ham.5 aggregated data store for a rolling 90-day window.
> - CSV writer producing header `date,metric_name,value` with one row per indicator per day. Numeric values are written as plain integers or fixed-decimal strings.
> - Path resolver reading `process.env.COMPLIANCE_EXPORT_PATH`. It rejects traversal outside the configured export root, logs an error, and writes nothing.
> - Timeout wrapper: 30-second data-store connection timeout. On timeout, the job writes the structured stderr entry `{ error: 'data_store_unavailable', jobDate, retryable: true }` and exits non-zero.
> - Scheduler registration for a 06:00 New Zealand local-time daily run. The exact scheduler file is not yet identified (see touch points).
>
> **What will NOT be built:**
> - Individual transaction-level exports. Out of scope per discovery; handled by the Data Rights Platform.
> - GDPR Article 15 data subject access requests. Out of scope per discovery; Data Rights Platform.
> - On-demand or user-triggered exports. Scheduled daily only for MVP.
> - Email delivery. Network drive only for MVP.
>
> **How each AC will be verified:**
>
> | AC | Test approach | Type |
> |----|---------------|------|
> | AC1: scheduled 06:00 run writes CSV with headers and 90-day rows | UNIT-1 (CSV format and row count). **No test verifies the 06:00 schedule trigger.** | unit |
> | AC2: no scientific notation | UNIT-2 | unit |
> | AC3: path traversal rejected, no file written outside root | UNIT-3 (non-zero exit and no file outside root) | unit |
> | AC4: 30s timeout, non-zero exit, structured stderr | UNIT-4 (mocked timeout; asserts exit code and stderr) | unit |
> | AC5: 9,000 rows complete in ≤60s | PERF-1 (tagged `@slow`, excluded from default CI) | integration / perf |
>
> **Assumptions:**
> - The ham.5 data store exposes aggregated daily rows keyed by date and metric name. No individual transaction rows are returned.
> - "06:00 NZST" is interpreted as 06:00 wall-clock in Pacific/Auckland, so it follows daylight saving. NZST is UTC+12, but on 2026-12-30 New Zealand is on NZDT (UTC+13). The author must confirm this interpretation.
> - The 30-second timeout is a configurable connection timeout in the exporter, not a property of the mock in UNIT-4.
> - The 9,000-row NFR is a ceiling. The story's three indicators over 90 days produce about 270 rows.
> - Discovery's Out-of-Scope section and the NFR profile's compliance-scope sign-off hold as stated.
>
> **Estimated touch points:**
> - Files: `src/compliance/report-exporter.js`, scheduler config (file to be confirmed), test files for UNIT-1 to UNIT-4 and PERF-1
> - Services: ham.5 aggregated data store (read-only)
> - APIs: none external. Output is a filesystem write to the network share.

---

## Step 3: Contract Review

❌ **Contract mismatch: hard block**
- **AC:** AC1, "Given the scheduled export job runs at 06:00 NZST…"
- **Proposed approach:** UNIT-1 tests CSV format and row count only.
- **Issue:** No test verifies that the job is registered and fires at 06:00 Pacific/Auckland. The schedule half of AC1 is unverified.
- **Fix:** Add a test that asserts the scheduler registration and trigger time, and confirm the timezone interpretation.

Notes that are not hard blocks:
- **AC4:** UNIT-4 mocks the timeout, so it does not assert the 30-second bound. Recommend asserting that the timeout value is 30 seconds.
- **AC5:** PERF-1 is `@slow` and excluded from default CI. The NFR is therefore not enforced on every build. This is a verification-strength concern, not a contract mismatch. It is recorded here and not as a warning.

**Contract review: FAILED** (1 hard block).

---

## Step 4: Hard blocks

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| H1 | As/Want/So with named persona | ✅ PASS | "Hamilton compliance officer" |
| H2 | ≥3 ACs in Given/When/Then | ✅ PASS | 5 ACs, all GWT |
| H3 | Every AC has a test | ✅ PASS | AC1→UNIT-1, AC2→UNIT-2, AC3→UNIT-3, AC4→UNIT-4, AC5→PERF-1 (see contract mismatch for AC1 schedule) |
| H4 | Out-of-scope populated | ✅ PASS | Four items listed |
| H5 | Benefit linkage names a metric | ✅ PASS | M1 named |
| H6 | Complexity rated | ❌ **FAIL** | No complexity field appears in the story artefact |
| H7 | No unresolved HIGH review findings | ✅ PASS | 0 HIGH |
| H8 | Test plan has no uncovered ACs | ✅ PASS | All ACs mapped; see contract mismatch for the AC1 schedule gap |
| H8-ext | `schemaDepends` declared for upstream dependency | ❌ **FAIL** | Upstream ham.5 is listed, but no `schemaDepends` declaration exists. I could not check any field against `pipeline-state.schema.json`. The data-store fields (date, metric_name, value) may not belong in that schema at all, so the author should confirm which schema the declaration targets. |
| H9 | Architecture Constraints populated; no Category E HIGH | ✅ PASS | Populated; references Guardrails §4 for path protection |
| H-E2E | CSS-layout-dependent ACs | ✅ N/A | No CSS-layout ACs |
| H-NFR | NFR profile exists or NFRs: None | ✅ PASS | Profile at the feature path, per extract |
| H-NFR2 | Compliance NFR has human sign-off | ✅ PASS | NFR-compliance-scope: Sarah Chen, 2026-05-02. Clauses named: PCI DSS, GDPR Art. 15/17. |
| H-NFR3 | Data classification not blank | ✅ PASS | INTERNAL |
| H-NFR-profile | Profile exists when NFRs declared | ✅ PASS | Profile present |
| H-GOV | Approved By has a named entry | ✅ PASS (with M1 signal) | Two named entries: Sarah Chen (Head of Platform Engineering), Marcus Webb (CTO). **M1 signal:** neither is clearly non-engineering. A product owner or business stakeholder sign-off is absent. This passes on presence, per ADR-017, but the governance quality is weak. |
| H-ADAPTER | Injectable adapters need wiring AC | ✅ N/A | No `setX()` adapters introduced |
| H-INF | Infra-plan gate | ✅ N/A | `hasInfraTrack` not evidenced; pipeline-state not supplied |
| H-MIG | Migration-review gate | ✅ N/A | No migration in scope |
| H-DESIGN | Design-token gate | ✅ N/A | No design track |

**Hard blocks: 2 failed (H6, H8-ext), plus 1 contract-review failure.**

> ❌ **BLOCKED: 3 failures**
>
> - **H6 Complexity not rated:** add a complexity rating (e.g. S/M/L) to the story.
> - **H8-ext Schema dependency not declared:** add `schemaDepends: [...]` to the DoR contract listing the fields read from ham.5. Confirm the target schema, then verify each field against it. I could not run that check here.
> - **Contract mismatch on AC1:** add a test that verifies the 06:00 schedule registration and trigger, and confirm the Pacific/Auckland timezone.
>
> Resolve these and re-run /definition-of-ready.

---

## Step 5: Warnings

| # | Check | Status |
|---|-------|--------|
| W1 | NFRs populated | ✅ Resolved |
| W2 | Scope stability declared | ⚠️ **Not evidenced.** The story has no scope-stability statement. |
| W3 | MEDIUM findings acknowledged | ✅ None |
| W4 | Verification script reviewed by domain expert | ⚠️ **Not evidenced.** The script was not supplied, and no domain-expert review is recorded. |
| W5 | UNCERTAIN items in gap table | ✅ None shown. No gap table was supplied. |

**Recommended handling (option 2, acknowledge and log):** W2 and W4 are acknowledged as RISK-ACCEPT for this run. I cannot invoke /decisions from this run, so these must be logged as:
- `RISK-ACCEPT ham.14 W2: scope stability not declared in story`
- `RISK-ACCEPT ham.14 W4: verification script domain-expert review not evidenced`

Log them before the story is re-run.

---

## Step 6: Oversight level

Oversight is set on the parent epic, which was not supplied. I have taken **High** as the recommended level. The story exports compliance data to the second-line risk team, and the M1 signal shows no clearly non-engineering approver.

> 🔴 **High oversight:** named sign-off required before assignment.
> Recommended sign-off: a product owner or compliance stakeholder, not an engineering approver. Record name and date in the DoR artefact.

---

## Step 7: Coding Agent Instructions

**Withheld.** Hard blocks failed, so no instructions block is issued. Do not assign ham.14 to the coding agent until the three failures above are resolved and a DoR re-run passes.

---

## Step 8: State update (not executed: no file-write tools in this run)

**`.github/pipeline-state.json` (project repo), intended values for ham.14:**
```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H6 complexity not rated; H8-ext schemaDepends not declared; AC1 schedule not covered by a test",
  "updatedAt": "<now>"
}
```

**Guardrails:**
- H9 passed. Guardrails referenced in Architecture Constraints (§4 path protection): `status: "met"`, `assessedBy: "/definition-of-ready"`.
- H-NFR: NFR items written as `category: "nfr"` with `status: "met"`, `assessedBy: "/definition-of-ready"`, `assessedAt: "<now>"`.

**Timing:** `appendTimingRecord({skill: "definition-of-ready", featureSlug: "hamilton-compliance-dashboard", storySlug: "ham-14-scheduled-compliance-report-export", stage: "definition-of-ready", startedAt: "<start>"})`. Not written in this run.

**Artefacts to save once file tools are available:**
- `artefacts/2026-05-01-hamilton-compliance-dashboard/dor/ham-14-dor.md` (this checklist, status BLOCKED)
- `artefacts/2026-05-01-hamilton-compliance-dashboard/dor/ham-14-dor-contract.md` (the Contract Proposal in Step 2, marked unapproved)

**Capture log (`workspace/capture-log.md`, source: agent-auto):**
- Blocker: complexity field missing from story.
- Blocker: schema dependency not declared despite ham.5 upstream.
- Ambiguity: AC1 "NZST" versus NZDT on the run date.
- Coverage gap: no test for the AC1 schedule trigger.
- Verification concern: AC5 PERF-1 excluded from default CI.
- Governance signal: no non-engineering approver in discovery `Approved By`.