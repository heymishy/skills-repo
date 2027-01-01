# Implementation plan: crd-s1, reserve credits before each model call

**Story:** [crd-s1](../stories/crd-s1-reserve-credits-before-model-call.md)
**Definition of Ready:** [crd-s1-dor.md](../dor/crd-s1-dor.md)
**Branch:** feature/crd-s1

1. Write the failing tests in `tests/check-crd-s1-credit-reservation.js` (T1 to T12).
2. Add `reserveCredits` and `refundCredits` to `modules/credits.js`.
3. Make `credits-guard.js` reserve, and add `settleCredits` for the refund.
4. In `server.js`, settle after each turn handler, whichever way it ends, and give test mode a store that counts (`modules/test-credit-store.js`).
5. In `routes/skills.js`, mark the reservation used when a response is kept, and remove the later deductions.
6. Run the SQL against a local Postgres, then the full suite and the turn-related browser specs.
