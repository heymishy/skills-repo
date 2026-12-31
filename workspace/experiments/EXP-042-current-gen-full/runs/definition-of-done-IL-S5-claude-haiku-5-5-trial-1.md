# Definition of Done: crm.4, Enforce transcript PII retention policy

**Verdict: COMPLETE WITH DEVIATIONS ✅**

Eval mode: no artefacts saved and no pipeline state written. I have no tools in this run, so I could not run `gh`, `npm test`, or `scripts/check-source-issue-closure.js`. The merge status and test results below come from the operator's bundle.

**Entry conditions (from bundle):** PR #221 merged per operator. Test plan and DoR summary present. Story artefact present.

## AC coverage

| AC | Description | Tests | Result | Verification strength |
|----|-------------|-------|--------|-----------------------|
| AC1 | PII fields redacted to `[REDACTED]` for records >90 days; non-PII preserved | T1, T2, T3 | ✅ | `unit` |
| AC2 | Records >365 days purged entirely | T4, T5 | ✅ | `unit` |
| AC3 | Audit entry per acted-upon record: `recordId`, `action`, `timestamp`, `triggerAgeDays` | T6, T7, T8 | ✅ | `unit` |

The verification-strength tag is `unit` because the tests use `createdAt` date fixtures. The bundle does not say whether `transcript-store` or `retention-audit-store` is real or mocked. If the real stores are used, the tag can be raised to `integration-real-code`. No AC claims a real-world effect outside the codebase, so the live-verification gate does not apply.

## Out-of-scope check

No deviations. The bundle confirms no consent workflow, no Cosmos DB migration, no attachment redaction, no CRM adapter changes, and no configurable thresholds. Scheduling (crm.5) is not included.

## Test plan coverage

All 8 planned tests (T1–T8) are implemented and passing: `Tests: 8 passed, 8 total`. No test gaps.

Layout gap audit: no `CSS-layout-dependent` gaps in the plan. Not applicable.

UI-evidence gate: N/A, no browser-observable ACs.

## NFR check

**NFR-1 (Privacy Act 2020): ⚠️ partially evidenced**

- Technical thresholds: evidenced. T1 and T3 cover the 90-day redaction boundary (pass at 90, untouched at 89). T4 and T5 cover the 365-day purge boundary (purged at 365, survives at 364). The constants are compiled in per C4 (PIA-2026-14), and S4 confirms no override parameter exists.
- Compliance sign-off: **not evidenced.** The bundle cites PIA-2026-14 but does not show a sign-off or confirmation that the Privacy Act 2020 obligations were reviewed. The NFR check states "Evidence present", which covers only the technical thresholds.

**Recommended option (taken, since no reply is possible):** record the sign-off gap as a follow-up action rather than blocking the verdict. The technical evidence is complete, so the gap is documentary.

## Metric signal

No metric context was included in the bundle, so I cannot assess the feature's metrics or record a signal. This needs to be provided before metric status can be recorded.

## Source issue closure

Not checked (no tool access in this run). The operator should run `node scripts/check-source-issue-closure.js` to confirm whether the source issue for crm.4 was closed by PR #221.

## Deviations and follow-up actions

1. **Compliance sign-off for NFR-1 is not documented.** Obtain or link the PIA-2026-14 sign-off for the Privacy Act 2020 obligations and add it to the NFR profile. If sign-off is not required, record that in `decisions.md`.
2. **Verification strength of AC1–AC3.** Confirm whether the tests run against the real `transcript-store` and `retention-audit-store`. If they do, record `integration-real-code` for each AC.
3. **Metric context missing.** Supply the feature's metric definitions so the metric signal can be captured for crm.4.
4. **Source issue status unchecked.** Run the closure check script and close the source issue if it is still open.

## Completion summary

> **Definition of done: COMPLETE WITH DEVIATIONS ✅**
>
> ACs satisfied: 3/3
> Deviations: 1 documentary gap (NFR-1 compliance sign-off not evidenced)
> Test gaps: None (8/8 planned tests implemented and passing)
> Verification strength: 3 unit (AC1–AC3). Possibly `integration-real-code`, pending confirmation of the store setup.
> UI-evidence gate: N/A, no browser-observable ACs
> Layout gap audit: N/A, no CSS-layout-dependent gaps
>
> Follow-up actions:
> 1. Document the PIA-2026-14 / Privacy Act 2020 compliance sign-off
> 2. Confirm whether tests use real or mocked stores
> 3. Provide metric context for the metric signal
> 4. Run the source-issue closure check