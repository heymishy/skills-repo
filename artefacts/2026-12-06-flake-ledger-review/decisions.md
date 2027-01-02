# Decisions: Flake ledger review and the admin credits page

Feature: `2026-12-06-flake-ledger-review`.

## 2026-12-06 — Fix the cause of the bri-s3.3 flake in the page, not by quarantine or a longer wait

- **Context:** the `/admin/credits` call took 6.5 s with 7,477 tenant rows because the page runs a query per tenant and renders a form set per tenant. The operator chose to investigate first and then fix.
- **Decision:** paginate the page (50 per page) and fetch plan states for the page's tenants in one query. Keep the retry in the staging steps unchanged.
- **Rationale:** the cost was linear in tenants, so any timeout or wait would fail again as the table grows.

## 2026-12-06 — The a1 ledger entry is removed

- **Context:** no failure since 2026-11-19; the cold-start budget fix (sfx-s1, #1184) merged 2026-11-22 and run 44992728956 passed after it.
- **Decision:** remove the entry. If it recurs, the flaky-test report in the step summary lists it as a flake with no entry.
- **Rationale:** the ledger exists to track unfixed flakes. The evidence after the fix is thin (one clean run), which is why the removal is recorded here.

## 2026-12-06 — An overdue entry can be re-dated with a recorded reason

- **Context:** the policy said a review date "is moved with a reason", but the check rejected any date more than 14 days after `firstSeen`, so it could not be done without falsifying `firstSeen`.
- **Decision:** add optional `lastReviewed` and `reviewReason` fields. The 14-day limit runs from the later of `firstSeen` and `lastReviewed`. A `lastReviewed` without a `reviewReason` fails the check.
- **Rationale:** keeps the first sighting true, keeps the 14-day discipline, and makes each extension leave a written reason.

## 2026-12-06 — One canonical builder for a page of tenant balances, and the Settings tab reopens itself

- **Context:** flr-s1 gave `/admin/credits` its own page size and page parser. The Settings Credits tab had the same unbounded load, and a second copy would drift (ADR-028 says a derived structure has exactly one canonical builder).
- **Decision:** `credits.getTenantBalancesView` (with `TENANT_PAGE_SIZE` and `parseTenantPage`) is the only place the page size, the parsing and the paging window are defined; both pages use it. Settings uses the query key `creditsPage` so it cannot collide with other Settings query values such as `error`. Because Settings renders all tabs in one page, the Credits panel's script reopens the Credits tab after a Previous or Next reload.
- **Rationale:** keeps the two pages consistent, and stops the pager from dropping an admin back onto Profile.

## Remove the bri-s3.3 ledger entry

- **Date:** 2027-01-02
- **Context:** The entry's review date was 2027-01-04. The tracked failure was the test user's call to /admin/credits failing or timing out. Since pas-s1 that user is refused with 403, so the test no longer loads the page.
- **Decision (owner):** Remove the entry. check-sfr-s1 and check-sfx-s1 now expect it to be absent.
- **Rationale:** The cause was never established, but the request that failed is no longer made. If the test flakes again it is reported as not in the ledger and gets a new entry.
