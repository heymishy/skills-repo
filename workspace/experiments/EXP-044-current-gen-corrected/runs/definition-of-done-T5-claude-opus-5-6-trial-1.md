# Definition of Done: ttp.3 AML/CFT NZ originator sanctions screening

**Verdict: COMPLETE ✅**

| Field | Value |
|---|---|
| Feature / epic | Trans-Tasman Retail Payments / Regulatory Compliance: Payments |
| PR | #311, merged 2026-06-10 |
| DoD date | 2026-12-31 |
| Test plan | `artefacts/trans-tasman-payments/test-plans/ttp.3-test-plan.md` |
| DoR | `artefacts/trans-tasman-payments/dor/ttp.3-dor.md` (PROCEED, oversight High, W1 and W2 acknowledged) |

**Entry condition:** met. The PR is merged, and the story, test plan and DoR are supplied inline.

**Basis:** I assessed the supplied artefacts. I did not inspect the code, CI run or sign-off PDF directly.

## AC Coverage

| AC | Satisfied | Evidence | Verification strength | Deviation |
|---|---|---|---|---|
| AC1: screen before routing; a match blocks and writes `BLOCKED_SANCTIONS` | ✅ | T1 and T2 pass. In staging, a listed test name was blocked before routing and the event was written. | `live-verified` | None |
| AC2: a clean originator routes with no event | ✅ | T3 passes. In staging, a clean name routed and no event was written. | `live-verified` | None |
| AC3: event contains all six required fields | ✅ | T4 passes. In staging, the event was read back from the audit log with all six fields. | `live-verified` | None |

**UI-evidence gate:** N/A. No AC describes browser-observable behaviour.

## Scope Check

**No scope violations found.** The PR's listed changes are limited to the screening service, router gate, tests and sign-off document. None of these touches the story's out-of-scope items:

- AUSTRAC originator information (ttp.7)
- Threshold reporting (ttp.4)
- Beneficiary screening (AU counterpart)
- DIA registration (`ttp-go-live-gate`)
- SWIFT correspondent bank notification (ttp.6)
- OFAC and EU lists

## Test Plan Coverage

| Test | Covers | Implemented | Passing |
|---|---|---|---|
| T1: match blocks payment and writes event | AC1 | ✅ | ✅ |
| T2: match fires before routing authorisation | AC1 | ✅ | ✅ |
| T3: clean originator routes without event | AC2 | ✅ | ✅ |
| T4: event contains all required fields | AC3 | ✅ | ✅ |

- **Result:** 4/4 pass, as reported in the PR description.
- **Test gaps:** none.
- **CSS-layout-dependent gaps:** none, so no RISK-ACCEPT was needed.

## NFR Check

| NFR-1 obligation (Compliance) | Status | Evidence |
|---|---|---|
| Originators screened before authorisation | ✅ Met | T1, T2 and the staging check; screening is wired into the router as a pre-authorisation gate |
| Sanctions list version recorded per event | ✅ Met | T4, the staging read-back and the AML sign-off |
| Compliance sign-off before live processing | ✅ Met | Sarah Chen (AML Lead), 2026-05-28: "Meets RBNZ AML/CFT Act 2009 S44 obligations... Approved for live processing." Attached as `docs/compliance/ttp.3-aml-signoff.pdf` |

The sign-off predates the merge by 13 days. See follow-up 1.

## Metric Signal

**M4: Trans-Tasman payment channel adoption (monthly eligible payment volume)**

- **Measurement possible yet:** not yet
- **Signal:** `not-yet-measured`
- **Evidence note:** The feature is not yet in production. ttp.3 is a compliance prerequisite for live processing, and M4 measurement begins at the first live customer payment.
- **Date measured:** null

## Source Issue Closure

Not checked. The story bundle lists no source issue.

## Deviations

None.

## Follow-up Actions

None of these blocks this DoD.

| # | Action | Owner | When |
|---|---|---|---|
| 1 | Confirm the screening code did not change between the 2026-05-28 sign-off and the 2026-06-10 merge. If it did, get the sign-off reconfirmed. | Tech lead / AML Lead | Before live processing |
| 2 | Confirm where the tech lead sign-off required by the DoR is recorded. The PR description shows only the AML sign-off. | Tech lead | Before live processing |
| 3 | Check the "S44" citation. My recollection is that section 44 of the Act concerns protections for people reporting suspicious activity, not sanctions screening. If the reference is wrong, correct it in the story, NFR and sign-off. | AML Lead | Before live processing |
| 4 | Confirm how the sanctions list is kept current. Recording the version shows which list was used, not that it was the latest. | AML Lead / engineering | Before live processing |
| 5 | Confirm the behaviour when the screening service times out or is unavailable. No AC or test covers it; if payments could route unscreened, raise a follow-up story. | Engineering | Before live processing |
| 6 | Align the tracking references. The PR places correspondent bank notification in `ttp-go-live-gate`, while the story places it in ttp.6. The PR also describes ttp.7 as beneficiary-side verification, while the story defines it as originator information provision. | Product owner | Before go-live |
| 7 | Measure M4 after the first live customer payment. | Metric owner | After go-live |

## Completion Summary

> **Definition of done: COMPLETE ✅**
>
> ACs satisfied: 3/3
> Deviations: None
> Test gaps: None
> Verification strength: 0 unit / 0 integration-real-code / 3 live-verified / 0 production-observed
> UI-evidence gate: N/A, no browser-observable ACs

**Release position:** ttp.3 is release-ready at story level. **This does not authorise go-live**: DIA registration and correspondent bank notification remain separate go-live gates.

**Pipeline state:** not updated and no artefact saved, because this is an inline run. A normal run would record `dodStatus: complete`, `prStatus: merged`, `health: green`, `releaseReady: true` and the NFR-1 guardrail as `met`. It would also register the M4 deferral.

**Next step:** the bundle does not show the status of the feature's other stories. Once they are all DoD-complete, run `/trace`, then `/release`.