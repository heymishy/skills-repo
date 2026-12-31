# Definition of Done: prf.3 Read-only user profile view

**Verdict: INCOMPLETE ❌ (not release-ready)**

PR #227 shipped avatar upload, which the story defers to prf.4. This breaks AC1 ("No edit controls are visible") as well as the scope boundary. AC2 and AC3 have unit-test evidence only, which can't close them under the UI-evidence gate.

| | |
|---|---|
| **Story / feature / epic** | prf.3 / User Profile Management / Profile and Account Settings |
| **PR** | #227, merged 2026-05-15 |
| **DoR** | PROCEED, no warnings, Low oversight |
| **Assessed** | 2026-12-31 |
| **Evidence basis** | Supplied artefacts and PR description only. I did not inspect the merged code, CI, or a running page. |

**Entry condition:** ✅ Met, using the inline artefacts.

**Source issue closure:** Not checked. No source issue is listed in the story.

## AC coverage

| AC | Status | Evidence | Strength | Finding |
|---|---|---|---|---|
| **AC1:** read-only details, no edit controls | ❌ Not satisfied | T1, T2 pass | `unit` | The PR notes say avatar upload was wired into the profile page, and an upload control is an edit control. |
| **AC2:** skeleton, then data within 300ms | ⚠️ Not fully verified | T3, T4 pass | `unit` | Neither test description mentions the 300ms limit. There is no browser evidence. |
| **AC3:** redirect to `/login?returnTo=/profile` | ⚠️ Not fully verified | T5 passes | `unit` | The redirect logic is tested, but not in a real browser session. |

**Why T2 passing does not rescue AC1:** T2 checks that no edit *input elements* are visible. It could miss an upload button or hidden file input, or the avatar component may sit outside what the test renders. The cause needs confirming in the code.

**AC1 decision:** I chose **option 1, a follow-up story** to remove the avatar wiring. A merged PR cannot be reopened, and accepting the risk would leave an unreviewed upload path in place.

**UI-evidence gate:** Not met for any of the three ACs. No browser check, Playwright evidence or RISK-ACCEPT was supplied.

## Scope check

⚠️ **Scope violation: avatar upload was explicitly out of scope and deferred to prf.4.**

- **What shipped:** `AvatarUpload.tsx` is connected to the profile page and uses the existing `/api/users/avatar` endpoint.
- **Why the small diff doesn't excuse it:** Three lines expose a new user-facing write capability. The component came from a partially implemented spike, and no tests for it are listed.
- **Process gap:** It bypassed prf.4's own ACs, test plan and DoR. It also appears only under the PR's "Notes", not "Changes", so a reviewer could easily miss it.
- **Decision:** **No, this needs to be reverted.** Remove the wiring and deliver the feature through prf.4.

No evidence of profile editing, email verification or notification preferences was found in the PR description.

## Test plan coverage

| Check | Result |
|---|---|
| Planned tests implemented | 5/5 |
| Tests passing | 5/5, as reported in the PR (CI not independently checked) |
| CSS-layout-dependent gaps | None recorded, so no RISK-ACCEPT audit is needed |

The test plan reports full coverage and no gaps, but I found three:

1. **AC1:** T2 did not catch the upload control.
2. **AC2:** The 300ms limit has no apparent assertion.
3. **Avatar upload:** No tests are listed for the shipped behaviour.

**Decision:** Gaps not accepted; follow-ups are listed below.

## NFR check

⚠️ **The "NFRs: None" review (2026-05-11) does not cover what shipped.** It was made for a read-only page. File upload raises questions that were never assessed for this story:

- File type and size validation
- Authorisation to change only one's own avatar
- Handling of malicious content
- Storage and privacy of user images

The endpoint may already handle these, but no evidence was supplied. Reverting the wiring removes the page's exposure, and prf.4 should then define these NFRs.

## Metric signal

No metric name, target or baseline was supplied, so I have not invented one.

- **Signal:** `not-yet-measured`
- **Evidence note:** Metric context was missing from the bundle, and the shipped page does not match the approved read-only story.
- **Date measured:** null

## Follow-up actions

| # | Action | Suggested owner | Blocks release? |
|---|---|---|---|
| 1 | Create a follow-up story to remove the `AvatarUpload` wiring from `/profile` | Engineering | **Yes** |
| 2 | Strengthen T2 to assert that no edit or upload control appears on the full page | Engineering | **Yes** |
| 3 | Check `/profile` in a real browser: read-only view, skeleton transition and unauthenticated redirect | Engineering / QA | **Yes** |
| 4 | Add an assertion for AC2's 300ms limit | Engineering | **Yes** |
| 5 | Find out whether the upload reached production and was used. If so, review the endpoint's security and decide how to handle uploaded images | Engineering / Security | **Yes** |
| 6 | Record the scope deviation in `decisions.md` and flag it for `/trace` | Story owner | No |
| 7 | Update prf.4 to cover the spike code, with its own ACs, tests, security NFRs and DoR | Product / Engineering | No |
| 8 | Supply the metric context and link it to prf.3 | Product | No |

If the team would rather keep avatar upload, a product owner must explicitly approve the scope change. AC1 would need amending, and prf.4's tests and security review would need completing before release.

## Completion summary

> **Definition of done: INCOMPLETE ❌**
>
> **ACs satisfied:** 0/3 (1 failed, 2 not fully verified)
> **Deviations:** 1 scope violation, which also breaches AC1
> **Test gaps:** 3
> **Verification strength:** 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> **UI-evidence gate:** 3 ACs need a real browser check, Playwright evidence or RISK-ACCEPT before ✅
> **Release ready:** No

**Next step:** Complete the release-blocking actions, then re-run `/definition-of-done`. Do not proceed to `/release` for this story. The status of the feature's other stories was not supplied, so the feature-completion trace check was not triggered.

**Pipeline state:** Not updated, and no artefact was saved, as inline evaluation mode requires.