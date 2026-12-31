# Definition of Done: crm.4 (Enforce transcript PII retention policy)

**Verdict: COMPLETE WITH DEVIATIONS ⚠️. Not release-ready.**

The retention logic works and all 8 tests pass. However, nothing shows the policy being enforced on real data:
- The job has no scheduler.
- The audit log is held in memory only.
- All test evidence is unit-level.

**PR:** #221, merged per the operator instruction (merge date not supplied)
**Mode:** inline artefacts, single pass. The Step 1 confirmation was skipped, and the DoR was not included so is assumed passed.

## AC coverage

| AC | Result | Evidence | Verification strength | Gap |
|----|--------|----------|----------------------|-----|
| AC1: PII redacted, other fields preserved | ⚠️ | T1, T2, T3, S1 | `unit` | D1, D2 |
| AC2: records purged entirely | ⚠️ | T4, T5, S2 | `unit` | D1, D2 |
| AC3: audit entry per acted-upon record | ⚠️ | T6, T7, T8, S3 | `unit` | D2, D3 |

The logic passes for all three ACs. They are marked ⚠️ because they make claims about stored data, and unit evidence alone cannot confirm those. The method used for S1–S4 was not stated, so I have not given them a higher evidence class.

**UI-evidence gate:** N/A, no browser-observable ACs.

## Deviations

**D1: Boundary wording conflicts with behaviour.**
- AC1 and AC2 say "**> 90**" and "**> 365**" days, but the code acts **at** day 90 and day 365 (T1, T4).
- This matches NFR-1's "exactly 90/365" thresholds and its 89/90 and 364/365 boundary tests, so the AC wording is probably what's wrong.
- **Option taken:** keep the code and correct the ACs to "≥", subject to privacy owner confirmation. This matters because purging is irreversible.

**D2: The policy is not shown to be operating.**
- Scheduling is deferred to crm.5, so no automatic trigger for `runRetentionJob()` ships in this PR.
- Leaving it out is not a scope breach, but records will not be redacted or purged automatically until it is wired up.
- **Option taken:** create a follow-up and block release until there is a live check.

**D3: The audit log is not durable.**
- `retention-audit-store.js` is in-memory, so entries are lost on restart.
- AC3 does not explicitly require persistence, but a lost log cannot serve as lasting evidence of redaction or purging.
- **Option taken:** create a follow-up story for durable storage. I do not recommend a RISK-ACCEPT.

## Scope check

✅ **No violations.** The PR contains no consent workflow, attachment redaction, Cosmos DB migration or configurable thresholds.

## Test plan coverage

✅ **8/8 implemented and passing** with `npm test`. No planned tests are missing, and no CSS-layout-dependent gaps are listed. The output supplied does not say whether it came from CI, so attach the CI run link.

Two behaviours are not covered by the listed tests:
- **Repeat runs:** a record aged 90–364 days could be redacted again and get a duplicate audit entry on each run.
- **Missing or invalid `createdAt`:** such records could be silently retained or wrongly purged.

Neither is a confirmed defect. Check both before scheduling goes live.

## NFR check

| NFR | Result | Evidence |
|-----|--------|----------|
| NFR-1: 90-day redaction threshold | ✅ Logic verified | T1 (day 90), T3 (day 89) |
| NFR-1: 365-day purge threshold | ✅ Logic verified | T4 (day 365), T5 (day 364) |
| Thresholds fixed (C4, PIA-2026-14) | ✅ | S4: compiled-in constants, no override |
| Privacy Act 2020 operational compliance | ⚠️ Not evidenced | D2, D3; no compliance sign-off included |

The threshold requirement is met. That should not be reported as Privacy Act compliance overall.

## Metric signal

No metric context was supplied, so I can't name a metric or confirm which ones this story contributes to.

- **Signal:** `not-yet-measured`, to apply to any linked metric
- **Evidence note:** Retention logic has merged, but scheduling is not wired up and no production run has been evidenced.
- **Date measured:** null

## Source issue closure

Not checked. No source issue was supplied, and I could not run the check here.

## Follow-up actions

| # | Action | Suggested owner | Before release? |
|---|--------|-----------------|-----------------|
| 1 | Deliver crm.5 scheduling | Engineering | Yes |
| 2 | Run the job against the real transcript store in staging; confirm redaction, purge and audit entries | Engineering / QA | Yes |
| 3 | Create a story for durable audit storage | Product / Engineering | Yes |
| 4 | Confirm "≥ 90 / ≥ 365" and correct AC1 and AC2 | Privacy owner / Product | Yes |
| 5 | Test repeat runs and invalid `createdAt` values | Engineering | Yes |
| 6 | Confirm compliance sign-off against PIA-2026-14 | Privacy owner | Yes |
| 7 | Supply metric context, any source issue, merge date and CI link | Story owner | No |

## Completion summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> **ACs satisfied:** 3/3 at logic level; 0/3 fully verified
> **Deviations:** 3 recorded
> **Test gaps:** None against the plan; 2 additional untested behaviours
> **Verification strength:** 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> **UI-evidence gate:** N/A
> **Recommended state:** `releaseReady: false`, `health: amber`

**Next step:** do not run `/release` yet. Complete follow-ups 1–6, then run `/trace` once every story in the feature is DoD-complete.

**Nothing was saved:** in inline mode, no DoD artefact, decision entry, metric deferral, timing record or pipeline state was written.