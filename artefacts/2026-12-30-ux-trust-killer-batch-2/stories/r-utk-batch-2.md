## Retrospective Story: shared in-page dialogs and a branded error page

**Story ID:** r-utk-batch-2
**Retrospective audit date:** 2026-12-31
**Committed in:** ef945a2b6 on pull request #1249 (not yet merged when this was written)
**Risk classification:** MEDIUM

**Epic reference:** no epic, standalone item
**Discovery reference:** no discovery, retrospective only
**Benefit-metric reference:** no direct metric

This story was written after the code. Pull request #1249 was opened without a story, test plan or definition of ready. A review of it then found four defects (AC3 to AC6), which are fixed under this story with tests written first.

## What was delivered

Native browser `alert()`, `confirm()` and `prompt()` calls in the product, feature, board and shell pages are replaced by shared dialogs and toasts in `src/web-ui/public/ui-feedback.js`. Unknown pages show a branded error page from `renderErrorPage` in `src/web-ui/utils/html-shell.js`.

## Benefit Linkage

**Metric moved:** none. User trust and accessibility improvement.
**How:** Errors and destructive actions no longer use unstyled browser dialogs.

## User Story

As a **signed-in user of the web app**,
I want to **see messages and confirmations that look and behave like the product**,
So that **I can trust what a button is about to do**.

## Acceptance Criteria

**AC1 — Given the product, feature, board and shell pages, When an action needs a message or a confirmation, Then an in-page dialog or toast is used and no native browser dialog.**
Status: ALREADY-MET

**AC2 — Given an unknown page, When a signed-in or signed-out user opens it, Then a branded error page shows with the path escaped and a way back.**
Status: ALREADY-MET for the page itself

**AC3 — Given the error page for a signed-in user, When it renders, Then the breadcrumbs read "Home" and the page title, and "Home" links to the dashboard.**
Status: NEEDS-IMPLEMENTATION (showed `[object Object]`, also on master since pull request #1248)

**AC4 — Given a renamed feature, When I clear the name and save, Then an empty name is sent and the default name comes back.**
Status: NEEDS-IMPLEMENTATION (the dialog refused an empty name)

**AC5 — Given light or dark mode, When a dialog shows, Then the text of its primary and destructive buttons has at least 4.5:1 contrast.**
Status: NEEDS-IMPLEMENTATION (dark mode was 3.68:1 and 2.77:1)

**AC6 — Given a destructive confirmation, When it opens, Then focus is on Cancel.**
Status: NEEDS-IMPLEMENTATION (focus was on the destructive button)

## Out of Scope

- The other items in the original audit (plain-text error responses, the `/journeys` styling, the footer commit link and others)
- The five-screen redesign

## Traceability Linkage

**DoR artefact:** `artefacts/2026-12-30-ux-trust-killer-batch-2/dor/r-utk-batch-2-dor.md`
**Test plan:** `artefacts/2026-12-30-ux-trust-killer-batch-2/test-plans/r-utk-batch-2-test-plan.md`
**Verification script:** `artefacts/2026-12-30-ux-trust-killer-batch-2/verification-scripts/r-utk-batch-2-verification.md`
