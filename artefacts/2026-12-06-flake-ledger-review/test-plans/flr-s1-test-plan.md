# Test plan: flr-s1

| Acceptance criterion (AC) | Test |
|---|---|
| AC1 query count constant with tenants | `tests/check-flr-s1-admin-credits-scale.js` (5,000 tenants, counts queries on both adapters) |
| AC2 50 per page, "Showing" line, previous and next links, `?page=2` | same file |
| AC3 bad or out-of-range page value | same file |
| AC4 stored plan shown, default for no row, fail open when the lookup throws | same file |
| AC5 existing behaviour unchanged | the existing tests, run unchanged: `check-arl-s3-admin-credits.js`, `check-sec-perf-s3-admin-credits-csrf.js`, `check-tpac-s1-admin-plan-state-control.js`, `check-acps-s1-admin-credits-shell.js` |
| AC6 re-date rule | `tests/check-flk-s1-flake-policy.js` (new tests added to the existing file) |
| AC7 ledger content and `--check` passes | `check-flk-s1` T6, plus `node scripts/flake-check.js --check` |
| AC8 the three failing files pass | `check-flk-s1`, `check-sfr-s1` (S5 and S6 updated for one entry), `check-sfx-s1` |

## What the tests do not prove

That staging is faster. The mock database shows the query count is constant and the rendering is bounded; the 6.5 s was measured on staging with a real Postgres. The follow-up is to read the `/admin/credits` timing line in the next staging runs. A real 5,000-row query on a real database was not run.

## Verification script (manual)

1. After the fix is on staging, open the latest Staging Deploy run and find `alice GET /admin/credits: status 200 in N ms`. Expect N well under 6,549.
2. Open `/admin/credits` as an admin on staging; confirm page 2 and the "Showing" line.
3. Run `node scripts/flake-check.js --check`. Expect exit 0.
