# Definition of Ready: ham.14, Scheduled compliance report export

**Verdict: PROCEED on hard blocks, but do not assign to the coding agent yet.** The epic is High oversight, so a named human sign-off is still needed.

**Story loaded:** Scheduled compliance report export
**Review:** PASS, 2026-05-03 (0 HIGH, 0 MEDIUM, 1 LOW)
**Test plan:** 5 tests covering 5 ACs
**Verification script:** 5 scenarios

I took "go" at Step 1.

---

## Contract Proposal

**What will be built**
- A new module, `src/compliance/report-exporter.js`, that:
  - reads daily aggregates (transaction volumes, flagged-transaction counts, AML screening hit rate) from the ham.5 data store, with a 30-second connection timeout
  - writes a CSV with headers `date,metric_name,value`, one row per indicator per day for the preceding 90 days
  - formats numbers as plain integers or fixed-decimal strings
  - validates `COMPLIANCE_EXPORT_PATH` before writing
  - on data store failure, writes the structured error to `stderr` and exits non-zero
- A daily 06:00 schedule registration that runs the module.

**What will NOT be built**
- Transaction-level exports or GDPR Article 15 requests (Data Rights Platform)
- On-demand or real-time export
- Email delivery
- Calls to external APIs

**How each AC will be verified**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: CSV written, 90-day window | UNIT-1: headers and rows; verification scenario 1 | unit / manual |
| AC2: no scientific notation | UNIT-2: very large and very small values | unit |
| AC3: traversal rejected | UNIT-3: non-zero exit, nothing written outside the root; add a log assertion | unit |
| AC4: data store timeout | UNIT-4: mocked timeout; exit code and `stderr` payload | unit |
| AC5: ≤ 60 s | PERF-1 with 9,000 rows, run with `--include-slow` | performance |

**Assumptions** (please confirm these at sign-off)
1. **Run time:** "06:00 NZST" means 06:00 New Zealand local time (`Pacific/Auckland`). Read literally, NZST is UTC+12, which is 07:00 local during daylight saving.
2. **Path:** `COMPLIANCE_EXPORT_PATH` is an absolute directory on a mounted share, and each run writes a dated file into it.
3. **Traversal:** relative paths and `..` segments are rejected, and the resolved output file must stay inside the directory. If Architecture Guardrails §4 requires a fixed allowed root, §4 takes precedence.
4. **Window:** the 90 days end yesterday and exclude the run date.
5. **Missing data:** how to show a day with no data comes from ham.5's semantics. A missing value must not be silently written as zero.

**Estimated touch points**
- **Files:** `src/compliance/report-exporter.js`, its tests, the scheduler registration, environment config documentation
- **Services:** ham.5 aggregated data store, compliance network share
- **APIs:** none external

`schemaDepends: []`

## Contract review

✅ **Contract review passed.** The proposed implementation aligns with all five ACs.

---

## Hard blocks

| Check | Result | Note |
|-------|--------|------|
| H1 User story format | PASS | Persona is the Hamilton compliance officer |
| H2 At least 3 ACs in Given/When/Then | PASS | 5 ACs |
| H3 Every AC has a test | PASS | UNIT-1 to 4, PERF-1 |
| H4 Out-of-scope populated | PASS | |
| H5 Benefit linkage names a metric | PASS | M1 |
| H6 Complexity rated | PASS | 2 |
| H7 No unresolved HIGH findings | PASS | |
| H8 No uncovered ACs | PASS | See observations on scheduling |
| H8-ext Schema dependencies | PASS | ham.5 is a runtime data dependency. No `pipeline-state` fields are relied on, so none need checking |
| H9 Architecture constraints | PASS | Populated, no Category E HIGH findings |
| H-E2E | PASS | No CSS-layout-dependent ACs |
| H-NFR NFR profile exists | PASS | |
| H-NFR2 Compliance sign-off | PASS | Sarah Chen, 2026-05-02 |
| H-NFR3 Data classification | PASS | INTERNAL |
| H-NFR-profile | PASS | |
| H-GOV Governance approval | PASS | See M1 signal below |
| H-ADAPTER | PASS | No `setX()` adapters introduced |
| H-INF, H-MIG, H-DESIGN | SKIPPED | I assumed no infra, migration or design track flags are set |

