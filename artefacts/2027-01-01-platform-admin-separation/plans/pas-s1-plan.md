# Implementation plan: pas-s1 — separate the platform operator from the tenant admin

**Story:** [pas-s1](../stories/pas-s1-separate-platform-operator-from-tenant-admin.md)
**Test plan:** [pas-s1-test-plan.md](../test-plans/pas-s1-test-plan.md)
**Definition of Ready:** [pas-s1-dor.md](../dor/pas-s1-dor.md) and [contract](../dor/pas-s1-dor-contract.md)
**Branch:** feature/pas-s1

## Tasks

1. Write the failing tests in `tests/check-pas-s1-platform-operator.js` (T1 to T14). Confirm they fail for the expected reason.
2. Add `src/web-ui/modules/platform-operator.js` (`parseOperators`, `isOperator`) and `src/web-ui/middleware/require-operator.js`.
3. Make each sign-in path record what the check needs: `authProvider` on password sign-in and sign-up, `emailVerified` from Google.
4. Wire the real check in `src/web-ui/server.js`: the eight platform routes use `requireOperator`; team, invite, bulk-add and organisation-repository routes keep `requireAdmin`.
5. Use the same check for the credit bypass, the Settings view of all tenants, and the platform menu links.
6. Warn at startup when no operator is configured, and document `PLATFORM_OPERATORS` in `.env.example`.
7. Configure the test operator for the browser tests (`playwright.config.js`, `.github/workflows/e2e.yml`).
8. Run the full suite, update existing tests that assumed any admin was the operator without weakening an assertion, and compare the result with the run taken before the change.
