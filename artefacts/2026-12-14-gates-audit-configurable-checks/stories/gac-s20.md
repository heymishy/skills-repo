## Story: List recorded check results by feature, with the rule file labels for older rows

**Status: placeholder. NOT ready for /test-plan** (no review, no acceptance criteria are final, no state entry beyond a stub). It records two criteria that the owner moved out of gac-s10b2b on 2026-12-19 (item B1 in `reference/gac-s10-group2-owner-confirmations.md`) so they are not lost.

**Story ID:** gac-s20
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **see recorded check results listed by feature, with which rule file was in force on each row**,
So that **I can audit what was applied, including rows recorded before rule files existed or with no product linked**.

## Why this story exists

Nothing in the web interface lists recorded check results today (nothing in `src/web-ui/` calls `readResults`). A row written before gac-s10b2a has a null `product_id`, and a row recorded with no product (`rule_file_state` `no-product`) also has none, so neither can appear under a product on the gates view. Until this story exists, gac-s10c4a shows the line `No result recorded for this product yet` when no recorded hash is found for the selected product.

## Criteria carried over (not final; to be reviewed when this story is picked up)

**AC-a:** Given rows with null rule file columns, When the list shows them, Then they are labelled "recorded before rule files existed", not `none`.

**AC-b:** Given a recorded row whose `rule_file_state` is `no-product`, When the list shows it, Then it is labelled `No product linked: the platform's own values applied.`

## Open points for the later definition

- Which screen and which route lists the rows, and how a row with no product is grouped by feature.
- Reading through `readResults` (gac-s4) with the tenant filter; the columns added by gac-s10b2a (`product_id`, `rule_file_hash`, `rule_file_state`, `applied_settings`).

## Dependencies

- **Upstream:** gac-s10b2a, gac-s10c4a
- **Downstream:** none

## Complexity Rating

**Rating:** not yet rated. **Scope stability:** Unstable.