**17 of 17 applicable hard blocks passed.**

**H-GOV M1 signal (role unverified):** the approvers are Sarah Chen (Head of Platform Engineering) and Marcus Webb (CTO). Neither is clearly a non-engineering approver. I passed this because a CTO is an executive role rather than a plainly engineering one. If your governance counts CTO as engineering, H-GOV fails and a non-engineering approver must be added to discovery.

## Warnings

W1 to W5 are all clear, so there is nothing to acknowledge or log.

## Observations (non-blocking)

- **Scheduling is untested.** No listed test checks the 06:00 trigger. I have added that test to the instructions below.
- **AC5 is not checked in default CI.** PERF-1 must be run before release.
- **The verification script is thin.** The extract only says to set up, perform and confirm each AC. Concrete steps would help, especially for opening the file in Excel (AC2) and simulating an outage (AC4).

## Oversight: High 🔴

**Sign-off is pending.** I can't supply it. Record it in the DoR artefact before assigning:

> Signed off by: ______ Role: ______ Date: ______

A compliance or second-line risk lead would be a good choice, and would also address the H-GOV role question.

---

## Coding Agent Instructions

**Story:** ham.14, Scheduled compliance report export

**Before starting**
- Confirm the High oversight sign-off is recorded.
- Confirm ham.5 is complete.
- Read Architecture Guardrails §4.

**Build**
- Implement the Contract Proposal above in `src/compliance/report-exporter.js`, plus the schedule registration.
- Make the planned failing tests pass.

**Constraints**
- Export aggregate, anonymised data only. No transaction-level, personal or cardholder data. Select only the fields needed.
- Call no external APIs.
- Validate the path before any write, including symlink resolution.
- A rejected path must log an error, exit non-zero and write nothing.
- On timeout after 30 seconds, write `{ error: 'data_store_unavailable', jobDate: ISO8601, retryable: true }` to `stderr` and exit non-zero.
- Do not add on-demand triggers or email delivery.
- If an assumption above proves wrong, or `setX()` adapters or a schema change become necessary, stop and raise it.

**Additional tests**
- The schedule fires at 06:00 `Pacific/Auckland`, on both sides of a daylight saving change.
- AC3 asserts the log error content (review LOW-1).

**Verification**
- Run `npm test`, then `npm test -- --include-slow` to execute PERF-1.
- Walk through all five verification scenarios.

**Inner loop, in this order**
1. `/branch-setup`
2. `/implementation-plan`
3. `/subagent-execution` or `/tdd`
4. `/implementation-review`
5. `/verify-completion`
6. `/branch-complete` (open a draft PR and never mark it ready for review)

Produce every artefact listed in `governance/inner-loop-artefacts.json` before `/branch-complete`. Skip one only when the owner says so. Only then may anyone add this line to the feature's `decisions.md`:

`Skip: ham.14 <artefact-id>, approved by <name>`

The branch complete gate refuses a story that lacks an artefact and has no such line.

---

## Files and pipeline state

**Nothing has been saved and pipeline state has not been updated**, because I have no file tools in this session. No timing record was written either.

- Save this output to `artefacts/2026-05-01-hamilton-compliance-dashboard/dor/[story-slug]-dor.md`.
- Save the Contract Proposal section to `[story-slug]-dor-contract.md` in the same folder.
- **After the sign-off is recorded,** set these on ham.14 in `.github/pipeline-state.json`: `stage: "definition-of-ready"`, `dorStatus: "signed-off"`, `health: "green"`, `updatedAt: <time of sign-off>`.
- Also merge the H9 and NFR results into `guardrails[]`. The export-time NFR should be `not-assessed` until PERF-1 has run.

**Next steps:** obtain the sign-off, confirm assumptions 1 to 3, then run `/issue-dispatch` or start the inner loop. After the PR merges, run `/definition-of-done`.