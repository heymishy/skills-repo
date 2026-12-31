# Definition of Done: dash.6, Dashboard date range filter

**Verdict: COMPLETE ✅**
**Feature:** Analytics Dashboard | **Epic:** Reporting and Filtering
**PR:** #238, merged 2026-05-15 | **Assessed:** 2026-12-31
**DoR:** PROCEED, no warnings, Low oversight

This is an inline-bundle run, so no artefact was saved and no pipeline state was updated. I took "yes" at the Step 1 confirmation.

## AC coverage

| AC | Status | Verification strength | Evidence | Deviation |
|----|--------|----------------------|----------|-----------|
| AC1: Apply updates all panels and shows the filter label | ✅ | `live-verified` | Staging Playwright run showed panels and "From [start] to [end]" updating; T1, T2 | None |
| AC2: Inverted range is rejected | ✅ | `live-verified` | Error appeared and no filter was applied on staging; T3, T4 cover the validation and no API call | None |
| AC3: Reset returns to last 30 days | ✅ | `live-verified` | Confirmed on staging; T5, T6 cover the panel refresh | None |
| AC4: Range is kept in the URL and reapplied on reload | ✅ | `live-verified` | Range stayed in the URL and was reapplied after reload on staging; T7, T8 | None |

**UI-evidence gate:** satisfied for all four ACs by the real-browser run against staging, with screenshots attached to the PR. I am relying on the bundle's account and have not viewed the screenshots.

## Out-of-scope check
✅ No violations found. The PR description shows no preset shortcuts, saved filters, period comparison or CSV export. Reset to the 30-day default is required by AC3. This check is based on the PR's change list, not the diff.

## Test plan coverage
- **Tests:** T1–T9 implemented, 9/9 passing, with no test gaps.
- **CSS-layout-dependent gaps:** none, so no RISK-ACCEPT is needed.
- **To confirm:** the PR reports passing results but does not explicitly say they ran in CI.
- **To confirm:** the PR lists T9 inside `tests/DateRangePicker.test.tsx`, while the test plan describes it as Playwright timing in the integration environment. Check where it actually lives and whether it runs in CI.

## NFR check

| NFR | Status | Evidence |
|-----|--------|----------|
| NFR-1: panels updated within 2 s for ranges up to 12 months | ✅ | T9: 12-month range took 1,340 ms in the integration environment |

This is evidence from the integration environment, not production. No feature-level NFR profile was included, so I assessed the story's NFR.

## Metric signal

**M1: Dashboard user engagement (weekly active dashboard sessions)**
- **Signal:** `not-yet-measured`
- **Evidence note:** The supplied metric state says there was insufficient data for a weekly cohort after the 2026-05-12 launch. No later result was supplied.
- **Date measured:** null

⚠️ **The M1 check appears overdue.** It was due two weeks after merge, about 2026-05-29, which is seven months ago. "Insufficient data" is unlikely to still be true.

The story's expected effect is longer sessions, but M1 counts weekly active sessions. M1 alone may not show whether the date filter had that effect.

## Source issue closure
Not checked. The bundle names no source issue.

## Follow-up actions
These do not change the verdict.
1. Measure M1 now and record the result and date.
2. Decide whether session length needs its own measure.
3. Confirm the CI run and T9's location.
4. Register the metric deferral from the project repository root, unless you measure M1 first:
   ```bash
   node scripts/register-deferral.js --hook unmeasured-benefit-metric \
     --metric "Dashboard user engagement (weekly active dashboard sessions)" \
     --evidence "Insufficient weekly cohort data at last recorded state; no later result supplied; post-merge check due 2026-05-29" \
     --feature analytics-dashboard --story dash.6
   ```

---

> **Definition of done: COMPLETE ✅**
> ACs satisfied: 4/4
> Deviations: None
> Test gaps: None
> Verification strength: 0 unit / 0 integration-real-code / 4 live-verified / 0 production-observed
> UI-evidence gate: passed

**Before /release:** I could not check whether every story in Analytics Dashboard is DoD-complete. If they all are, run `/feature-playback`'s capture steps, then `/trace` if there is no report dated on or after this DoD. If stories remain, process those first.