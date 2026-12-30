# Definition of Done: prf.3 Read-only user profile view

**Definition of done: INCOMPLETE ❌**

PR #227 wired avatar upload into a page that AC1 requires to be read-only. The story also explicitly deferred that feature to prf.4. Remove or disable the control before release.

**PR:** #227, merged 2026-05-15 | **DoD date:** 2026-12-30 | **DoR:** PROCEED, Low oversight
**ACs to check:** 3 | **Tests from plan:** 5

*This is an inline bundle, so I skipped the Step 1 confirmation and saved no files or pipeline state. I judged the PR description, not the code, CI run or live page.*

## AC coverage

| AC | Status | Evidence | Strength | Finding |
|----|--------|----------|----------|---------|
| AC1: read-only display, no edit controls | ❌ Not satisfied | T1, T2 reported passing | `unit` | The four fields are reported as rendering, but avatar upload is an edit control on the same page. |
| AC2: skeleton, then data within 300ms | ⚠️ Not fully verified | T3, T4 reported passing | `unit` | T4 checks that data replaces the skeleton. Nothing supplied shows the 300ms limit was asserted. There is no browser evidence. |
| AC3: unauthenticated redirect | ⚠️ Not fully verified | T5 reported passing | `unit` | T5 covers the redirect and `returnTo` parameter, but there is no evidence against real auth and routing. |

**Fully satisfied: 0/3.** AC2 and AC3 have evidence gaps, not known defects.

**Why T2 passing does not rescue AC1:** T2 checks for "no edit input elements", yet the PR says an upload control was added. T2 may render `ProfileView` without the page-level wiring, or its selector may miss the upload control. Check this, because the test does not currently protect AC1.

**AC1 decision: option 1, create a follow-up story.** The PR is already merged, so it cannot be reopened. Risk acceptance would leave the story's core read-only promise broken.

**UI-evidence gate: not met.** All three ACs describe browser-observable behaviour. No browser check, Playwright evidence or RISK-ACCEPT was supplied.

## Out-of-scope check

> ⚠️ **Scope deviation: avatar upload was explicitly out of scope (deferred to prf.4).**

- **The size of the change does not matter.** Three lines of wiring exposed a new user-facing write capability.
- **It bypassed the pipeline.** No upload ACs or tests were supplied, and the DoR covered a read-only story.
- **The code came from a partial spike.** Its production readiness is unknown.
- **The PR's change list omits it.** It appears only under Notes, so reviewers could have missed it.

**Decision: "no - this needs to be reverted".** Remove only the avatar wiring and keep the rest of the PR. First check whether prf.4 has since shipped, as removal could break approved work. If it has, reconcile AC1 with prf.4 instead.

No profile editing, email verification or notification preferences work is described in the PR.

## Test plan coverage

| Check | Result |
|-------|--------|
| Planned tests implemented | 5/5, per the PR description |
| Tests passing | 5/5, per the PR description; no CI link supplied |
| AC2 300ms limit | ⚠️ No evidence of an assertion, although the plan says "Full" |
| T2 effectiveness | ⚠️ Did not catch the upload control |
| Avatar upload | ⚠️ No tests identified |
| CSS-layout-dependent gaps | None declared; no RISK-ACCEPT needed on that basis |

**Test gap decision: option 2, create follow-ups** rather than accept the gaps.

## NFR check

- **Story as specified:** ✅ No NFRs defined, reviewed 2026-05-11.
- **What shipped:** ⚠️ That review covered a read-only page. Upload raises unreviewed questions about file type and size validation, authorisation, malicious content, and image storage and privacy. An existing endpoint does not show that these were addressed.

## Metric signal

No metric context was supplied, so **no signal is recorded**. Check the feature's `metrics` array for any metric listing prf.3 as a contributing story.

## Source issue closure

**Not checked.** No source issue was included.

## Deviations

| # | Deviation | Severity |
|---|-----------|----------|
| D1 | Edit control present on the read-only page, breaching AC1 | High |
| D2 | prf.4 scope shipped without its own story, tests or DoR | High |
| D3 | Upload capability not covered by the NFR review | High until reviewed |
| D4 | AC2 300ms limit not evidenced | Medium |
| D5 | UI-evidence gate not met for AC1, AC2 and AC3 | Medium |

## Follow-up actions

Owners need to be assigned.

**Before release**
1. **Check exposure.** The PR merged over seven months ago. Establish whether it was deployed and whether `/api/users/avatar` received uploads from this page. If so, review the security of the endpoint and stored files.
2. **Remove or disable the avatar wiring**, subject to the prf.4 check above.
3. **Strengthen T2** to render the full `/profile` page and fail if any edit or upload control appears.
4. **Add a timing assertion for AC2**, measured from API response to rendered data.
5. **Verify all three ACs in a real browser** or with Playwright, including the signed-out redirect.

**Process**

6. **Route avatar upload through prf.4**, with its own ACs, tests, security NFRs and DoR. The spike can be an input.
7. **Record the scope deviation in `/decisions`** and carry it into `/trace`.

## Completion summary

> **Definition of done: INCOMPLETE ❌**
>
> **ACs satisfied:** 0/3 (1 failed, 2 not fully verified)
> **Deviations:** 5 recorded
> **Test gaps:** 3 (T2 effectiveness, AC2 timing, untested avatar upload)
> **Verification strength:** 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> **UI-evidence gate:** 3 ACs need browser evidence or a RISK-ACCEPT
> **Release ready:** No

**Pipeline state was not updated.** When it is recorded, set `releaseReady: false` and do not mark `dodStatus` as `complete` on this result.

**Do not proceed to `/release`.** Complete actions 1–5, then re-run `/definition-of-done`. The feature-completion trace check and playback capture do not apply while this story is incomplete.