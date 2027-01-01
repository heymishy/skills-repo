# Contract: crd-s1

**What will be built:**
- `src/web-ui/modules/credits.js`: `reserveCredits` (one conditional update) and `refundCredits`. `adjustBalance` is unchanged.
- `src/web-ui/middleware/credits-guard.js`: reserves instead of only reading the balance, and remembers the reservation on the request. Bypasses and the 402 body are unchanged.
- `src/web-ui/server.js`: on both turn routes, a reservation not marked as used is refunded when the handler finishes, whichever way it finishes. The test server gets a credit store that really counts.
- `src/web-ui/routes/skills.js`: marks the reservation used when a model response is kept; the two after-the-fact deductions are removed.

**What will NOT be built:** the story's Out of Scope items.

**schemaDepends:** none. No table changes.
