# Definition of Done: crm.4, Enforce transcript PII retention policy

**PR:** #221, merged (merge date not supplied)
**Checked:** 2026-12-31
**Mode:** Inline artefacts. Nothing was saved, no pipeline state was updated and no commands were run. Test results are as reported in your bundle.

## Verdict: COMPLETE WITH DEVIATIONS

All three ACs are covered by passing tests. The boundary behaviour differs from the AC wording and needs to be reconciled.

## AC coverage

| AC | Result | Evidence | Verification strength |
|----|--------|----------|----------------------|
| AC1: redact PII, preserve non-PII | ✅ with deviation D1 | T1, T2, T3, S1 | `unit` |
| AC2: purge old records | ✅ with deviation D1 | T4, T5, S2 | `unit` |
| AC3: audit entry per acted-upon record | ✅ | T6, T7, T8, S3 | `unit` |

The ✅ marks cover the job's behaviour when it is run in tests. They do not show that retention is being enforced in any live environment.

## Deviations

**D1: Boundary operator differs from the AC text**
- AC1 says records **> 90 days** old are redacted, but T1 shows a record **at 90 days** is redacted.
- AC2 says records **> 365 days** old are purged, but T4 shows a record **at 365 days** is purged.
- The implemented behaviour (90 and 365 inclusive) fits NFR-1's "exactly 90/365 days" and its 89/90 and 364/365 boundary tests.
- **Recommendation:** keep the code and amend AC1 and AC2 to "90 days or more" and "365 days or more". Have the privacy owner confirm this reading against PIA-2026-14.

## Out-of-scope check

✅ No violations. There is no consent workflow, attachment redaction, Cosmos DB migration or configurable threshold. S4 confirms the thresholds are compiled-in constants. Scheduling (crm.5) is not included.

## Test plan coverage

✅ T1–T8 are all implemented and reported passing (8/8, `npm test`). There are no test plan gaps and no CSS-layout-dependent gaps. The bundle does not say whether this run was in CI.

## NFR check

| NFR | Result | Evidence |
|-----|--------|----------|
| NFR-1: Privacy Act 2020 thresholds | ✅ Met, subject to D1 wording | T1/T3 (90/89 days), T4/T5 (365/364 days), S4 |

No other NFRs were supplied. The bundle cites PIA-2026-14 but includes no compliance sign-off record.

## Metric signal

No metric context was supplied, so no metric was assessed. For any feature metric that lists crm.4 as contributing, my recommended answer to "is measurement possible yet?" is **not yet**:

- **Signal:** `not-yet-measured`
- **Evidence note:** Retention job is delivered, but scheduling (crm.5) is not part of this PR, so no production runs are evidenced.
- **Date measured:** null

## Risks to check (not AC failures)

1. **Audit log durability:** `retention-audit-store` is in memory, so audit entries would be lost on restart. AC3 does not require persistence, but a privacy audit trail that disappears is unlikely to serve its purpose.
2. **Repeat runs:** the job processes all records, and no listed test runs it twice. Check that an already redacted record does not get a new `REDACTED` audit entry on every run.
3. **Not yet enforced:** until something schedules `runRetentionJob()`, this PR alone does not redact or purge anything automatically.

## Summary

**Definition of done: COMPLETE WITH DEVIATIONS ✅**

- **ACs satisfied:** 3/3
- **Deviations:** 1 (D1)
- **Test gaps:** none against the plan
- **Verification strength:** 3 unit, 0 integration-real-code, 0 live-verified, 0 production-observed
- **UI-evidence gate:** N/A, no browser-observable ACs
- **Source issue closure:** not checked

**Follow-up actions:**
1. Amend the AC1 and AC2 wording and get the privacy owner's confirmation (D1).
2. Confirm crm.5 will schedule the job, then verify a real run.
3. Decide on durable audit storage before relying on the log for compliance, or record a RISK-ACCEPT in `/decisions`.
4. Add a run-twice test to check for duplicate audit entries.

If this were written to pipeline state, the skill's deviation rule would give `releaseReady: false` and `health: amber`, with D1 noted as the blocker. I would resolve D1 before running `/release`.