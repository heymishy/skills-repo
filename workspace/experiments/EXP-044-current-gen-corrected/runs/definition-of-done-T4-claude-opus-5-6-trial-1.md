# Definition of Done: Dashboard date range filter (dash.6)

> **Definition of done: COMPLETE ✅**
>
> ACs satisfied: 4/4
> Deviations: None
> Test gaps: None
> Verification strength: 0 unit / 0 integration-real-code / 4 live-verified / 0 production-observed
> UI-evidence gate: Passed. All 4 ACs are browser-observable, and all have real-browser Playwright evidence.
>
> **Main follow-up:** the M1 metric check was due 2026-05-29 and is now about 7 months overdue. This doesn't block the verdict.

**PR:** #238, merged 2026-05-15
**Epic / feature:** Reporting and Filtering / Analytics Dashboard
**Assessed:** 2026-12-31
**Mode:** Inline artefacts. I assessed the supplied evidence and did not inspect the merged code, CI run or screenshots, or re-run any tests.

## Entry conditions

| Condition | Status |
|---|---|
| PR merged | ✅ 2026-05-15 |
| Story artefact | ✅ Inline |
| Test plan | ✅ `artefacts/analytics-dashboard/test-plans/dash.6-test-plan.md` |
| DoR | ✅ PROCEED, no warnings, Low oversight |

## Source Issue Closure

Not checked. The story names no source issue.

## AC Coverage

| AC | Satisfied | Evidence | Verification strength | Deviation |
|---|---|---|---|---|
| AC1: range applied to all panels, label shown | ✅ | T1 and T2 pass. On staging, panels and the "From [start] to [end]" label updated after Apply. | `live-verified` | None |
| AC2: inverted range shows an error, no filter applied | ✅ | T3 and T4 pass. On staging, the error appeared and no filter applied. The PR confirms it renders inline. | `live-verified` | None |
| AC3: Reset returns to last 30 days and refreshes panels | ✅ | T5 and T6 pass. Reset to 30 days was seen on staging; the panel refresh is evidenced by T6. | `live-verified` (refresh: automated test) | None |
| AC4: range kept in URL and reapplied on reload | ✅ | T7 and T8 pass. On staging, the range was still in the URL after reload and was reapplied. | `live-verified` | None |

## Scope Check

No violations found in the PR description or file list.

| Out-of-scope item | Found in PR? |
|---|---|
| Preset shortcuts (dash.7) | No |
| Saved/named filters (dash.8) | No |
| Period comparison (dash.9) | No |
| CSV export (export epic) | No |

The reset button is in scope under AC3.

## Test Plan Coverage

| Tests | Covers | Implemented | Passing |
|---|---|---|---|
| T1, T2 | AC1 | ✅ | ✅ |
| T3, T4 | AC2 | ✅ | ✅ |
| T5, T6 | AC3 | ✅ | ✅ |
| T7, T8 | AC4 | ✅ | ✅ |
| T9 | NFR-1 | ✅ | ✅ |

- **Result:** 9/9 pass, as reported in the PR. No CI run link was supplied.
- **Layout gaps:** The test plan records no gaps, so no `CSS-layout-dependent` RISK-ACCEPT was needed.

## NFR Check

| NFR | Target | Result | Status |
|---|---|---|---|
| NFR-1: filter completes for ranges up to 12 months | ≤ 2,000ms from Apply click to last panel render | 1,340ms for a 12-month range (T9, integration environment) | ✅ Met, 660ms headroom |

**Evidence limit:** This is one reported timing from the integration environment, so it does not establish production performance.

The feature-level NFR profile was not included, so I checked the story-level NFR only.

## Metric Signal

**M1: Dashboard user engagement (weekly active dashboard sessions)**

- **Measurement possible yet?** Not yet, based on the supplied metric context.
- **Signal:** `not-yet-measured`
- **Evidence note:** Feature launched 2026-05-12; insufficient data for a weekly cohort signal in the supplied M1 state.
- **Date measured:** null

Two points need attention:

1. **The check is overdue.** The "insufficient data" reason appears to date from launch and may no longer hold.
2. **The metric may not capture this story's effect.** dash.6 is expected to increase session *length*, but M1 counts weekly active *sessions*. M1 could stay flat even if the filter works as intended.

## Follow-up Actions

None of these block completion.

| # | Action | Suggested owner | Timing |
|---|---|---|---|
| 1 | Measure M1 against current data and record a signal | Product / metric owner | Now, overdue since 2026-05-29 |
| 2 | Add a session-length measure, or revise dash.6's stated contribution to M1 | Product / metric owner | With action 1 |
| 3 | Confirm filter timing in production for a 12-month range | Engineering | Next routine performance review |

## Choices made without a reply

- **Step 1 confirmation:** Skipped, as eval mode requires.
- **M1 measurement-ready gate:** I chose "not yet", because no measured result was supplied.

## State and next steps

**No files were written.** Eval mode excludes saving the artefact, updating pipeline state, recording timing and registering the metric deferral. In a normal run, dash.6 would be recorded as `dodStatus: "complete"`, `prStatus: "merged"`, `health: "green"` and `releaseReady: true`, with M1 registered as a deferred item.

**Feature-completion trace check:** Not determined, because the status of the feature's other stories was not supplied. Once every story in the feature is DoD-complete, run `/trace` before `/release`.