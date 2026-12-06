# Story flr-s1: the admin credits page does not slow down as tenants grow, and the flake ledger is brought up to date

**Track:** Short-track (defect plus governed policy fix)
**Complexity:** 2
**Scope stability:** Stable

As the operator who promotes staging to production,
I want the `/admin/credits` page to cost the same however many tenants exist, and the flake ledger to hold only flakes that are still unfixed,
So that a transient failure no longer blocks a promotion and an overdue ledger entry no longer fails every pull request.

## Problem

Two browser tests are recorded as flaky (issue #1181, ledger `tests/e2e/flake-ledger.json`, review date 2026-12-05, now overdue, which fails `check-flk-s1`, `check-sfr-s1` and `check-sfx-s1` and turns the "Lint, typecheck, test, build" check red on every pull request).

The run history (2026-11-19 to 2026-11-22) shows:

- **bri-s3.3 `/admin/credits`** is still flaky: run 44880044029 passed only on a retry. The diagnostics added by `sfx-s1` logged, in run 44992728956, that the admin's call took 6,549 ms and returned 7,477 tenant rows. The cause is in `adminCreditsGet` (`src/web-ui/routes/admin-credits.js`): it loads every tenant, then runs one `SELECT ... FROM tenant_plan WHERE tenant_id = $1` per tenant in a single `Promise.all` (`getPlanState`, which swallows errors and returns defaults), then renders two forms with five radio buttons for every row. Cost grows linearly with the number of tenants, and a lookup that fails under load silently shows "trial / active".
- **a1 auth round-trip over 5 s** has not failed since 2026-11-19 and the cold-start budget fix (`sfx-s1`, #1184) is merged.
- The policy text says an overdue entry's review date "is moved with a reason", but `scripts/flake-check.js` rejects any review date more than 14 days after `firstSeen`, so an entry can never be re-dated without falsifying `firstSeen`.

## Acceptance criteria

- **AC1 (Acceptance Criterion 1):** Given 5,000 tenants, when an admin loads `/admin/credits`, then the page runs no more than 4 database queries in total, and the number does not change with the number of tenants.
- **AC2:** Given more than 50 tenants, then the page shows at most 50 rows, says which rows and how many in total ("Showing 1 to 50 of 5000 tenants"), and links to the previous and next pages; `?page=2` shows rows 51 to 100.
- **AC3:** Given a `page` value that is not a positive whole number, or is past the last page, then the page shows page 1 or the last page, with status 200, never an error.
- **AC4:** Given the tenants on the page, then each shows its stored plan and status, a tenant with no plan row shows trial and active, and if the plan lookup fails the page still renders with those defaults, as before.
- **AC5:** Given the existing admin credits, CSRF and plan-state tests, then they pass unchanged: the adjust and set-plan forms, the CSRF fields, the admin gate and the HTML escaping behave as before.
- **AC6:** Given an overdue ledger entry, then it can be re-dated by recording `lastReviewed` and a non-empty `reviewReason`, the 14-day limit is measured from the later of `firstSeen` and `lastReviewed`, and the check still fails on an overdue entry and on a re-date without a reason. The policy text says so.
- **AC7:** Given the ledger, then the a1 entry is removed, citing the merged fix, and the bri-s3.3 entry is re-dated with the reason that the fix is merged and clean staging runs are awaited, and `node scripts/flake-check.js --check` passes.
- **AC8:** Given the three tests that failed on the ledger, then `check-flk-s1`, `check-sfr-s1` and `check-sfx-s1` pass.

## Out of scope

- **The Settings "Credits" tab** (`src/web-ui/routes/settings.js`) calls the same unbounded `getAllTenantBalances()`; it has the same exposure and is a follow-up.
- Searching or filtering tenants on the page.
- Why staging held 7,477 rows. The daily purge only matches tenants starting `e2e-test-`, and I cannot see what the rows are from here. The operator should check staging's `credits` table for rows that do not start with `e2e-test-`.
- Changing `getAllTenantBalances()` itself, which other code uses.

## Benefit linkage

Reliable promotion to production (the staging deploy's smoke and confirmation steps), and a green "Lint, typecheck, test, build" check on pull requests.

## Architecture constraints

Reuse the existing injected database adapters (`setCreditsAdapter`, `setPlanStateAdapter`); add functions, not adapters. Stubs still throw when no adapter is wired. Account identity and the admin gate are unchanged. `scripts/flake-check.js` and `tests/FLAKE-POLICY.md` are governed paths, so this goes through a pull request. New SQL must use parameters, never string-built values.

## Non-functional requirements

Do not log tenant identifiers. Do not hard-wrap prose in artefacts.

## Follow-up for the operator

1. After the fix reaches staging, check that run logs show `/admin/credits` well under the old 6.5 s, then remove the bri-s3.3 ledger entry after enough clean runs.
2. Check staging's `credits` table for rows not matching `e2e-test-%`.
3. The Settings Credits tab needs the same treatment.
