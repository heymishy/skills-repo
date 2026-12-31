# Definition of Ready: ham.14, Scheduled compliance report export

**❌ BLOCKED on H6: the story has no complexity rating.** Add it and re-run. No coding agent instructions are issued until then.

**Story loaded:** Scheduled compliance report export
**Review:** PASS, 2026-05-03 (0 HIGH, 0 MEDIUM, 1 LOW)
**Test plan:** 5 tests covering 5 ACs
**Verification script:** not included, assumed to exist and to have passed

I proceeded without waiting for the "go" confirmation.

## 1. Contract Proposal

**What will be built**
- `src/compliance/report-exporter.js`, which:
  - reads the three indicators (transaction volume, flagged-transaction count, AML screening hit rate) from the ham.5 aggregated data store for the preceding 90 days
  - writes a `date,metric_name,value` CSV with plain integer or fixed-decimal values
  - validates `COMPLIANCE_EXPORT_PATH` against an allowed export root before writing
  - times out after 30 seconds if the data store is unreachable, writes the structured error to `stderr` and exits non-zero
- A daily trigger at 06:00 New Zealand time, using whatever scheduler the repository already has.

**What will NOT be built**
- Transaction-level exports or Article 15 requests (Data Rights Platform)
- On-demand or real-time export
- Email delivery

**How each AC will be verified**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: CSV written with 90 days of data | UNIT-1: headers and rows | unit |
| AC2: no scientific notation | UNIT-2, plus Excel check in the verification script | unit / manual |
| AC3: traversal rejected | UNIT-3: non-zero exit, nothing written outside the root | unit |
| AC4: data store timeout | UNIT-4: mocked timeout, exit code and `stderr` | unit |
| AC5: within 60 seconds | PERF-1, run with `npm test -- --include-slow` | performance |

**Assumptions**
- "06:00 NZST" means 06:00 local time (`Pacific/Auckland`). Read literally as UTC+12, the job would run at 07:00 during daylight saving.
- The allowed export root is defined separately from the configured output path. The story does not say where.
- The network share is mounted and writable by the job.
- No new injectable adapters are introduced.

**schemaDepends:** `[]`. The ham.5 dependency is on its data store, and I found no `pipeline-state.json` field that this story consumes.

**Estimated touch points**
- **Files:** `src/compliance/report-exporter.js`, its tests, and scheduler configuration (location unknown)
- **Services:** ham.5 data store, network share
- **APIs:** no external APIs

## 2. Contract Review

✅ **Passed.** No mismatch between the proposal and the ACs. The test gaps are listed under "Also fix" below.

## 3. Checklist

| Check | Result | Basis |
|---|---|---|
| H1 User story format | PASS | Named persona: Hamilton compliance officer |
| H2 At least 3 Given/When/Then ACs | PASS | 5 ACs |
| H3 Every AC has a test | PASS | UNIT-1 to 4, PERF-1 |
| H4 Out-of-scope populated | PASS | 4 items |
| H5 Named metric | PASS | M1 |
| **H6 Complexity rated** | **FAIL** | **No complexity field in the story** |
| H7 No HIGH findings | PASS | 0 HIGH |
| H8 No uncovered ACs | PASS | All 5 mapped |
| H8-ext Schema dependencies | PASS | Declared as empty, so no fields to check |
| H9 Architecture Constraints | PASS | Populated, no Category E HIGH |
| H-E2E | PASS | No layout-dependent ACs |
| H-NFR / H-NFR-profile | PASS | Profile referenced and supplied |
| H-NFR2 Compliance sign-off | PASS | Sarah Chen, 2026-05-02 |
| H-NFR3 Data classification | PASS | INTERNAL |
| H-GOV Approval | PASS, role unverified | See note |
| H-ADAPTER | PASS | No adapters introduced |
| H-INF / H-MIG / H-DESIGN | SKIPPED | Assumes no track flags are set (pipeline state not supplied) |

**H-GOV note:** the approvers are the Head of Platform Engineering and the CTO. I did not treat the CTO as an engineer-only role, so the check passes. Neither is clearly a business or compliance approver, so I recommend adding one for a compliance feature.

## 4. Verdict

> ❌ **BLOCKED: 1 hard block failed**
>
> **H6 Complexity is rated:** the story has no rating.
> **Fix:** add a `Complexity` field to the story. I suggest 2 on your rating scale, given the path security, scheduling and network share, but the author should decide.

### Also fix in the same pass
The warnings step was not formally run because of the block. These are what I found:

1. **W2, scope stability:** not declared. My recommended option is to resolve it now by adding the field.
2. **Scheduling is untested:** no AC or test proves the job is actually registered to run daily. The exporter could pass all five tests and never run. Add an AC and a test, including daylight saving.
3. **AC3 allowed root is undefined:** `COMPLIANCE_EXPORT_PATH` is the output path, so it can't also be the boundary it is checked against. Name the root or the setting that defines it.
4. **AC4 test detail:** make sure UNIT-4 asserts the 30-second limit and all three error fields, not only that something reaches `stderr`.
5. **AC5 row count:** three indicators over 90 days gives about 270 output rows. State whether "9,000 rows" means source rows, so PERF-1 loads the right thing.
6. **PERF-1 is outside default CI:** `npm test -- --include-slow` needs to be run before release.
7. **ham.5 completion:** the story requires it, and nothing supplied confirms it.

## 5. Coding Agent Instructions

**Not issued.** Do not assign ham.14 yet. The oversight level also needs to be read from the parent epic, which wasn't supplied.

## State update (not written)

I have no file tools, so **pipeline state has not been updated**, and no DoR artefacts or timing record have been saved. Apply this to ham.14 in `.github/pipeline-state.json`:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H6: story has no complexity rating",
  "updatedAt": "<time of write>"
}
```

Merge these into the feature's `guardrails[]`. The performance NFR is `not-assessed` because nothing has been built or measured. The H9 entry for Architecture Guardrails §4 needs its real ID, which I don't have.

```json
[
  { "id": "NFR-export-duration", "category": "nfr", "label": "Export completes within 60 seconds", "status": "not-assessed", "assessedBy": "/definition-of-ready", "assessedAt": "<time of write>" },
  { "id": "NFR-compliance-scope", "category": "nfr", "label": "No cardholder or personal data in export", "status": "met", "assessedBy": "/definition-of-ready", "assessedAt": "<time of write>" }
]
```

For `workspace/capture-log.md` (source: agent-auto): "ham.14 DoR blocked on H6. Schedule test, AC3 allowed root and the meaning of the 9,000-row figure are open."

**Next step:** add the complexity rating (and preferably fix items 1–3), then re-run /definition-of-ready.