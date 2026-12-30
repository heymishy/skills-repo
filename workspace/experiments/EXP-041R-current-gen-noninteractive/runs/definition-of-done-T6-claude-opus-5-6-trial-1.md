# Definition of Done: ttp.4 RBNZ FX transaction reporting

**Verdict: COMPLETE WITH DEVIATIONS ⚠️ (not release-ready)**

All 3 ACs are satisfied and 5/5 tests pass. However, the compliance sign-off required by NFR-1 is not evidenced. **No live FX report may be submitted to RBNZ until that sign-off is documented.**

| Field | Value |
|---|---|
| Story | ttp.4, Trans-Tasman Retail Payments / Regulatory Compliance — Payments |
| PR | #318, merged 2026-06-12 |
| DoD assessed | 2026-12-30 |
| DoR | PROCEED WITH CONDITIONS (W1, W2), High oversight |
| Evidence basis | Inline artefacts and PR description; I did not inspect the code or CI directly |

**Entry condition:** ✅ The PR is merged, and the story, test plan and DoR summaries are present.

## AC Coverage

| AC | Satisfied? | Evidence | Strength | Deviation |
|---|---|---|---|---|
| AC1: report created with all required fields | ✅ | T1 (settlement run triggers report with all required fields) and T2 (correct date, net amount, rate, counterparty LEI) pass | `unit` | None |
| AC2: passes RBNZ schema validation | ✅ | T3 passes against portal SDK schema v2.3 | `integration-real-code` | None |
| AC3: queued as PENDING within 2 business days | ✅ | T4 (PENDING status) and T5 (timestamp within SLA) pass | `unit` | None |

**Evidence limits**
- **AC1 and AC3:** The bundle doesn't say whether dependencies were mocked, so I used the more conservative `unit` tag. Both ACs concern internal system behaviour, so this evidence is acceptable.
- **AC2:** T3 proves schema conformance, which is what the AC claims. It does not prove that the live portal will accept a report, or that Compliance agrees with the format.
- **AC3:** The bundle doesn't show whether T5 covers weekends and NZ public holidays. This is worth confirming because the SLA is in business days.

**UI-evidence gate:** N/A, no browser-observable ACs.

## Scope Check

✅ **No violations found.**

| Out-of-scope item | Result |
|---|---|
| AML/CFT sanctions screening (ttp.3) | Not in PR |
| AML/CFT threshold reporting (ttp.3) | Not in PR |
| AUSTRAC reporting (ttp.7) | Not in PR, explicitly excluded |
| DIA registration (`ttp-go-live-gate`) | Not in PR, explicitly excluded; not a gate for this story |
| SWIFT correspondent bank notification (ttp.6) | Not in PR |
| Manual portal submission (ops runbook) | Not in PR; delivery stops at the queue |

## Test Plan Coverage

| Item | Status |
|---|---|
| T1–T5 | ✅ 5/5 implemented and passing, per the PR |
| GAP-1: NFR-1 compliance format review (HIGH) | ❌ Open, no completion evidence |
| CSS-layout-dependent gaps | None listed |

GAP-1 is a missing human review, so another automated test cannot close it.

## NFR Check

| NFR | Status | Evidence |
|---|---|---|
| NFR-1: conforms to RBNZ format spec v2.3 | ⚠️ Partial | T3 passes against SDK schema v2.3 |
| NFR-1: Compliance review and documented sign-off | ❌ **Not met** | Review was scheduled for 2026-06-20; no outcome supplied |

- **The review date has passed.** It was scheduled for more than six months before this assessment. It may have happened, but nothing here shows that it did, so I treat the sign-off as outstanding.
- **NFR-1 is not shown to be breached.** The sign-off is due before the first live submission, and the feature is recorded as not yet in production.
- **The control appears to be procedural only.** The PR describes no technical hold on submission. A PENDING report could therefore be submitted manually through the ops runbook without sign-off.

The NFR profile should stay `Active`, not `Verified`.

## Deviations

| ID | Severity | Deviation | Handling |
|---|---|---|---|
| D1 | **High** | NFR-1 compliance sign-off not evidenced | Blocks live submission; tracked in actions 1–3 |
| D2 | Medium | PR merged before the compliance review to unblock ttp.5 | Permitted by DoR W1, but the decision should be recorded |

**Verdict rationale:** DoR W1 allows either INCOMPLETE or COMPLETE WITH DEVIATIONS with a tracked follow-up. I chose the latter because every AC is met and the sign-off is due before live submission, not before merge. This does not waive or risk-accept NFR-1.

## Metric Signal

**M4: Trans-Tasman payment channel adoption**
- **Signal:** `not-yet-measured`
- **Evidence note:** Feature not yet in production. FX reporting is a compliance prerequisite for live processing, so eligible payment volume cannot be measured until full go-live.
- **Date measured:** null

## Source Issue Closure

Not checked: no source issue is referenced in the bundle.

## Follow-up Actions

| # | Action | Suggested owner | Due |
|---|---|---|---|
| 1 | Confirm the outcome of the 2026-06-20 review. If it didn't happen, rebook it. File the documented sign-off, naming the reviewer, date and format version. | Compliance team / story owner | **Before first live submission** |
| 2 | Add sign-off as a hard precondition in the ops submission runbook and link it to `ttp-go-live-gate`. | Ops / feature owner | **Before go-live** |
| 3 | Confirm that no FX report has already been submitted live. If one has, escalate to Compliance immediately. | Ops | Now |
| 4 | If the review requires format changes, raise a follow-up story, rerun T1–T5 and assess the impact on ttp.5. | Engineering | On review outcome |
| 5 | Record the merge-before-review decision (D2) in `decisions.md`. | Tech lead | Now |
| 6 | Confirm T5 covers weekends and NZ public holidays; add cases if not. | Engineering | Before go-live |
| 7 | Measure M4 once live payment volume exists. | Product / metric owner | After go-live |

## Completion Summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> ACs satisfied: 3/3
> Deviations: 2 recorded
> Test gaps: 1 (GAP-1, compliance review)
> Verification strength: 2 unit / 1 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: N/A — no browser-observable ACs

**Pipeline state:** Not updated and no artefact saved, as required for inline evaluation. In a normal run, I would record:
- `dodStatus: "complete"`, `prStatus: "merged"`
- `releaseReady: false`, `health: "amber"`
- `blocker`: "NFR-1 compliance sign-off outstanding"
- NFR-1 guardrail: `not-met`
- A deferred-item record for M4

**Next step:** Do not run `/release` yet. Close D1 first. The status of the feature's other stories wasn't supplied, so I couldn't perform the feature-completion check. Once they are all DoD-complete, run `/trace` before `/release`.