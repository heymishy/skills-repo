# Definition of Done: crm.4, Enforce transcript PII retention policy

**PR:** #221 (merged, per operator; merge date not supplied)
**Assessed:** 2026-12-30
**Mode:** inline artefacts, single pass. No files were saved and `pipeline-state.json` was not updated. I did not run tests or inspect code; the evidence below is what you supplied.

## Verdict: COMPLETE WITH DEVIATIONS

All three ACs are covered and the tests pass. One boundary deviation needs resolving: the ACs say **more than** 90 and 365 days, but the tests show action **at** 90 and 365 days.

## AC coverage

| AC | Result | Evidence | Verification strength | Deviation |
|----|--------|----------|----------------------|-----------|
| AC1: redact PII, preserve non-PII | ✅ | T1, T2, T3; S1 | `unit` | D1: redacts at exactly 90 days |
| AC2: purge old records | ✅ | T4, T5; S2 | `unit` | D1: purges at exactly 365 days |
| AC3: audit entry per acted-upon record | ✅ | T6, T7, T8; S3 | `unit` | None |

## Deviations

**D1: Threshold boundary is inclusive in the code, exclusive in the AC wording.**
- AC1 and AC2 say `> 90` and `> 365`. T1 and T4 show that records aged 90 and 365 days are redacted and purged.
- NFR-1 ("exactly 90 / 365 days", with 89/90 and 364/365 boundary tests) suggests the inclusive behaviour is intended.
- The effect is that action happens at the boundary day. This matters most for purge, which is irreversible.
- **Recommended:** confirm the inclusive reading with the privacy owner against PIA-2026-14, then amend the ACs to `≥`. If the exclusive reading is correct, change the code and T1 and T4 instead.

## Out-of-scope check

✅ No violations. The diff summary shows no consent workflow, attachment redaction, Cosmos DB migration or configurable thresholds. No CRM adapter changes or scheduling wiring were included.

## Test plan coverage

✅ 8 of 8 planned tests are implemented and reported passing (`npm test`). No test gaps and no CSS-layout-dependent gaps.

## NFR check

| NFR | Result | Evidence |
|-----|--------|----------|
| NFR-1 (Privacy Act 2020) thresholds | ✅ Evidenced, subject to D1 | T1/T3 cover 89/90 days, T4/T5 cover 364/365 days. S4 confirms the thresholds are fixed constants with no override. |

## Metric signal

Not assessed. No metric context was supplied, so I have recorded no signal and registered no deferral.

## Source issue closure

Not checked. No source issue was supplied.

## Follow-up actions

1. **Resolve D1** (AC wording or code).
2. **Confirm the policy actually runs.** Scheduling is left to crm.5, and nothing supplied shows `runRetentionJob()` being called in any environment. Don't report the retention policy as enforced until it is scheduled and observed running.
3. **Check audit log durability.** `retention-audit-store` is in memory, so entries would be lost on restart. AC3 is met as written, but this is unlikely to be enough as a compliance record.
4. **Check repeat runs.** The job processes all records, and no listed test runs it twice. Confirm that already-redacted records don't get a duplicate audit entry on each run.

## Summary

- **ACs satisfied:** 3/3
- **Deviations:** 1 (D1, affecting AC1 and AC2)
- **Test gaps:** none in the planned tests
- **Verification strength:** 3 unit, 0 integration-real-code, 0 live-verified, 0 production-observed
- **UI-evidence gate:** N/A, no browser-observable ACs

If this were written to pipeline state, the deviation would mean `releaseReady: false` and `health: "amber"`. I recommend resolving D1 and the crm.5 dependency before `/release`. If crm.4 is the last story in the feature to reach DoD, run `/trace` first.