# Definition of Done: prf.3, Read-only user profile view

**Verdict: INCOMPLETE ❌**

This run uses inline artefacts (eval mode), so I have not saved an artefact file or updated `pipeline-state.json`. I also have no tools to run commands or read the repository, so I could not run `node scripts/check-source-issue-closure.js`. The checks below rely only on the PR description, the test plan summary, and the story as provided.

**Story:** Read-only user profile view (prf.3), feature User Profile Management, epic Profile and Account Settings
**PR:** #227, merged 2026-05-15
**Checked on:** 2026-12-30
**ACs to check:** 3
**Tests from plan:** 5 (T1–T5)

## Decisions taken (non-interactive)

- **Scope deviation (Step 3):** Recorded as a deviation and not accepted. Recommended option: revert, or move the avatar work to prf.4 under a formal decision. Non-interactive default: treat as a blocking deviation.
- **AC1 failure (Step 2):** Recommended option: create a follow-up story to remove the avatar control from `/profile`. Option 2 (RISK-ACCEPT) is not appropriate because the AC explicitly says no edit controls are visible.
- **Source issue:** Not checked (no shell access). Recorded as "not checked".

## AC coverage

| AC | Status | Evidence | Verification strength |
|----|--------|----------|-----------------------|
| AC1: read-only display of name, email, role, created date; no edit controls visible | ❌ | T1 and T2 pass against `ProfileView.tsx`. But the PR states that `AvatarUpload.tsx` was wired to the profile page. An avatar upload control is an edit control, so the "no edit controls" clause is likely violated on the live `/profile` page. T2 tests the component, not the page, so it cannot detect this. | `unit` only. Browser-observable visibility claim with no UI evidence, so the UI-evidence gate fails regardless. |
| AC2: skeleton while loading; replaced within 300ms of the response | ⚠️ | T3 (skeleton renders during fetch) and T4 (data replaces skeleton) cover the states. Nothing measures the 300ms bound. | `unit` for the states. The timing claim is unverified. |
| AC3: unauthenticated visit to `/profile` redirects to `/login?returnTo=/profile` | ✅ | T5 passes. | `unit`. Redirect logic is not browser-visual, so this tag is sufficient. |

**ACs satisfied:** 1 of 3 (AC3). AC1 is ❌ and AC2 is ⚠️.

## Out-of-scope check (Step 3): scope deviation ❌

The story's Out of Scope section excludes "Profile photo / avatar upload — deferred to prf.4." PR #227 wires `AvatarUpload.tsx` to the profile page and uses `/api/users/avatar`. The PR says the change was made to "connect" an existing spike file. That is a shipped deviation from an explicit exclusion, and it was not in the test plan.

The PR also adds no tests for the avatar wiring. The only test file listed is `tests/ProfileView.test.tsx`. Avatar code is therefore live with no test coverage, and it touches an existing API.

Record for `/trace`: scope deviation, avatar upload shipped in prf.3, deferred to prf.4.

## Test plan coverage (Step 4)

- T1–T5 are implemented and the PR reports 5/5 passing. I have no CI run output to confirm this.
- No CSS-layout-dependent gaps in the test plan, so the layout audit does not apply. `layoutGapsAtMerge: false`.
- Coverage gap: the avatar upload added in the PR has no tests (see above).

## NFR check (Step 5)

Story NFRs: "None — reviewed 2026-05-11." No feature NFR profile was provided, so I used the story fields. Recorded as **not applicable**.

## Metric signal (Step 6)

No metric context was included in the bundle, so I cannot tell which feature metrics list prf.3 as a contributing story. **Not assessed.** Follow-up: confirm the metric mapping and capture the measurement-ready answer. If prf.3 is measurement-ready, record a signal. If not, record `not-yet-measured` with an evidence note and self-register the deferral.

## Feature-level checks

- All stories in the feature are not known from this input, so I cannot confirm whether this completes the feature. Do not run `/release` until `/trace` has been run for the whole feature after this DoD.
- Verification-strength tally for this story: 2 `unit`, 0 `integration-real-code`, 0 `live-verified`, 0 `production-observed`.
- UI-evidence gate: 2 ACs (AC1, AC2) describe browser-observable behaviour. Neither has a real browser check, Playwright evidence, or RISK-ACCEPT. Both are blocked from ✅.

## Completion output

> **Definition of done: INCOMPLETE ❌**
>
> ACs satisfied: 1/3 (AC1 ❌, AC2 ⚠️, AC3 ✅)
> Deviations: 1 recorded (scope: avatar upload shipped in prf.3, excluded from scope)
> Test gaps: 1 (avatar upload code has no tests)
> Verification strength: 2 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: 2 ACs need a real browser check, Playwright evidence, or RISK-ACCEPT before ✅
> Source issue: not checked (no shell access in this run)
> Metrics: not assessed (no metric context supplied)
> NFRs: not applicable (none defined)
>
> **Follow-up actions:**
> 1. **Revert or relocate the avatar wiring** (blocking). Remove `AvatarUpload` from the `/profile` page, or move it to prf.4 under a formal decision. Then re-run DoD.
> 2. **Verify AC1 in a real browser** on `/profile`. Confirm whether any upload or edit control is visible. Add a page-level test (not only a `ProfileView` component test) asserting no edit controls are present.
> 3. **Verify AC2's 300ms bound** with a real measurement, or record it as a RISK-ACCEPT in `/decisions` naming the gap.
> 4. **Add tests** for any avatar code that remains in the PR, or document the decision to exclude it.
> 5. **Check the source issue closure** when shell access is available (`node scripts/check-source-issue-closure.js`).
> 6. **Confirm the metric mapping** for prf.3 and capture the measurement-ready answer.
> 7. **Run `/trace` for the feature** after the above is resolved, before `/release`.
>
> **Pipeline state:** not updated (eval mode). When the state is written in a live run, set `dodStatus` to `incomplete`, `releaseReady` to `false`, `health` to `red`, and record the scope deviation in `blocker`.