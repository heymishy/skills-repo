# Definition of Ready: flr-s2 the Settings Credits tab does not slow down as tenants grow

**Story reference:** `../stories/flr-s2-settings-credits-tab-scales.md`
**Test plan reference:** `../test-plans/flr-s2-test-plan.md`
**Assessed by:** Claude Code (agent)
**Date:** 2026-12-06
**Status:** Signed off by the operator on 2026-12-06 ("sif/approved", in reply to the question "Sign off the DoR for flr-s2?"). Proceed: Yes. The earlier "3 yes" only authorised writing and building the story; this is the separate sign-off, given before the pull request merges. The pull request is still a draft until the operator asks for it to be marked ready.

## Hard blocks

| Check | Status | Notes |
|---|---|---|
| H1 user story with persona | Pass | An admin opening any Settings tab |
| H2 at least 3 acceptance criteria in Given/When/Then | Pass | AC1 to AC7 |
| H3 every criterion has a test | Pass | See the test plan |
| H4 out of scope populated | Pass | Search, own URL for the tab, lazy loading, `getAllTenantBalances` |
| H5 benefit linkage | Pass | A Settings page that stays fast; same benefit as flr-s1 |
| H6 complexity | Pass | 2 |
| H7 no high review findings | Not applicable | Short-track |
| H8 no uncovered criteria | Pass | |
| H9 architecture constraints | Pass | One canonical builder (ADR-028); existing injected credits adapter; parameterised SQL |
| H-DESIGN | Not applicable | A one-line pager inside the existing card using existing classes (`sw-muted-note`); no new layout pattern or token |

## Warnings

- As with flr-s1 and the pcx stories, the failing tests were written and shown failing first, but this DoR is written after the implementation, so the pull request stays a draft until sign-off.
- **CSS-layout-dependent ACs (B2):** none. The pager is markup and links; AC4 (the tab reopening) depends on a browser running the page script, and is covered by checking the script is present, not by a browser test. The manual verification script step 2 covers it, and it is flagged here as a RISK-ACCEPT candidate: if the operator wants an automated browser check, a Playwright spec is a follow-up.
- Mock databases only; nothing ran against a real Postgres. The new SQL is the same as flr-s1's, which is the first thing the next staging deploy exercises.
- `check-bse-s1-billing-settings-error-banner.js` is edited: it stubbed `getAllTenantBalances`, which Settings no longer calls; it now stubs `getTenantBalancesView`.
- `admin-credits.js` is refactored to the shared builder; the flr-s1 tests (20) and the existing admin credits tests pass unchanged.

## Instructions for implementation

Change only `src/web-ui/modules/credits.js`, `src/web-ui/routes/settings.js`, `src/web-ui/routes/admin-credits.js` and the tests named in the test plan. Do not change `getAllTenantBalances`, the POST handlers, the CSRF code or the admin gate.
