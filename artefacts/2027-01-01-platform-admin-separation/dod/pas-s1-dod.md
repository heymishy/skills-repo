# Definition of Done: separate the platform operator from a tenant admin (pas-s1)

**PR:** [#1256](https://github.com/heymishy/skills-repo/pull/1256), with a test fix in [#1257](https://github.com/heymishy/skills-repo/pull/1257) | **Merged:** 2027-01-01 (UTC)
**Story:** [pas-s1](../stories/pas-s1-separate-platform-operator-from-tenant-admin.md)
**Test plan:** [pas-s1-test-plan.md](../test-plans/pas-s1-test-plan.md)
**DoR artefact:** [pas-s1-dor.md](../dor/pas-s1-dor.md)
**Assessed by:** coding agent, with the owner's checks on production
**Date:** 2027-01-02

## AC Coverage

AC means Acceptance Criterion.

"Owner" means the owner checked it on production on 2027-01-02 and reported the result. "Automated" means `tests/check-pas-s1-platform-operator.js`.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | new tenant admin refused platform pages and actions: A new account got `Forbidden` at `/admin/credits`. The other pages and the actions are covered by automated checks only. | live-verified (one page); integration-real-code (rest) | None |
| AC2 | ✅ | Settings shows no other tenant's data: Owner: a new account's Settings had no Credits or Impersonate tab | live-verified | None |
| AC3 | ✅ | zero balance gets 402 and no model call: Automated, against both turn endpoints | integration-real-code | None |
| AC4 | ✅ | operator works as before: Owner: `/admin/credits` loads with a GitHub sign-in. No platform action was exercised on production. | live-verified (page); integration-real-code (actions) | None |
| AC5 | ✅ | no list means 403 and a startup warning: Automated | integration-real-code | None |
| AC6 | ✅ | tenant admin keeps team, pods and settings: Owner: the new account could use the invite form and Settings. Pods not checked by hand. | live-verified (team, settings) | None |
| AC7 | ✅ | real check wired in `server.js`: Automated; production also answers differently for the operator and a new account | live-verified | None |
| AC8 | ✅ | password account named like an entry refused: Automated | integration-real-code | None |
| AC9 | ✅ | the latest sign-in decides: Automated | integration-real-code | None |
| AC10 | ✅ | unverified Google address refused: Automated | integration-real-code | None |

## Source issue closure

No source issue.

## Scope deviations

None. Roles and team tables, tenant admin bootstrap and credit charging were not changed.

## Test plan coverage

**Tests from plan implemented:** 14 / 14 (T1 to T14, 19 assertions). All pass locally, and the required checks passed on both pull requests.

No CSS-layout-dependent gaps.

## NFR (non-functional requirement) status

| NFR | Addressed? | Evidence |
|-----|------------|----------|
| Security: fail closed, identity from sign-in provider, denials logged | ✅ | AC5, AC8, AC9 and AC10 checks; `require-operator.js` logs `operator_access_denied` |
| Performance | ✅ | None identified |
| Accessibility | ✅ | Controls are only hidden from non-operators |
| Audit: unchanged | ✅ | No audit logging code was changed |

## Metric signal

None. This is a short-track security fix with no benefit metric.

## Outcome

**COMPLETE**

**Follow-up actions (owner):**
1. Done 2027-01-02: the owner queried production. Neither audit log showed entries of concern, the only new email account was the owner's test signup, and the owner recognises every account with a credit record. Page views are not logged, so whether anyone looked at an admin page cannot be known.
2. If the PostHog `ADMIN_IMPERSONATION` flag was turned off as advised, decide whether to turn it back on.
3. Done: crd-s1 was signed off and merged in #1259.

## DoD observations

1. The first staging run after merge failed and held back production. `bri-s3.3` expected a test user to be an operator, and that user had been made one only in the local test setup. The change was made and reviewed without checking that `@mocked` browser specs also run against staging after merge. Fixed in #1257. /improve candidate.
2. After #1257, no browser test shows a tenant admin succeeding where an engineer is refused; Node checks still cover it.
3. The implementation review was a self-review, not independent.
4. Two timing tests failed in the local full run under heavy load; see `../decisions.md`.
