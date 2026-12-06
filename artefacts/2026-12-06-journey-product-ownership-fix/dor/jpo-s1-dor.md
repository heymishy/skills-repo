# Definition of Ready: jpo-s1 a customer journey can only refer to your own product

**Story reference:** `../stories/jpo-s1-journey-product-ownership.md`
**Test plan reference:** `../test-plans/jpo-s1-test-plan.md`
**Assessed by:** Claude Code (agent)
**Date:** 2026-12-06
**Status:** Signed off by the operator on 2026-12-06 ("4 yes", in reply to "Shall I sign off the journey product-ownership fix and build it?"). Proceed: Yes.

## Checks

| Check | Status | Notes |
|---|---|---|
| Acceptance criteria testable | Pass | Four criteria, each with a named test in `tests/check-jpo-s1-product-ownership.js` |
| Tests written and shown failing first | Pass | 5 of 9 failed before the fix |
| Account identity from the session only | Pass | The ownership lookup is passed the session's account; asserted by a test |
| No new module, no new dependency | Pass | Two edits in `src/web-ui/routes/journeys.js` |
| H-DESIGN (design token check) | Not applicable | No interface change |

## Not covered

- The SQL join change was tested against a fake database only; it should be run once against real PostgreSQL.
- Existing journeys that already point at another account's product are not repaired. The list no longer shows the name, but the rows remain. The operator should check the live database for them.
- Persona and field suggestions on a journey page look up a product's feature slugs without the account; a row already pointing at another account's product could surface slugs. Out of scope here; worth its own story.
