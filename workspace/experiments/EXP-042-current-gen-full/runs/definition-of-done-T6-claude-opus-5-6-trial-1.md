# Definition of Done: ttp.4 RBNZ FX transaction reporting

**Verdict: COMPLETE WITH DEVIATIONS** | **Release ready: No** (NFR-1 compliance sign-off outstanding)

**PR:** #318, merged 2026-06-12
**Feature / Epic:** Trans-Tasman Retail Payments / Regulatory Compliance (Payments)
**DoD date:** 2026-12-30
**DoR verdict:** PROCEED WITH CONDITIONS (W1, W2)

This assessment uses the inline bundle only. I did not inspect the code or CI, and I skipped confirmations as the run is non-interactive. No artefacts or pipeline state were written.

## Entry conditions

| Condition | Result |
|---|---|
| PR merged | ✅ 2026-06-12 |
| Story, test plan and DoR present | ✅ Supplied inline |

**Source issue closure:** Not checked. The bundle references no source issue.

## AC coverage

| AC | Satisfied | Evidence | Verification strength | Deviation |
|---|---|---|---|---|
| AC1: Report created with all required fields | ✅ | T1 (settlement run triggers report with all fields); T2 (date, net amount, rate and LEI correct) | `unit` | None known; see test observation below |
| AC2: Passes RBNZ schema validation | ✅ | T3, using portal SDK schema v2.3 | `integration-real-code` | None |
| AC3: Queued as PENDING within 2 business days | ✅ | T4 (PENDING status); T5 (timestamp within SLA) | `unit` | None |

**ACs satisfied: 3/3**

- **Strength tags are provisional.** The bundle does not say whether dependencies were mocked, so I used the weaker tag for AC1 and AC3.
- **The evidence class is adequate for these ACs.** They cover report creation, schema validation and queueing, not RBNZ's acceptance of a report. Nothing here shows that the live portal accepts one.
- **UI-evidence gate:** N/A, no browser-observable ACs.

## Out-of-scope check

✅ **No violations found.** The PR lists only the report generator, submission queue and tests. It contains no AML/CFT, AUSTRAC, DIA, SWIFT or portal submission work.

## Test plan coverage

| Item | Result |
|---|---|
| T1–T5 implemented | ✅ 5/5 |
| Passing | ✅ 5/5, as reported in the PR; no CI link supplied |
| NFR-1 | ❌ No completed verification (GAP-1, COMPLIANCE, HIGH) |
| CSS-layout-dependent gaps | None |

**GAP-1 decision:** I chose option 2, a tracked follow-up, over RISK-ACCEPT. The compliance team must give this sign-off, so a delivery-side risk acceptance cannot replace it.

**Test observation (minor):** The test summaries do not explicitly show that report reference numbers are *unique* or that the AUD equivalent is *correct*. T1 appears to cover only their presence. Confirm the assertions exist, or add them.

## NFR check

| NFR | Status | Evidence |
|---|---|---|
| NFR-1: Conforms to RBNZ FX format spec v2.3 | ⚠️ Partial | T3 passes against SDK schema v2.3 |
| NFR-1: Compliance review and documented sign-off | ❌ Not evidenced | Review scheduled for 2026-06-20; no outcome supplied |

- **Schema validation does not replace the review.** It checks structure, while the compliance team must confirm that the report meets the reporting obligation.
- **The review date has passed.** It was scheduled for more than six months before this DoD date. It may have happened, but there is no record of it here.
- **The NFR profile should remain `Active`**, not `Verified`.

## Deviations

**D1: Merged without NFR-1 compliance sign-off (HIGH)**
- **Reason given:** The PR was merged to unblock ttp.5.
- **Permitted by the DoR:** W1 allows completion with a tracked follow-up, provided sign-off comes before the first live submission.
- **Remaining exposure:** Submission is a manual ops task, and the PR describes no technical control that stops a PENDING report being submitted before sign-off. The restriction currently appears to rely on people knowing about it.

## Metric signal

**M4: Trans-Tasman payment channel adoption**
- **Signal:** `not-yet-measured`
- **Evidence note:** Feature not yet in production. FX reporting is a compliance prerequisite, and M4 cannot be measured until full go-live.
- **Date measured:** null

## Verdict rationale

All three ACs are met, and sign-off is due before first live submission rather than before merge. W1 therefore allows COMPLETE WITH DEVIATIONS, but only if action 1 below is tracked with a named owner. **Without that, the verdict should be INCOMPLETE.**

## Follow-up actions

| # | Action | Suggested owner | Due |
|---|---|---|---|
| 1 | Establish whether the 2026-06-20 review took place. Attach the documented sign-off, or rebook the review. | Compliance team / story owner | Immediately; **blocks first live submission** |
| 2 | Confirm no FX report has already been submitted to RBNZ without sign-off. If one has, escalate to compliance. | Payments ops | Immediately |
| 3 | Add NFR-1 sign-off as a hard stop in the submission runbook and the feature go-live gate. | Payments ops / feature owner | Before go-live |
| 4 | Confirm or add assertions for reference uniqueness and AUD equivalent. | Engineering | Before go-live |
| 5 | Measure M4 once live volume exists. | Product owner | After go-live |

## Completion summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> ACs satisfied: 3/3
> Deviations: 1 recorded (D1, HIGH)
> Test gaps: 1 (GAP-1), plus 1 minor observation
> Verification strength: 2 unit / 1 integration-real-code / 0 live-verified / 0 production-observed (provisional)
> UI-evidence gate: N/A

**Next step:** Do not proceed to `/release` for this story until action 1 is closed. The feature-completion trace check could not be assessed because the status of the other stories was not supplied.

**Pipeline state: not updated (eval mode).** In a normal run, the values would be:
- **Story:** `stage: "definition-of-done"`, `dodStatus: "complete"`, `prStatus: "merged"`, `releaseReady: false`, `health: "amber"`, `blocker: "NFR-1 compliance sign-off not evidenced"`
- **NFR-1 guardrail:** `status: "not-met"`
- **M4:** `signal: "not-yet-measured"`, `lastMeasured: null`, plus a deferred-item registration