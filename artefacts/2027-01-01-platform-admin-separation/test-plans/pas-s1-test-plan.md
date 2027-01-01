## Test Plan: Separate the platform operator from a tenant admin (pas-s1)

**Story reference:** artefacts/2027-01-01-platform-admin-separation/stories/pas-s1-separate-platform-operator-from-tenant-admin.md
**Epic reference:** None (short-track)
**Test plan author:** Claude (session)
**Date:** 2027-01-01

New file: `tests/check-pas-s1-platform-operator.js`. All tests are written first and must fail on the current code, except those marked "guard", which already pass and must keep passing. "Server" tests start the real `server.js` wiring and send HTTP requests.

## AC (acceptance criterion) coverage

| AC | Tests | Level |
|----|-------|-------|
| AC1 | T1: a tenant admin not on the list gets 403 from each platform route (credits page, credit adjust, plan set, mock gateway page and toggle, impersonation page, start and audit). T2: after the refused POSTs, balances, plans and gateway state are unchanged | Server |
| AC2 | T3: the Settings page for that account contains no other tenant's email, balance or plan | Server |
| AC3 | T4: with a zero balance, `/turn` and `/turn-stream` both return 402 and the model adapter is not called. Uses real credit logic, not the 9999 test stub | Server |
| AC4 | T5: a `github:` operator reaches every platform route (guard). T6: a verified Google and a magic-link sign-in matching an `email:` entry do too. T7: an impersonating operator gets 403 and is charged for turns | Unit and server |
| AC5 | T8: unset, empty and malformed lists give 403 to everyone and log one startup warning | Unit and server |
| AC6 | T9: a tenant admin still reaches team members, invites, bulk add and repository settings (guard) | Server |
| AC7 | T10: two different signed-in people get different results through the wired check | Server |
| AC8 | T11: password sign-ups as `heymishy`, as the listed address, and as `github:heymishy` are all refused | Server |
| AC9 | T12: GitHub sign-in, then password sign-up in the same session, is refused | Server |
| AC10 | T13: unverified or missing verification flag from Google is refused | Unit |
| Test entries | T14: a `password:` entry works only when the staging test secret is set | Unit |

## Existing tests

About 30 files in `tests/` mention the admin check, the credits guard or the admin credit pages. Those that assume any admin is the operator are updated to configure an operator. No assertion is removed or weakened; list each changed file in the pull request.

## Coverage gaps

The real GitHub and Google sign-in exchanges are mocked. After deployment, the owner signs in by hand and confirms a platform page opens, and that a new email account gets 403.

## Test data strategy

**Source:** Synthetic accounts. **Sensitive data in scope:** No real addresses in test files.
