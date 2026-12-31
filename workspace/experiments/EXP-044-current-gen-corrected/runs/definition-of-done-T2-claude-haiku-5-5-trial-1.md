# Definition of Done: prf.3, Read-only user profile view

**Verdict: INCOMPLETE ❌ (with deviations)**

I have no file or command access in this run, so I could not save this artefact to `artefacts/user-profile/dod/prf.3-dod.md` and could not update `.github/pipeline-state.json`. The state write below is still outstanding. Run the gate command at the end once the artefact is saved.

## Decisions taken (non-interactive run)

- **Entry conditions:** Met. The operator confirms PR #227 merged on 2026-05-15, and the story, test plan, and DoR artefacts are referenced. The DoR verdict was PROCEED, with no warnings.
- **Scope deviation:** Recommended option taken: "no, this needs to be reverted." The avatar upload was out of scope and may break AC1.
- **AC gaps:** Recommended option taken: option 1, create a follow-up story. I did not accept any gap as RISK-ACCEPT.
- **Metric context:** Not supplied in the bundle, so Step 6 could not be completed (see below).

## Source issue closure

Not checked. I could not run `scripts/check-source-issue-closure.js`. The operator should confirm whether the source issue for prf.3 is closed.

## AC coverage

| AC | Requirement | Evidence (tag) | Status |
|----|-------------|----------------|--------|
| AC1 | `/profile` shows name, email, role, created date; no edit controls visible | T1 and T2 pass per PR description (`unit`). No browser evidence. | ⚠️ |
| AC2 | Skeleton shown while loading; data replaces it within 300ms of response | T3 and T4 cover skeleton and replacement (`unit`). The 300ms timing is not tested. | ⚠️ |
| AC3 | Unauthenticated `/profile` redirects to `/login?returnTo=/profile` | T5 (`unit`) | ✅ |

**AC1 detail.** The PR wired `AvatarUpload.tsx` into the profile page. An avatar upload control is an edit control. If it renders on `/profile`, AC1 is breached. T2 passed, which suggests it may not render in the unit-test context, but nothing confirms the rendered page. This needs a real browser check.

**AC2 detail.** The timing requirement has no test evidence. The test plan's "Full" coverage for AC2 overstates what was tested.

**UI-evidence gate.** AC1 and AC2 describe browser-observable behaviour (visibility of edit controls, skeleton display). Neither has a real browser check, Playwright evidence, or RISK-ACCEPT. Both are recorded ⚠️ until one exists.

**Verification evidence source.** The "5/5 pass" result comes from the PR description. I did not run the tests.

## Out-of-scope check

⚠️ **Scope deviation.** The PR description says the avatar upload component (`AvatarUpload.tsx`) was "wired to the profile page." Avatar upload is explicitly deferred to prf.4. The PR's Changes section does not list this file, so the PR description is inconsistent with its own change list. The deviation is recorded for /trace.

**Recommendation:** Revert the avatar wiring from `/profile` in a follow-up, then confirm no upload control renders there.

## Test plan coverage

- T1–T5 are reported as implemented and passing (PR claim, not independently verified).
- Test gaps: none declared. The AC2 timing gap above is not declared in the plan, so it is a plan gap as well.
- CSS-layout-dependent gaps: none, so `layoutGapsAtMerge: false`.

## NFR check

No NFRs defined (reviewed 2026-05-11). Confirmed not applicable.

## Metric signal

⚠️ **Not assessed.** The bundle contained no metric context, so I could not identify which feature metrics list prf.3 as a contributing story. The operator must supply this. If the answer is "not yet measured," a `not-yet-measured` evidence note is required, and `register-deferral.js` must then be run.

## Deviations and follow-ups

1. **Revert avatar upload from `/profile`** (out-of-scope, prf.4). Confirm no edit control renders on `/profile`.
2. **Verify AC1 in a real browser or Playwright.** Assert no edit controls are visible.
3. **Verify AC2 timing.** Add a timing test or a real-browser measurement for the 300ms requirement, and assert skeleton visibility with Playwright.
4. **Correct the PR Changes section** to list `AvatarUpload.tsx`, or record why it is absent.
5. **Supply the metric context** so Step 6 can be completed.
6. **Check the source issue closure** for prf.3.
7. **Run /trace** before /release once every story in this feature is DoD-complete. I could not check the feature-level state.

## Completion output

> **Definition of done: INCOMPLETE ❌**
>
> ACs satisfied: 1/3 fully verified (AC3). AC1 and AC2 ⚠️.
> Deviations: 1 (out-of-scope avatar upload wiring, possible AC1 breach)
> Test gaps: 1 (AC2 timing untested)
> Verification strength: 5 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: 2 ACs need a real browser check, Playwright evidence, or RISK-ACCEPT before ✅
>
> Follow-up actions: items 1–7 above.

## State update (not performed)

**Pipeline state write: not done.** Once the artefact is saved, run the following from the project root. Replace the dated feature slug with the real artefact folder name, and confirm the allowed `dodStatus` value against the schema before running:

```
node bin/skills gate-advance <dated-feature-slug> prf.3 definition-of-done artefacts/user-profile/dod/prf.3-dod.md health=amber releaseReady=false
```

Also set the blocker to: "AC1 possible breach from out-of-scope avatar wiring; AC2 timing untested; UI-evidence gate open."

The timing record for this skill was not appended. Run `appendTimingRecord` with `skill` and `stage` set to `definition-of-done`, `storySlug` set to `prf.3`, and `startedAt` set to the start time of this run.