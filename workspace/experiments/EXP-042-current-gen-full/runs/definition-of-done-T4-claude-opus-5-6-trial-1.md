# Definition of Done: Dashboard date range filter (dash.6)

**Verdict: COMPLETE WITH DEVIATIONS ⚠️ (not release-ready)**

All four ACs are implemented with passing tests, and nothing suggests a defect. However, every AC describes something a user sees in a browser, and the evidence supplied doesn't show that. A short browser check should close most of the gap.

| | |
|---|---|
| **PR** | #238, merged 2026-05-15 |
| **Feature / Epic** | Analytics Dashboard / Reporting and Filtering |
| **DoR** | PROCEED, no warnings, low oversight |
| **Assessed** | 2026-12-30, from the inline bundle only. I did not inspect the code or CI, or run the feature. |

**Entry conditions:** met. The PR is merged and the story, test plan and DoR are present.

## AC coverage

| AC | Status | Evidence | Verification strength | Outstanding |
|---|---|---|---|---|
| **AC1:** Apply updates all panels and shows the range label | ⚠️ | T1, T2 pass | `unit` | See all panels update and the "From [start] to [end]" label in a browser |
| **AC2:** Inverted range shows an error and applies no filter | ⚠️ | T3, T4 pass; PR says the error renders inline | `unit` | See the inline error with the exact AC wording |
| **AC3:** Reset returns to last 30 days and refreshes panels | ⚠️ | T5, T6 pass | `unit` | See Reset work in a browser |
| **AC4:** Range persists in the URL and reapplies on refresh | ⚠️ | T7, T8 pass; `useDateFilter.ts` handles URL sync | `unit` | Do a real page refresh |

**Fully verified: 0/4. Implemented with passing tests: 4/4. Known failures: 0.**

The `unit` tag is inferred: the PR puts all nine tests in `tests/DateRangePicker.test.tsx`, which looks like a component test file. Change the tag if T1–T8 actually ran in a browser.

**UI-evidence gate: not met for AC1–AC4.** The bundle has no browser check, Playwright visible-state assertion or RISK-ACCEPT. T9 is described as a Playwright timing test, but it is only cited for duration, not for what was visible.

## Scope check

✅ **No violations found.** The PR describes no presets, saved filters, period comparison or CSV export. The Reset button is required by AC3.

## Test plan coverage

✅ **9/9 tests are reported as implemented and passing**, according to the PR description. No CI run is linked.

- **T9 location unclear:** T9 uses Playwright timing, but the PR lists no separate Playwright spec. Confirm where it lives and that it runs in CI.
- **Untested interaction:** no listed test checks that Reset clears or updates `from` and `to` in the URL. If they remain, a refresh after Reset would bring back the old filter. This is a question to check, not a confirmed bug.
- **Layout gap audit:** the plan declares no CSS-layout-dependent gaps, so no RISK-ACCEPT was required for that audit.

## NFR check

| NFR | Status | Evidence | Verification strength |
|---|---|---|---|
| **NFR-1:** panels updated within 2 seconds for ranges up to 12 months | ✅ Met in integration | T9: 1,340ms at the 12-month maximum, 660ms under the limit | `integration-real-code` |

This is one reported result, not a production measurement. Also confirm that T9 times from the Apply click to the last panel render, as the NFR specifies.

## Metric signal

**M1: Dashboard user engagement (weekly active dashboard sessions)**
- **Signal:** `not-yet-measured`
- **Evidence note:** The feature launched 2026-05-12, and the supplied context reports insufficient data for a weekly cohort signal. No later data was provided.
- **Date measured:** null

Two issues need attention:
- **The check is overdue.** It was due about 2026-05-29, two weeks after merge. The "insufficient data" note is probably out of date.
- **The metric doesn't match the expected benefit.** The story expects longer sessions, but M1 counts weekly active sessions. M1 could stay flat even if the filter works as intended. With only three days between launch and merge, there is also little baseline for comparison.

## Source issue closure

Not checked. The story names no source issue, and the closure script was not run.

## Deviations

1. **AC1–AC4 lack the required browser evidence.** This is an evidence gap, not an observed behaviour difference.
2. **The M1 check is overdue** on the evidence supplied.

## Follow-up actions

| # | Action | Suggested owner | Blocks release-ready? |
|---|---|---|---|
| 1 | Check AC1–AC4 in a real browser and attach screenshots, add Playwright visible-state assertions, or log an explicit RISK-ACCEPT in `decisions.md` | Engineering / QA | **Yes** |
| 2 | During that check, click Reset and then refresh. Confirm the 30-day default remains; if not, raise a defect | Engineering / QA | **Yes** |
| 3 | Link the passing CI run and confirm T9's location and timing boundaries | Engineering | No |
| 4 | Measure M1 now and record the signal | Product | No |
| 5 | Add a session length measure, or revise dash.6's expected contribution to M1 | Product | No |

**Choice made for this non-interactive run:** I chose the browser check over a RISK-ACCEPT, because accepting that risk needs a human decision.

## Completion summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> ACs satisfied: 0/4 fully verified (4/4 implemented with passing tests)
> Deviations: 2 recorded
> Test gaps: None against the plan; 1 untested interaction noted
> Verification strength (ACs): 4 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: 4 ACs need a real browser check, Playwright evidence, or RISK-ACCEPT before ✅

**Pipeline state:** not updated, and no artefact, timing or metric deferral record was saved, because this was an inline evaluation. When recording this result, use `releaseReady: false` and `health: "amber"`, with action 1 as the blocker.

**Next step:** complete actions 1 and 2, then re-run `/definition-of-done`. Hold `/release` until then. The bundle doesn't show whether the feature's other stories are complete, so I couldn't assess whether `/trace` is due.