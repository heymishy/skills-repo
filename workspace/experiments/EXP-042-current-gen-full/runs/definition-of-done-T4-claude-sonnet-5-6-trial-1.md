# Definition of Done: dash.6, Dashboard date range filter

**Verdict: INCOMPLETE ⚠️ (browser evidence missing for all four ACs)**

No defect or scope breach was found. However, every AC describes behaviour seen in the browser, and the supplied evidence doesn't meet the UI-evidence gate.

**Feature:** Analytics Dashboard · **Epic:** Reporting and Filtering · **PR:** #238, merged 2026-05-15 · **DoD run:** 2026-12-30 · **DoR:** PROCEED, Low oversight, no warnings

## AC coverage

| AC | Result | Evidence | Strength | Still to confirm in a browser |
|----|--------|----------|----------|-------------------------------|
| AC1: apply range, panels update, label shown | ⚠️ | T1, T2 pass | `unit` | All panels visibly show only the selected range, and "From [start] to [end]" is visible in the filter bar |
| AC2: inverted range rejected | ⚠️ | T3, T4 pass | `unit` | The inline error is visible with the exact text, and the previous view is unchanged |
| AC3: Reset to last 30 days | ⚠️ | T5, T6 pass | `unit` | Reset is usable and panels refresh. Also reload after Reset to check that old URL parameters don't bring the filter back |
| AC4: URL parameters survive reload | ⚠️ | T7, T8 pass | `unit` | A real reload keeps `?from=&to=` and reapplies the filter |

The `unit` tags are inferred from the `.test.tsx` file. The bundle doesn't say what is mocked.

**UI-evidence gate:** none of the three accepted forms of evidence is supplied:
- **Real browser check:** none cited.
- **Playwright visible-state spec:** none. T9 measures timing and isn't shown to assert what the user sees.
- **RISK-ACCEPT:** none recorded in the material provided.

**Recommended option:** verify in a browser rather than accept the risk. If a pre-merge `/verify-completion` render check exists and nothing has changed since, cite it and reassess the ACs it covers.

## Out-of-scope check
✅ The PR description shows no preset shortcuts, saved filters, period comparison or CSV export. The 30-day Reset default is required by AC3, so it isn't a preset shortcut. This check is based on the PR description, not the diff.

## Test plan coverage
- **Results:** the PR reports 9/9 tests passing. A CI run isn't cited.
- **Gaps:** the test plan declares none, including no CSS-layout-dependent gaps.
- **Record to reconcile:** T9 is described as Playwright timing, but the PR lists T1–T9 in `tests/DateRangePicker.test.tsx`. Confirm where T9 lives and how it was run.

## NFR check

| NFR | Result | Evidence |
|-----|--------|----------|
| NFR-1: panels updated within 2 s for ranges up to 12 months | ✅ Met | T9: 1,340 ms for a 12-month range in the integration environment (`integration-real-code`) |

The data volume behind the 1,340 ms result isn't stated.

## Metric signal

**M1: Dashboard user engagement (weekly active dashboard sessions)**
- **Signal:** `not-yet-measured`
- **Evidence note:** the supplied context says there is insufficient data for a weekly cohort signal since the 2026-05-12 launch.
- **Date measured:** null

**This context looks out of date.** The check was due two weeks after merge, about 2026-05-29, and that date is seven months past. Pull the M1 data now.

**The measure may also not fit the expected effect.** dash.6 is expected to increase session *length*, but M1 counts weekly active *sessions*. Add a session-length measure or revise the contribution claim.

## Source issue closure
Not applicable: the story names no source issue.

## Follow-up actions
1. Verify AC1–AC4 in a real browser, or add Playwright assertions on visible state, then re-run `/definition-of-done`.
2. Confirm T9's location and cite the CI run.
3. Measure M1 and resolve the sessions versus session-length mismatch.
4. Register the unmeasured metric as a deferred item if it is still unmeasured when state is next written.

## Summary

> **Definition of done: INCOMPLETE**
>
> ACs satisfied: 0/4 fully verified (4 ⚠️, 0 ❌)
> Deviations: none observed
> Test gaps: none
> Verification strength (ACs): 4 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: 4 ACs need a real browser check, Playwright evidence or RISK-ACCEPT

**Not ready for `/release`.** The story should stay at `releaseReady: false`, `health: amber`.

This was an inline-bundle run, so no artefact was saved, and no pipeline state, timing record or deferred item was written.