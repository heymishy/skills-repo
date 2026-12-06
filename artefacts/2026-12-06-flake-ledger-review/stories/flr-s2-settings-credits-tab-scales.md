# Story flr-s2: the Settings Credits tab does not slow down as tenants grow

**Track:** Short-track (defect, same cause as flr-s1)
**Complexity:** 2
**Scope stability:** Stable

As an admin opening any tab of the Settings page,
I want the page to cost the same however many tenants exist,
So that Settings does not become slow or time out on staging and production as tenants accumulate.

## Problem

flr-s1 (merged, #1187) fixed `/admin/credits`: it was loading every tenant, running one plan query per tenant and rendering a form per row. The Settings page has the same exposure. `handleGetSettings` (`src/web-ui/routes/settings.js`) calls `getAllTenantBalances()` for every admin request, and `renderCreditsTab` renders a row and a top-up form for every tenant. All tabs are rendered in one page, so an admin who only opens Profile or Billing still pays for loading and rendering every tenant. It has no plan query per tenant, so it is cheaper than `/admin/credits` was, but its cost also grows linearly with tenants and its HTML grows with it.

Two more things came from flr-s1's own review: `admin-credits.js` now holds its own page size and page parser, and Settings would need a second copy. The repo's own rule (ADR-028 in `.github/architecture-guardrails.md`) is that a derived structure has exactly one canonical builder.

## Acceptance criteria

- **AC1 (Acceptance Criterion 1):** Given 5,000 tenants, when an admin loads Settings, then the Credits tab shows at most 50 rows, the page runs no more than 2 credits queries in total (a count and a page), and `getAllTenantBalances` is not called.
- **AC2:** Given more than 50 tenants, then the Credits tab says which rows and how many in total ("Showing 1 to 50 of 5000 tenants") and links to the previous and next pages with `creditsPage=N`; `?creditsPage=2` shows rows 51 to 100.
- **AC3:** Given a `creditsPage` value that is not a positive whole number, or is past the last page, then the tab shows page 1 or the last page, with status 200, never an error.
- **AC4:** Given a page loaded with `creditsPage` in its query string, then the Credits tab is the open tab (the page script opens it), so Previous and Next do not drop the admin back onto Profile.
- **AC5:** Given a non-admin request, then no credits query runs and no credits panel is rendered, exactly as before.
- **AC6:** Given `/admin/credits` and Settings, then both read the page size, the page parsing and the paging window from one function in `src/web-ui/modules/credits.js` (`getTenantBalancesView`), and neither keeps its own copy.
- **AC7:** Given the existing admin credits, Settings, billing-banner and plan-state tests, then they pass, with only the stub of the old function replaced where a test stubbed it.

## Out of scope

Search or filtering by tenant. Moving the Credits tab to its own URL (it stays one of the client-side tabs). Loading the Credits data only when that tab is chosen. Changing `getAllTenantBalances()`, which other code and tests still use.

## Benefit linkage

A Settings page that stays fast as tenants accumulate; the same promotion reliability benefit as flr-s1.

## Architecture constraints

Reuse the existing injected credits adapter. One canonical builder (ADR-028). Parameterised SQL only. The admin gate and the data-fetch-layer gating for non-admins (c3) are unchanged.

## Non-functional requirements

Do not log tenant identifiers. Do not hard-wrap prose in artefacts.

## Follow-up for the operator

After this reaches staging, check Settings as an admin loads quickly and the Credits tab pages correctly.
