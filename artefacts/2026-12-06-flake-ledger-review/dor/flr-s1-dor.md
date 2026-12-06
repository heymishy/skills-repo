# Definition of Ready: flr-s1 the admin credits page does not slow down as tenants grow, and the flake ledger is brought up to date

**Story reference:** `../stories/flr-s1-admin-credits-scales-and-ledger-closes.md`
**Test plan reference:** `../test-plans/flr-s1-test-plan.md`
**Assessed by:** Claude Code (agent)
**Date:** 2026-12-06
**Status:** Signed off by the operator on 2026-12-06 ("signing off 1", in reply to the question "Sign off the DoR for flr-s1?"). Proceed: Yes. **The order matters and is recorded as it happened:** pull request #1187 was merged first (merge commit `1bf3e7947`, 06:53 UTC) and the sign-off was given after it, so the sign-off was retrospective and did not gate the merge. The earlier instruction ("Write story and do investigation first and then fix") was a go-ahead for the work, not a sign-off.

## Hard blocks

| Check | Status | Notes |
|---|---|---|
| H1 user story with persona | Pass | The operator who promotes staging to production |
| H2 at least 3 acceptance criteria in Given/When/Then | Pass | AC1 to AC8 |
| H3 every criterion has a test | Pass | See the test plan; AC8 is the three previously failing files |
| H4 out of scope populated | Pass | Settings Credits tab, search, the unexplained 7,477 rows, `getAllTenantBalances` |
| H5 benefit linkage | Pass | Reliable promotion; green "Lint, typecheck, test, build" |
| H6 complexity | Pass | 2 |
| H7 no high review findings | Not applicable | Short-track |
| H8 no uncovered criteria | Pass | |
| H9 architecture constraints | Pass | Existing injected adapters reused, no new adapter; parameterised SQL |
| H-DESIGN | Not applicable | The page gains a one-line pager in the existing shell and styles; no new layout pattern |

## Warnings

- The order of work was not the pipeline's: the failing tests were written and watched failing before the code, but this DoR is written after the implementation. The pull request therefore stays a draft until sign-off.
- **Injectable adapter rule (D37):** no new adapter is added; the new functions use the already wired `setCreditsAdapter` and `setPlanStateAdapter`, which still throw when unwired (the plan-state read still fails open on purpose, as `getPlanState` always did). The existing production wiring in `server.js` is unchanged.
- **Mock-shape verification:** the new queries use `COUNT(*)::int AS n`, `LIMIT $1 OFFSET $2` and `ANY($1::text[])` against Postgres. The tests use mocks that return those shapes; none ran against a real Postgres. The first real check is the next staging deploy, where the `/admin/credits` diagnostics line shows the timing and the total.
- The fix is proven only for the code path. Whether staging becomes reliable is for the staging runs to show; the ledger entry for bri-s3.3 therefore stays, re-dated, and is removed after clean runs (follow-up in the story).
- `tests/check-sfr-s1-staging-flake-retries.js` S5 and `tests/check-sfx-s1-staging-flake-fixes.js` F17 are edited because they pinned the old ledger contents and a review date.

## Instructions for implementation

Change only `src/web-ui/modules/credits.js`, `src/web-ui/modules/tenant-plan.js`, `src/web-ui/routes/admin-credits.js`, `scripts/flake-check.js`, `tests/FLAKE-POLICY.md`, `tests/e2e/flake-ledger.json`, `tests/e2e/fixtures/admin-credits-diagnostics.js` and the tests named in the test plan. Do not change `getAllTenantBalances`, the POST handlers, the CSRF code or the admin gate.
