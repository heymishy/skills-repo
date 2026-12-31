# Definition of Done: dash.6 Dashboard date range filter

**Verdict: COMPLETE ✅** (one follow-up action: M1 metric signal not yet recorded)

## Entry conditions

- PR #238 merged 2026-05-15, confirmed in the bundle.
- Story artefact, test plan, and DoR artefact (verdict PROCEED, no warnings) all present.

## Source issue closure

Not checked. The bundle does not give a source issue reference. If one exists, run `node scripts/check-source-issue-closure.js` in the project repository.

## AC coverage

| AC | Requirement | Evidence | Verification strength | Status |
|----|-------------|----------|-----------------------|--------|
| AC1 | Apply updates all panels to the selected range; filter bar shows "From [start] to [end]" | T1, T2; live Playwright run on staging confirmed panels and label | live-verified | ✅ |
| AC2 | Start after end shows inline "Start date must be before end date"; no filter applied | T3, T4 (no API call on invalid range); live run confirmed error and no filter applied | live-verified | ✅ |
| AC3 | Reset reverts to last 30 days and refreshes panels | T5, T6; live run confirmed | live-verified | ✅ |
| AC4 | Range in URL as `?from=YYYY-MM-DD&to=YYYY-MM-DD`; reapplied on reload | T7, T8; live run confirmed URL persistence and reload | live-verified | ✅ |

**Deviations:** None. The PR describes the inline error placement (AC2) and the URL sync method (AC4), and both match the ACs.

**UI-evidence gate:** AC1 and AC2 depend on browser-visible behaviour. The live Playwright run in a real browser against staging satisfies the gate, so no RISK-ACCEPT is needed. The screenshots are attached to PR #238. I have not inspected them.

## Out-of-scope check

No violations found. The PR files and description cover only the date picker, filter bar label, date filter hook, dashboard wiring, and tests. None of the four out-of-scope items (presets, saved filters, comparison, CSV export) appear in the change set.

## Test plan coverage

- Nine tests (T1–T9) listed and reported as passing (9/9).
- No test plan gaps.
- No CSS-layout-dependent gaps, so `layoutGapsAtMerge: false`.

## NFR check

- **NFR-1 (≤ 2 s for a 12-month range):** Measured at 1,340 ms (T9, Playwright timing, integration environment). This meets the threshold with margin. ✅ Verification strength: integration-real-code.
- **Note:** The timing was taken in the integration environment, not staging. The 660 ms margin makes this low risk, but staging timing was not captured. No nfr-profile.md was supplied, so story-level NFRs were used. No security, data residency, or compliance NFRs apply to this story.

## Metric signal

**M1 (Dashboard user engagement):** `not-yet-measured`
- **Evidence note:** No M1 session data was included in the bundle. The feature launched 2026-05-12 and the two-week post-merge check window has passed, so M1 should now be measurable. Signal is recorded as not-yet-measured because no data was supplied; no signal was inferred.
- **Date measured:** null
- **Follow-up:** pull the M1 weekly active dashboard session figures and record the signal. Do not record a signal from memory or estimate.

## Follow-up actions

1. **Pull M1 data and record the signal** for dash.6. Owner: whoever holds feature analytics.
2. **Capture staging timing for NFR-1** (optional). The current measurement is from the integration environment.
3. **Confirm the source issue** and close it if it exists (not checked here).

## Notes on this run

This run used eval mode, so I did not save the artefact, update `pipeline-state.json`, or register the deferred item for the not-yet-measured metric. These steps must be done in a normal run:

- Register the deferred item: `node scripts/register-deferral.js --hook unmeasured-benefit-metric --metric "Dashboard user engagement (M1)" --evidence "No M1 session data supplied; feature launched 2026-05-12; measurement window elapsed, pull data to record signal" --feature analytics-dashboard --story dash.6`
- Story state for dash.6: `stage: definition-of-done`, `dodStatus: complete`, `prStatus: merged`, `health: green`, `releaseReady: true`, `layoutGapsAtMerge: false`.
- Feature trace check: I cannot tell whether every story in the Analytics Dashboard feature is DoD-complete. If they are, run `/trace` before `/release`.