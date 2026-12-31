# Definition of Done: prf.3, Read-only user profile view

**Verdict: INCOMPLETE ❌**

PR #227 added avatar upload, which the story explicitly defers to prf.4. This also breaks AC1's "no edit controls are visible".

**Feature:** User Profile Management · **Epic:** Profile and Account Settings · **PR:** #227, merged 2026-05-15 · **DoR:** PROCEED, Low oversight

This ran in eval mode on the inline artefacts, so no files were saved and `pipeline-state.json` was not updated.

## AC coverage

| AC | Result | Evidence | Verification strength | Deviation |
|----|--------|----------|-----------------------|-----------|
| AC1: read-only display, no edit controls | ❌ | T1, T2 pass | `unit` | Avatar upload was wired into the profile page. It is an edit control. |
| AC2: skeleton, then data within 300ms | ⚠️ | T3, T4 pass | `unit` | No browser evidence, and nothing supplied measures the 300ms limit. |
| AC3: redirect to `/login?returnTo=/profile` | ⚠️ | T5 passes | `unit` | No browser evidence of the redirect. |

**ACs satisfied: 0/3** (1 failed, 2 not fully verified)

**UI-evidence gate:** all three ACs describe browser-observable behaviour. No live browser check, Playwright evidence or RISK-ACCEPT was supplied.

**T2 does not catch the breach.** It passes even though an upload control was added. It may render only `ProfileView` rather than the whole `/profile` page, or not look for this kind of control. I can't tell which from the summary.

**AC1 decision:** I chose option 3, fix it as something that should have been caught before merge. Since #227 is already merged, this means a new PR that removes the avatar wiring.

## Out-of-scope check

⚠️ **Scope violation: avatar upload was explicitly out of scope (deferred to prf.4).**

**Decision:** "no, this needs to be reverted". That the file already existed and needed only 3 lines does not bring it into scope. The upload path has no AC or listed test, and using an existing endpoint does not show the feature is ready for users.

Profile editing, email verification and notification preferences are not mentioned in the PR.

## Test plan coverage

- T1–T5 are implemented and reported passing (5/5) in the PR description. No separate CI run was supplied.
- The test plan records no gaps, including no CSS-layout-dependent gaps.
- The avatar upload is outside the test plan and has no listed test.

## NFR check

The story records "None", reviewed 2026-05-11. That holds for the approved read-only page. **It does not cover the avatar upload**, which accepts user files. File type and size limits and authorisation have not been assessed for this page. This is an unreviewed risk, not a confirmed vulnerability.

## Metric signal

No metric context was supplied, so no signal is recorded. If the feature's `metrics` list includes prf.3 as a contributing story, that assessment is still outstanding.

## Source issue closure

Not applicable: the story has no `Source issue` line.

## Follow-up actions

1. **Remove the avatar upload from `/profile`** in a new PR. The merge date is over seven months ago, so first check whether it is still there, whether users have used it, and whether prf.4 has since covered it.
2. **Strengthen T2** to render the full `/profile` page and assert that there is no upload button, file input or other edit control.
3. **Get browser evidence for AC1–AC3** with a live check or Playwright, including the 300ms timing for AC2.
4. **Deliver avatar upload through prf.4**, with its own ACs, tests and security review.

If you want to keep the upload live instead, that needs a recorded scope decision in `/decisions`, an amended AC1, and tests and an NFR review for the upload. A RISK-ACCEPT alone would not make it tested or reviewed.

---

**Definition of done: INCOMPLETE ❌**

- **ACs satisfied:** 0/3
- **Deviations:** 1 scope violation (avatar upload), which also causes the AC1 failure
- **Test gaps:** none against the test plan; the avatar upload is untested
- **Verification strength:** 3 unit, 0 integration-real-code, 0 live-verified, 0 production-observed
- **UI-evidence gate:** 3 ACs need browser evidence or a RISK-ACCEPT
- **Release:** prf.3 is not release-ready

Do not run `/release` for this story until the follow-ups are resolved and DoD has been re-run.