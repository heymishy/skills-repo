## Test Plan: Reserve credits before each model call (crd-s1)

**Story reference:** artefacts/2027-01-01-credit-charging-reliability/stories/crd-s1-reserve-credits-before-model-call.md
**Epic reference:** None (short-track)
**Test plan author:** Claude (session)
**Date:** 2027-01-02

New file: `tests/check-crd-s1-credit-reservation.js`. Tests are written first and must fail on the current code, except those marked "guard". "Server" tests start the real `server.js` wiring and send HTTP requests. The credit store in these tests applies the conditional update the way Postgres does, and the model adapter is a stub that counts its calls.

## AC (acceptance criterion) coverage

| AC | Tests | Level |
|----|-------|-------|
| AC1 | T1: balance 1, five simultaneous `/turn` requests: one model call, four 402 with the exact body, balance 0. T2: the same on `/turn-stream`. T3: a balance below the turn cost is refused and unchanged | Server |
| AC2 | T4: `/turn` with a model that throws, then one that returns nothing: balance unchanged, one refund each. T5: the same on `/turn-stream`, including after its one retry | Server |
| AC3 | T6: the client disconnects, the model completes and the turn is saved: charged once, no refund | Server |
| AC4 | T7: resumed attempt, in-flight duplicate, `__init__` on a finished session, precomputed first step, and refusals (404, 403, 409, bad body, rate limit): balance unchanged | Server |
| AC5 | T8: the reserve statement throws: error response, no model call, logged with tenant. T9: the refund throws: logged with tenant and amount, and the response still completes | Server |
| AC6 | T10: the test server's credit store reduces and refuses like the real one, and starts with enough credit for the browser tests | Server |
| AC7 | T11: two tenants with different balances get different results through the wired functions | Server |
| Bypasses | T12: the platform operator and the staging end-to-end bypass are neither checked nor charged (guard) | Server |

## Existing tests

Tests whose fake credit store answers every query with a balance row, including a zero balance, will read that row as a successful reservation. They are changed to return no row when the balance is too low, as Postgres does. No assertion is removed or weakened; each changed file is listed in the pull request.

## Coverage gaps

- The fake store stands in for Postgres. The real statements are run once against a local Postgres during verification, with five concurrent requests, and the result is recorded in the review record.
- A server crash between reserving and finishing a turn cannot be tested meaningfully; see `decisions.md`.

## Test data

Synthetic tenants only.
