# Definition of Done: ttp.3 AML/CFT NZ originator sanctions screening

**Verdict: COMPLETE WITH DEVIATIONS ⚠️ (not release-ready)**

All planned work shipped and AML sign-off exists. However, the list version isn't shown to be recorded for clean screens, and nothing shows the gate working against the real screening service or audit log. **Resolve follow-ups 1-4 before live processing.**

| Field | Value |
|---|---|
| Feature / Epic | Trans-Tasman Retail Payments / Regulatory Compliance: Payments |
| PR | #311, merged 2026-06-10 |
| DoD date | 2026-12-30 |
| Test plan / DoR | ttp.3-test-plan.md / ttp.3-dor.md (PROCEED, W1 and W2 acknowledged, High oversight) |
| Run mode | Inline: assessed from the supplied summaries. I did not inspect the code, CI or sign-off PDF. |

**Entry conditions:** ✅ PR merged; story, test plan and DoR present.

## Source Issue Closure
Not checked. The story has no `Source issue` line.

## AC Coverage

The bundle doesn't say whether T1-T4 use mocks, so I tagged them conservatively as `unit`.

| AC | Status | Evidence | Strength | Deviation |
|---|---|---|---|---|
| **AC1:** screened before routing; match blocks and writes event | ⚠️ | T1 (block and event), T2 (screening precedes authorisation), passing per PR | `unit` | No evidence that the real sanctions service returns a match and blocks a payment |
| **AC2:** clean originator routes with no BLOCKED_SANCTIONS event | ✅ | T3, passing per PR | `unit` | None. This is internal control flow, which T3 covers |
| **AC3:** retrieved event contains all six fields | ⚠️ | T4 checks required fields, passing per PR | `unit` | No evidence of an event being written to and read back from the real audit log |

**1 of 3 ACs is fully verified; 2 have evidence gaps.** No AC is shown to have failed.

**UI-evidence gate:** N/A, no browser-observable ACs.

## Scope Check

✅ **No scope violations.** The PR changes only the screening service, router gate, tests and sign-off document.

| Out-of-scope item | Status |
|---|---|
| AUSTRAC originator information (ttp.7) | Not implemented |
| NZD $10,000 threshold reporting (ttp.4) | Not implemented |
| Beneficiary screening (AU counterpart) | Not implemented |
| DIA registration (ttp-go-live-gate) | Correctly not treated as a gate for this story |
| SWIFT correspondent notification (ttp.6) | Not implemented |
| OFAC/EU lists | Not implemented |

**Tracking discrepancies in the PR notes:**
- They place correspondent bank notification in `ttp-go-live-gate`; the story places it in **ttp.6**.
- They describe ttp.7 as "beneficiary-side verification"; the story defines it as **originator information provision**.

## Test Plan Coverage

| Test | Covers | Implemented | Passing |
|---|---|---|---|
| T1 | AC1 | ✅ | ✅ |
| T2 | AC1 | ✅ | ✅ |
| T3 | AC2 | ✅ | ✅ |
| T4 | AC3 | ✅ | ✅ |

All four planned tests were implemented. The 4/4 result is from the PR description; no CI run link was supplied.

**Gaps in the plan itself, despite "No test plan gaps":**
- **Service failure:** no test covers a timeout, error or malformed response. If the gate fails open, unscreened payments could route, breaching NFR-1's "every payment originator" requirement.
- **List currency:** no test confirms that the *current* approved list is used.

**CSS-layout-dependent gaps:** none, so no RISK-ACCEPT audit is needed.

## NFR Check

**NFR-1 (Compliance, AML/CFT Act 2009 S44): ⚠️ Partially evidenced**

| Requirement | Status | Evidence |
|---|---|---|
| Every originator screened before authorisation | ⚠️ | T2 covers ordering; service-failure behaviour is unknown |
| Current list used | ⚠️ | Not evidenced |
| List version recorded for **each screen** | ⚠️ | T4 covers blocked payments only; T3 confirms clean payments route "without audit event" |
| Compliance sign-off before live processing | ✅ | Sarah Chen, AML Lead, 2026-05-28, `docs/compliance/ttp.3-aml-signoff.pdf` |

**Points on the sign-off:**
- **Clean screens:** it confirms the version is recorded "per event", while NFR-1 requires it for "each screen". Unless clean screens are logged elsewhere, there is no record of which list they were checked against.
- **Timing:** it predates the merge by 13 days. Nothing supplied confirms that the reviewed code matches the merged code.
- **Clause reference:** my understanding is that section 44 concerns protections for people reporting suspicious activity, not sanctions screening. I have not checked this against the current Act, so AML or legal should confirm the citation.

**Oversight:** the DoR requires tech lead sign-off, but the bundle contains no record of it.

## Metric Signal

**M4: Trans-Tasman payment channel adoption**
- **Measurement possible:** not yet
- **Signal:** `not-yet-measured`
- **Evidence note:** Feature is not in production. Measurement begins at the first live customer payment; ttp.3 is a compliance prerequisite for that.
- **Date measured:** null

## Deviations

| # | Deviation | Severity |
|---|---|---|
| D1 | List version not shown to be recorded for clean screens (NFR-1) | High |
| D2 | Service-failure behaviour unspecified and untested | High |
| D3 | AC1 and AC3 lack evidence against the real service and audit log | Medium |
| D4 | List currency, sign-off currency and clause reference unconfirmed | Medium |
| D5 | Tech lead sign-off not evidenced | Medium |
| D6 | ttp.6 and ttp.7 described inconsistently in the PR | Low |

## Follow-up Actions

Where the skill offers a choice, I chose follow-up work over RISK-ACCEPT because these are compliance controls. No risk acceptance has been recorded.

| # | Action | Suggested owner | Before live processing? |
|---|---|---|---|
| 1 | Confirm whether clean screens are logged with the list version. If not, create a story to add a separate screening record, preserving AC2's rule against a BLOCKED_SANCTIONS event. | Engineering + AML | **Yes** |
| 2 | Confirm the gate fails closed; add tests for timeout, error and malformed responses. | Engineering | **Yes** |
| 3 | Run a match and a clean case against the real service in staging. Read the blocked event back from the audit log and check all six fields and list currency. | Engineering / QA | **Yes** |
| 4 | Have AML confirm that sign-off covers the merged code and clean-screen records, and verify the clause reference. | Sarah Chen / Legal | **Yes** |
| 5 | Locate or obtain the tech lead sign-off and link the CI run. | Tech lead | **Yes** |
| 6 | Confirm correspondent bank notification is tracked in ttp.6 and correct the ttp.7 description. | Product / Delivery | Before launch |

---

## Completion Summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> **ACs satisfied:** 1/3 fully verified, 2/3 with evidence gaps
> **Deviations:** 6 recorded
> **Test gaps:** 0 planned tests missing; 2 gaps in the plan
> **Verification strength:** 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> **UI-evidence gate:** N/A

**State update:** Not performed, as inline mode does not save artefacts or update pipeline state. The recommended values are `dodStatus: "complete"`, `prStatus: "merged"`, `releaseReady: false`, `health: "amber"`, with D1-D5 noted in `blocker`. The M4 deferral has not been registered either.

**Next step:** Do not run /release yet. Close follow-ups 1-5 and confirm the DoD status of the feature's other stories, which was not supplied. Once all are complete, run /trace before /release.