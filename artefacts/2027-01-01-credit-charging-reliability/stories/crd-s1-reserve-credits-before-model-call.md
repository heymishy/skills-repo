## Story: Reserve credits before each model call

**Track:** Short-track (defect fix) | **Priority:** High, before charging customers | **Status:** Signed off
**Epic, discovery and benefit-metric references:** None (short-track)
**Domain:** [web-ui]

## The defect

`creditsGuard` reads the balance before a turn, and `routes/skills.js` deducts after the model call through `adjustBalance`, on both `/turn` and `/turn-stream`. Deduction errors are caught and discarded.

Reproduced on 2027-01-01 on a local copy of `76a25e855` with a real Postgres and a mocked model: with one credit, five simultaneous turns all returned 200 and left a balance of -4, on both endpoints. That account was a tenant admin and so skipped the check altogether (pas-s1), which means the run shows that deduction has no floor, not that an ordinary user wins the race. The race for ordinary users, and the discarded errors, come from reading the code.

Browser tests cannot catch any of this: in test mode `server.js` replaces the credit store with one that always answers 9999.

## User Story

As a **paying customer**,
I want each turn to cost exactly one charge and only when it produces a response,
So that my balance is accurate and the service cannot be used without credit.

## Benefit Linkage

**Metric moved:** None defined (short-track defect fix).
**How:** It stops unpaid model usage and wrong balances.

## Architecture Constraints

- The check and the charge are one database statement that only succeeds if the balance covers the cost (`UPDATE ... SET balance = balance - $2 WHERE tenant_id = $1 AND balance >= $2 RETURNING balance`).
- `adjustBalance` stays as it is for top-ups and admin adjustments.
- Keep the existing bypasses (platform operator, staging end-to-end test) and the existing 402 body.

## Dependencies

- **Upstream:** pas-s1 (otherwise self-serve accounts skip the charge check).
- **Downstream:** Spike criterion 3 (credits) in `artefacts/2027-01-01-effect-rebuild-test/`.

## Acceptance Criteria

**AC1:** Given a balance of 1, When five turns are submitted at once on either endpoint, Then exactly one calls the model, four return 402 with `{"error":"Insufficient credits","topUpUrl":"/settings/billing"}`, and the balance ends at 0.

**AC2:** Given a reserved credit, When the model call fails or returns nothing, Then the credit is refunded once and the balance is unchanged.

**AC3:** Given a streaming turn, When the browser disconnects but the model response completes and is saved, Then the turn is charged once.

**AC4:** Given a turn that does not call the model (a resumed or duplicate in-flight request), When it returns, Then nothing is charged.

**AC5:** Given the reserve statement fails, When a turn is submitted, Then no model call is made, the user gets an error and the failure is logged with the tenant. Given a refund fails, then that is logged with the tenant and amount.

**AC6:** Given the test server, When the credit tests run, Then they use real credit logic rather than the constant 9999 balance, and other browser tests still have enough credit to pass.

**AC7:** Given the production wiring in `server.js`, When the server starts, Then the reserve and refund functions use the real database, verified by a behavioural test.

## Out of Scope

- Price per turn by model or token use.
- The free grant size, and where the 402 sends the user.
- Other model calls that do not pass through these two endpoints (for example field suggestions). They appear to be uncharged and need their own review.

## NFRs

- **Performance:** No extra database round trip before a successful turn.
- **Security:** A tenant can only change its own balance.
- **Accessibility:** None identified.
- **Audit:** Refunds and failures are logged.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable
