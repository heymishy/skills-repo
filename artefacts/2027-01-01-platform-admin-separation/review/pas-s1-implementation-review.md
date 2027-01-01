# Implementation review: pas-s1, separate the platform operator from the tenant admin

**Reviewer:** the coding agent that wrote the change (self-review, not independent). **Date:** 2027-01-01.

## Against the story

- AC1 to AC10 are each covered by `tests/check-pas-s1-platform-operator.js` (19 assertions, all passing).
- Eight platform routes use `requireOperator`; six tenant-scoped routes keep `requireAdmin`.
- The admin flags switched to `isOperator` in the products, dashboard, journey and gates pages control only the platform menu links. Settings uses it for the three tabs that span tenants.
- Guardrail promotion approve and reject stay on the tenant-level check. Both read the tenant from the session and act only on that tenant's requests.

## Existing tests changed

Route-source assertions now expect `requireOperator` on platform routes, and session fixtures that relied on "any admin" now configure an operator: amgt-s1, arl-s2, bse-s1, d1, d2, d3, d4, ebv-s1, flr-s2, gac-s2, rapp-s1. Three d2 assertions were inverted (see decisions.md).

## Checks

- Browser spec `bri-s3.3-multi-user-tenant-journey` run locally against a real server: 5 passed, with a GitHub sign-in as the configured operator.
- No new browser layout: the change hides or shows existing links and tabs, asserted on rendered HTML. No separate visual check was made.
- The Scenario A and B browser jobs were not run locally; they run on the pull request.

## Not covered, and owner actions

- Nothing was tried against production.
- `PLATFORM_OPERATORS` must be set on production and staging before deployment, or the platform pages are closed to everyone. Staging also needs `password:e2e-test-admin@example.test`.
- Accounts that skipped the credit check as admins will now be checked against their balance.
- Credit check-then-deduct can still overspend; that is story crd-s1, not this one.
