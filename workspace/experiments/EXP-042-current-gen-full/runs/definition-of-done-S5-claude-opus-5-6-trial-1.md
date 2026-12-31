# Definition of Done: crm.2 Agent confirm-and-save workflow

**Verdict: INCOMPLETE ⚠️ (not release ready)**

All 8 planned tests are reported passing and no scope breach was found. However, every AC relies on unit tests alone, and parts of AC1, AC3, AC4 and AC5 have no stated test. The most serious gap is NFR-1, the mandatory vulnerability policy: the evidence shows the panel is disabled, not that transcription is.

| | |
|---|---|
| **PR** | #391, merged 2026-06-12 |
| **DoD date** | 2026-12-30 (over six months after merge) |
| **DoR** | PROCEED, W1 acknowledged, Medium oversight |
| **Evidence reviewed** | Story, test plan summary, DoR summary and PR description. I have not seen the code, test source or CI run. |

**Entry conditions:** met. The merge is confirmed by the operator and PR header, and the supporting artefacts were supplied as summaries.

**Source issue closure:** not checked. No source issue is listed and I could not run the script here.

## AC coverage

| AC | Status | Evidence | Strength | Gap |
|---|---|---|---|---|
| **AC1** Confirm writes values and shows success notification | ⚠️ | T1–T4 | `unit` | No test or PR text mentions the **success notification**. No write to a real Dynamics 365 record is shown. |
| **AC2** Edited values are written, not AI values | ⚠️ | T5 | `unit` | No real write is shown. The summary doesn't say whether T5 covers editing several fields. |
| **AC3** Discard makes no update and closes panel | ⚠️ | T6 | `unit` | T6 says the panel is "cleared", but the AC requires it to **close**. No browser evidence. |
| **AC4** Leaving without confirming persists nothing | ⚠️ | T7 | `unit` | Only navigate-away is tested. **Closing the call** is a separate trigger with no stated test. |
| **AC5** Feature disabled for vulnerable customers, with explanation | ⚠️ | T8 | `unit` | See NFR-1. It is also unconfirmed that the indicator **explains why** the feature is unavailable. |

**Fully verified: 0/5.** This means unproven, not known to be broken.

**UI-evidence gate: not met for all 5 ACs.** Each includes browser-observable behaviour, and no browser check, Playwright evidence or RISK-ACCEPT was supplied.

## Out-of-scope check

| Item | Result |
|---|---|
| Auto-save (C4) | ✅ No violation indicated. The PR describes explicit confirmation before any write. |
| Batch or bulk updates | ✅ No violation indicated |

This is based on the PR description, not a code review.

## Test plan coverage

- **Implemented:** 8/8, reported passing in the PR. No CI run was linked.
- **CSS-layout-dependent gaps:** none declared in the test plan summary, so no RISK-ACCEPT audit applies.
- **Plan accuracy:** AC1, AC3, AC4 and AC5 are marked "Full", but the test descriptions do not cover every clause.

## NFR check

**NFR-1, vulnerability policy (C2): ⚠️ not fully evidenced**

The story requires transcription *and* extraction to be completely disabled for the call. Three points are open:

1. **Transcription may already be running.** The flag is read at panel load. If crm.1 starts transcription earlier, a vulnerable customer could be transcribed before the check.
2. **Flag lookup failure is not covered.** Nothing shows whether the feature stays disabled if the Dynamics 365 read fails or returns no value. It should.
3. **Mid-call changes are not covered.** A flag set after panel load may not be picked up.

**Privacy Act (W1):** the assessment was pending at DoR, and no closure evidence was supplied. crm.2 reportedly stores no transcription text, so the retention question sits mainly with crm.1, but it still matters for releasing the feature.

## Deviations

| # | Deviation | Severity |
|---|---|---|
| D1 | NFR-1 evidence covers the panel, not transcription | **High** |
| D2 | AC1 success notification has no evidence | Medium |
| D3 | AC4 call-close path has no stated test | Medium |
| D4 | All ACs have unit evidence only, and the UI gate is unmet | Medium |
| D5 | AC3 panel close and AC5 explanatory text are unconfirmed | Low |
| D6 | The PR calls NFR-1 "Privacy Act transcription retention" and says it is "not triggered here". In the story, NFR-1 is the **vulnerability policy**, which does apply. The PR separately reports the T8 check, so this looks like a labelling error, but it corrupts the audit trail. | Medium |

## Metric signal

**Not assessed.** No metric names, baselines or targets were supplied, so I have not assigned a signal. The metric owner should provide them. After six months, usage data may exist if the feature was deployed.

## Follow-up actions

No one could respond during this run, so I took the recommended option of **follow-up work rather than risk acceptance**. Owners below are suggestions.

| # | Action | Suggested owner | Before release? |
|---|---|---|---|
| 1 | Establish whether crm.2 is live. If so, check whether any flagged customers' calls were transcribed, and consider disabling the feature until action 2 is done. | Product and compliance | **Yes, urgent** |
| 2 | Confirm transcription cannot start before the flag check. Test lookup failure and mid-call flag changes. | Engineering | **Yes** |
| 3 | Add tests for the success notification, call close, panel close and explanatory text. Fix any missing behaviour. | Engineering | **Yes** |
| 4 | Run AC1–AC5 in a real Dynamics 365 test environment, checking the saved record and capturing browser evidence. | QA | **Yes** |
| 5 | Confirm the Privacy Act assessment outcome. | Privacy lead | **Yes** |
| 6 | Correct the NFR-1 reference with a note on PR #391. | Engineering | No |
| 7 | Supply metric definitions and record signals. | Product | No |

## Completion summary

> **Definition of done: INCOMPLETE ⚠️**
>
> ACs satisfied: 0/5 fully verified, 5/5 partially evidenced
> Deviations: 6 recorded
> Test gaps: 0 planned tests missing, 4 ACs with untested or unconfirmed clauses
> Verification strength: 5 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: 5 ACs need a real browser check, Playwright evidence or RISK-ACCEPT before ✅

**Next step:** do not run `/release`. Complete actions 1–5, then re-run `/definition-of-done`. Run `/trace` once every story in the feature is complete. The status of the other stories, including crm.1, was not supplied.

**Pipeline state:** not updated and no artefact saved, as required for inline evaluation. When recorded, this story should have `releaseReady: false` and `health: "amber"`, with D1 as the blocker.