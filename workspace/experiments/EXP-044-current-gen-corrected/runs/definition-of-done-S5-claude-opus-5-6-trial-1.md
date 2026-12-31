# Definition of Done: crm.2 Agent confirm-and-save workflow

**Verdict: COMPLETE WITH DEVIATIONS ⚠️ (not release-ready)**

The confirm, edit and discard paths are verified. Two items need closing before release:
- **AC5 / NFR-1:** the evidence shows the panel is disabled for vulnerable customers, but not that transcription is.
- **AC4:** the call-close path was never exercised.

| | |
|---|---|
| **Story** | crm.2, Contact Centre Efficiency epic |
| **Feature** | AI-Assisted Customer Data Update, Dynamics 365 CRM |
| **PR** | #391, merged 2026-06-12 |
| **DoR** | PROCEED, oversight Medium, W1 acknowledged |
| **Assessed** | 2026-12-31 |
| **Entry condition** | ✅ Met: PR merged; story, test plan and DoR supplied inline |

This was a single inline pass, so no confirmation was sought, no artefact was saved, and `pipeline-state.json` was not updated.

## Source Issue Closure

Not checked. The bundle names no source issue.

## AC Coverage

| AC | Status | Evidence | Verification strength | Deviation |
|---|---|---|---|---|
| **AC1** Confirm writes values and shows success | ✅ | T1–T4 cover the four field writes. In the sandbox, Confirm wrote to the Contact record and showed the success notice. | `live-verified` | None |
| **AC2** Edited values are written | ✅ | T5. In the sandbox, the edited value was the one saved. | `live-verified` | None |
| **AC3** Discard makes no change | ✅ | T6. In the sandbox, the record was unchanged and the panel closed. | `live-verified` | None |
| **AC4** No write if the call closes or the agent navigates away | ⚠️ | T7 and the sandbox check both cover navigating away. | `live-verified` (navigate-away only) | D1 |
| **AC5** Feature disabled for vulnerable customers | ⚠️ | T8. In the sandbox, a flagged contact showed the disabled panel with the manual-entry indicator. | `live-verified` (panel only) | D2 |

**UI-evidence gate:** Met for the behaviours observed, through the real browser session. The gaps in AC4 and AC5 are behaviours that session did not report.

## Deviations

**D1: AC4 call-close path not evidenced.** AC4 names two triggers: closing the call and navigating away. Only the second was tested, although the test plan rates coverage "Full". Risk appears low because the PR describes writes only on explicit Confirm, but the auto-save prohibition (C4) is non-negotiable.

**D2: AC5 evidence is narrower than the AC.**
- **Transcription:** AC5 requires transcription *and* extraction to be disabled for the call. The flag is read at panel load, so transcription that starts earlier in the call might already be running. Nothing supplied confirms or rules this out.
- **Indicator wording:** AC5 requires the indicator to explain *why* the feature is unavailable. The evidence only mentions a manual-entry indicator.

**D3: PR #391 mislabels NFR-1.** The PR describes NFR-1 as Privacy Act transcription retention and says it is "not triggered here". In the story, NFR-1 is the vulnerability policy (C2), and it does apply. The code does address the policy, but the merged record is misleading for audit.

## Scope Check

✅ No violations found in the PR description.
- **Auto-save:** none described; writes require explicit Confirm.
- **Batch or bulk updates:** none described.

## Test Plan Coverage

All 8 planned tests (T1–T8) were implemented and pass, according to the PR. They are unit tests. No CSS-layout-dependent gaps are listed in the test plan summary.

| Gap | Affects | Decision |
|---|---|---|
| No test for call close or session end | AC4 | Option 2: create a follow-up |
| No test that transcription is disabled | AC5, NFR-1 | Option 2: create a follow-up |
| T1–T4 are not described as asserting the success notice | AC1 | Add an assertion; live check covers it for now |

## NFR Check

| NFR | Status | Finding |
|---|---|---|
| **NFR-1** Vulnerability policy (C2) | ⚠️ Partially evidenced | Panel disablement is verified. "Completely disabled" is not, because transcription was not checked (D2). |

**Points to confirm:**
- **Flag read failure:** no evidence shows what happens if the Dynamics 365 flag read fails or times out. For a policy control, it should fail closed, leaving the feature disabled.
- **Privacy Act (DoR W1):** the assessment was pending at DoR, and its current status is not supplied. The PR states that crm.2 persists no transcription text, so this is a feature-level release concern rather than a crm.2 failure.

## Metric Signal

**Metric name:** not supplied; the bundle contains no metric context
- **Signal:** `not-yet-measured`
- **Evidence note:** Verification was in the sandbox only; no production usage data or metric baseline was supplied.
- **Date measured:** null

The PR merged over six months ago, so confirm whether it is live in production. If it is, measurement may already be possible.

## Follow-up Actions

| # | Action | Suggested owner | Before release? |
|---|---|---|---|
| 1 | Verify live that no transcription or extraction occurs at any point in a flagged customer's call, and add a test. If it does occur, treat it as an AC5 / NFR-1 failure and fix it. | Engineering, with vulnerability policy owner | **Yes** |
| 2 | Confirm the indicator explains why the feature is unavailable. | Engineering / QA | **Yes** |
| 3 | Confirm that a failed flag read leaves the feature disabled, and add a test. | Engineering | **Yes** |
| 4 | Verify live that closing the call mid-review saves nothing, and add a test. | Engineering / QA | **Yes** |
| 5 | Confirm the outcome of the Privacy Act assessment (W1). | Privacy / compliance | **Yes**, at feature level |
| 6 | Add a correcting comment to PR #391 on the meaning of NFR-1. | PR author | No |
| 7 | Name the contributing metric, its baseline and a measurement date. | Product owner | No |

## Summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> **ACs satisfied:** 3/5 fully, 2/5 partially evidenced (AC4, AC5), 0 shown to fail
> **Deviations:** 3 recorded
> **Test gaps:** 3
> **Verification strength:** 0 unit / 0 integration-real-code / 5 live-verified (AC4 and AC5 in part) / 0 production-observed
> **UI-evidence gate:** Met for observed behaviours; AC4 and AC5 need further live checks
> **Release ready:** No, pending actions 1–5

**Recommended next step:** complete actions 1–4 in one sandbox session, then re-run `/definition-of-done`. Hold `/release` until then. The status of the feature's other stories was not supplied, so I did not run the feature-completion check. Run `/trace` once all of them are DoD-complete.