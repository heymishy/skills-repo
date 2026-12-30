# Definition of Done: prf.3, Read-only user profile view

**Verdict: INCOMPLETE ❌**

PR #227 shipped avatar upload on the profile page. This breaks AC1 ("No edit controls are visible") and the story's out-of-scope list (avatar upload is deferred to prf.4).

**Story:** prf.3 (User Profile Management / Profile and Account Settings)
**PR:** #227, merged 2026-05-15
**DoD date:** 2026-12-30
**DoR:** PROCEED, Low oversight, no warnings

## AC coverage

| AC | Result | Verification strength | Evidence and gaps |
|----|--------|----------------------|-------------------|
| AC1: read-only display, no edit controls | ❌ Not satisfied | `unit` | T1 and T2 are reported passing, but the PR description says avatar upload was wired into the profile page, which is an edit control. |
| AC2: skeleton, then data within 300ms | ⚠️ Not fully verified | `unit` | T3 and T4 cover the skeleton and its replacement. Nothing shown measures the 300ms limit, and there is no browser evidence. |
| AC3: redirect to `/login?returnTo=/profile` | ⚠️ Not fully verified | `unit` | T5 is reported passing. There is no evidence of the redirect in a real browser. |

**ACs satisfied: 0/3** (1 failed, 2 need browser evidence)

**UI-evidence gate:** all three ACs describe browser-observable behaviour. The material supplied shows no real browser check, Playwright evidence or RISK-ACCEPT, so none can be marked ✅.

**T2 did not catch the violation.** It may render `ProfileView` without the page that mounts the avatar component, or it may only look for inputs that are visible. I haven't seen the code, so I can't tell which.

**AC1 decision:** I recommend **option 3, reopen**. As the PR is already merged, that means a follow-up PR that removes the avatar wiring. I don't recommend accepting it as a risk, because it contradicts both the AC and the planned split with prf.4.

## Out-of-scope check

⚠️ **Scope deviation: avatar upload was explicitly out of scope.**

My choice is **"no, this needs to be reverted"**.

- **Unplanned write path:** a page specified as read-only can now upload through `/api/users/avatar`.
- **Untested:** none of T1–T5 is described as covering upload.
- **Unreviewed origin:** the component was only partially implemented in an earlier spike. "3 lines to connect" says nothing about whether it is finished or safe.
- **Incomplete PR record:** the avatar change appears under Notes, but not under Summary or Changes.

Editing name or email, email verification and notification preferences are not mentioned as implemented.

## Test plan coverage

- T1–T5 are reported as implemented and passing (5/5). I did not run them, and no separate CI result was supplied.
- The test plan records no gaps, including no CSS-layout-dependent gaps.
- Avatar upload has no coverage in the plan.

## NFR check

The story records "NFRs: None", reviewed 2026-05-11. That is accepted for the read-only page as scoped. **It does not cover file upload.** If upload stays live for any period, check its authorisation, file type and size limits, and image storage.

## Metric signal

No metric context was supplied, so no signal was assessed or recorded.

## Source issue closure

Not checked. No source issue was supplied and I can't run commands here.

## Follow-up actions

1. **Remove the avatar upload from `/profile`** in a new PR. This is urgent because the change is already merged. Keep the component for prf.4 if it's useful.
2. **Strengthen T2** so it renders the whole `/profile` page and checks for any edit control, including buttons and hidden file inputs.
3. **Add browser or Playwright evidence** for AC1–AC3, including the 300ms timing in AC2.
4. **Log the deviation in `/decisions`** and note the existing `AvatarUpload.tsx` in prf.4.
5. **Re-run `/definition-of-done`** after the fix merges.

---

> **Definition of done: INCOMPLETE ❌**
>
> ACs satisfied: 0/3
> Deviations: 1 (avatar upload, which also causes the AC1 failure)
> Test gaps: none against the plan; avatar upload is untested
> Verification strength: 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: 3 ACs need a real browser check, Playwright evidence or RISK-ACCEPT

**This story is not ready for `/release`.** No artefact was saved and `pipeline-state.json` was not updated, as this was run from inline material. No timing record was written either.