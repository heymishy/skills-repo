# Story jpo-s1: a customer journey can only refer to your own product

**Track:** Short-track (security defect)
**Complexity:** 1
**Scope stability:** Stable

As a platform user,
I want my product names to be visible only within my account,
So that another account cannot learn them.

## Defect

`handlePostJourneys` (`src/web-ui/routes/journeys.js`, around lines 31 to 55) stores the submitted `productId` without checking that the product belongs to the signed-in account. `handleGetCustomerJourneysList` (around line 2469) joins `products` on `product_id` alone, so the other account's product name is shown. Exploiting it requires knowing that product's identifier. Confirmed by reading code; not attempted against a running system. Whether it has been used is unknown.

## Acceptance criteria

- **AC1 (Acceptance Criterion 1):** Given a `productId` that belongs to another account, when I create a journey, then the response is 400 and no journey or stage is inserted.
- **AC2:** Given a `productId` that does not exist, then the response is the same as AC1, so existence is not revealed.
- **AC3:** Given my own `productId`, or none, then the journey is created as before.
- **AC4:** Given an existing journey that already points at another account's product, when the list is shown, then no product name from that account appears (the join also matches the account).

## Out of scope

Other defects on the page (see the customer journeys design spike). A review of other routes that accept identifiers from the request, which is worth doing as its own story.

## Benefit linkage

Account isolation (ADR-025, the architecture decision record on tenant scoping, cited in the code).

## Architecture constraints

Account identity comes only from the session. No new module.

## Non-functional requirements

Do not log the submitted identifier.

## Follow-up for the operator

Check the live database for journeys whose product belongs to a different account.
