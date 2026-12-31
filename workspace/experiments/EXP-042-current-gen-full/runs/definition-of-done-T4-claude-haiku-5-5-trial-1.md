# Definition of Done: dash.6 (Dashboard date range filter)

**Verdict: COMPLETE WITH DEVIATIONS**

This run was non-interactive and eval mode applied: the bundle was treated as satisfying the entry conditions, no interactive prompts were asked, and no artefacts were saved or pipeline state written. Where the skill asked for a choice, I took the recommended option, noted below.

## Run notes

- **Entry conditions:** met by the inline bundle. PR #238 is stated as merged on 2026-05-15, and the story, test plan, and DoR artefacts are referenced.
- **Source issue:** no `Source issue` line was supplied, and `check-source-issue-closure.js` cannot run in this session. Recorded as *not checked*.
- **Metric measurement gate:** I chose "not yet" for M1 (see Metric signal below).
- **Deferred-item registration and `gate-advance`:** not run, because eval mode forbids state writes. They are listed under State update.

## Story and PR

- **Story:** dash.6, Dashboard date range filter (Analytics Dashboard / Reporting and Filtering)
- **PR:** #238, merged 2026-05-15
- **ACs to check:** 4
- **Tests from plan:** 9 (T1–T9), reported 9/9 passing

## AC coverage

Verification-strength tags are inferred from the test file location (`tests/DateRangePicker.test.tsx`) and the test descriptions in the bundle. The bundle does not state whether these tests use mocked dependencies, so I tag them as `unit` and note the uncertainty.

| AC | Evidence | Tag | Status |
|----|----------|-----|--------|
| AC1 | T1 (range applied to panels), T2 (filter bar "From X to Y" label) | `unit` | ⚠️ Functionally covered. The claims "all panels update" and "label displayed" are browser-observable, and no real browser check or Playwright visibility assertion is recorded. |
| AC2 | T3 (inverted range shows error), T4 (no API call on invalid range) | `unit` | ⚠️ Functionally covered. "Error appears inline below the picker" is a visibility and layout claim with no browser evidence. |
| AC3 | T5 (Reset to 30-day default), T6 (panels refresh) | `unit` | ⚠️ Functionally covered. The panel refresh is browser-observable and not verified in a browser. |
| AC4 | T7 (URL params set on Apply), T8 (reload reapplies filter) | `unit` | ⚠️ Functionally covered. The "preserved on page refresh" claim is a real browser reload behaviour. A unit test is weaker evidence than the claim (see verification-strength rule). |

**Rationale for ⚠️ on all four:** each AC describes browser-observable behaviour. The UI-evidence gate requires one of: a real browser check, Playwright evidence asserting visible state, or a RISK-ACCEPT in `decisions.md`. The only Playwright test (T9) asserts timing, not visible state. No RISK-ACCEPT is recorded. The tests are probably sound, but the ACs are not verified against the real rendered UI, so I cannot mark them ✅.

## Out-of-scope check

No violation found. The PR touches only the date picker, filter bar label, filter hook, dashboard wiring, and tests. It contains no preset shortcuts (dash.7), saved filters (dash.8), period comparison (dash.9), or CSV export.

## Test plan coverage

- All 9 planned tests are reported implemented and passing.
- The plan records no gaps.

## Layout gap audit

- The test plan has no `CSS-layout-dependent` gaps, so `layoutGapsAtMerge: false`.
- However, AC2 specifies the error renders **inline below the date picker**, which is a layout claim. It is not recorded as a layout gap, which seems inconsistent. I recommend the operator confirm this during the browser check below.

## NFR check

**NFR-1 (≤ 2 s, up to 12 months): met.** T9 measured 1,340 ms for a 12-month range using Playwright timing, against the integration environment. This is within the 2,000 ms target and covers the upper bound of the range. Tag: `integration-real-code`. This is not a production measurement, so it does not establish production performance.

## Metric signal

**M1, Dashboard user engagement: `not-yet-measured`**
- **Evidence note:** No M1 weekly session data was supplied in the bundle, so the session-length effect of dash.6 cannot be assessed. The two-week check point from the metric context (around 2026-05-29) has passed, so the measurement is overdue and should be pulled from the analytics source.
- **Date measured:** null

This is not a verdict on whether the filter helps engagement. It records that no observation is available here.

## Source issue closure

Not checked. No source issue was supplied, and the closure script cannot run in this session.

## Completion output

> **Definition of done: COMPLETE WITH DEVIATIONS**
>
> ACs functionally covered by tests: 4/4
> ACs verified in a real browser or Playwright visible-state check: 0/4
> NFRs met: 1/1 (integration-environment evidence)
> Deviations: 1 (UI-evidence gap on AC1–AC4)
> Test gaps: none recorded
> Verification strength: 4 unit / 1 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: 4 ACs need a real browser check, Playwright visible-state evidence, or RISK-ACCEPT before ✅
>
> **Follow-up actions:**
> 1. Run a real browser check (or add Playwright visible-state assertions) for AC1 (panel updates and filter label), AC2 (inline error visibility and placement), AC3 (Reset and panel refresh), and AC4 (URL preserved across reload). Alternatively, log a RISK-ACCEPT in `decisions.md` naming the gap.
> 2. Confirm whether the AC2 inline-below-picker placement is a layout-dependent claim that should be recorded as a gap.
> 3. Pull M1 weekly session data for the post-merge window and record the signal. The check was due around 2026-05-29.
> 4. Confirm whether the T1–T8 tests use mocked dependencies, and update the verification tags if they do not.

## Recommended releaseReady decision

`releaseReady: false` and `health: amber`, because the verdict carries a deviation. Clearing the browser-verification follow-up would allow this to move to `releaseReady: true`.

## State update

**Not performed (eval mode).** If this were a live run, the following would be written:

- `dash.6`: `stage: definition-of-done`, `dodStatus: complete`, `prStatus: merged`, `health: amber`, `releaseReady: false`, with the deviation noted in `blocker`
- `layoutGapsAtMerge: false`, `layoutGapsRiskAccepted: false`
- M1: `signal: not-yet-measured`, evidence note as above, `lastMeasured: null`
- A `deferred-item` record for M1 via `scripts/register-deferral.js --hook unmeasured-benefit-metric`
- Guardrail entries for NFR-1 set to `met`, with `assessedBy: /definition-of-done`
- Epic "Reporting and Filtering" stays `in-progress` unless all of its other stories are complete, which the bundle does not show

The DoD artefact would be saved to `artefacts/analytics-dashboard/dod/dash.6-dod.md`. Feature-completion trace and playback checks are not applicable from this bundle, since the status of the other stories is unknown.