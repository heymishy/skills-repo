# Test plan: jpo-s1

Written and passing (9 tests). File: `tests/check-jpo-s1-product-ownership.js`, using a fake database that holds products for two accounts and applies the query's account filter.

| Acceptance criterion (AC) | Test |
|---|---|
| AC1 other account's product | Post as account A with account B's product; expect 400 and no insert |
| AC2 unknown product | Same expectation and same message |
| AC3 own product or none | Expect creation and the same stages as today |
| AC4 existing bad row | List as account A; B's product name is absent |

A fake that ignores the account filter would pass wrongly, so the test must also assert that the query parameters include the session's account. The SQL for AC4 should additionally be run once against a real PostgreSQL instance.

## Verification script (manual)

1. Create a journey on your own product; it appears with the product name.
2. Repeat the request with an identifier that is not yours; expect an error and no new journey.
