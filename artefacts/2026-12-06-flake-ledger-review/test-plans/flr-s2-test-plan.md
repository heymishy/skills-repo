# Test plan: flr-s2

| Acceptance criterion (AC) | Test |
|---|---|
| AC1 at most 50 rows, at most 2 credits queries, no `getAllTenantBalances` | `tests/check-flr-s2-settings-credits-scale.js` (5,000 tenants through the real `handleGetSettings`) |
| AC2 "Showing" line, previous and next links, `?creditsPage=2` | same file |
| AC3 bad or out-of-range value | same file |
| AC4 the Credits tab opens when `creditsPage` is in the query string | same file (checks the script in the Credits panel) |
| AC5 non-admin: no credits query, no panel | same file |
| AC6 one canonical builder | same file (source check that neither file defines a page size or parser) and the flr-s1 tests, which exercise the shared function through `/admin/credits` |
| AC7 existing tests pass | `check-c3-credits-tab-restyle.js`, `check-bse-s1-billing-settings-error-banner.js` (its stub of `getAllTenantBalances` is replaced by a stub of `getTenantBalancesView`), `check-tpac-s1-admin-plan-state-control.js`, `check-arl-s3-admin-credits.js`, `check-flr-s1-admin-credits-scale.js` |

## What the tests do not prove

That Settings is faster on staging, or that the pager looks right in a browser. The tests use mock databases and check the markup. The page's layout was not checked in a browser; the pager is a single line of text and links in the existing card, using existing classes, so no new layout pattern is introduced (H-DESIGN does not apply).

## Verification script (manual)

1. As an admin on staging, open Settings, then the Credits tab. Expect 50 rows and a "Showing" line.
2. Click Next. Expect the Credits tab to stay open and show rows 51 to 100.
3. Open Settings as a non-admin. Expect no Credits tab.
