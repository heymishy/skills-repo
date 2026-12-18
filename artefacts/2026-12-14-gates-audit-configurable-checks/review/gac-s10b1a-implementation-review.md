# Implementation review: gac-s10b1a (resolve a product's repository for its own tenant and read its rule file)

**Reviewer:** an independent review agent (separate from the builder), 2026-12-18
**Verdict:** PASS WITH FINDINGS (two LOW, both fixed after the review)

## Scope checked

All 19 acceptance criteria and every architecture constraint in the story were checked against `src/web-ui/modules/tenant-rules.js` and `src/web-ui/adapters/tenant-rules-reader.js`: the order of answers (test mode, tenant check, no product, lookup), the thirteen-field result object, the nine classes, the one absolute 1500 millisecond deadline passed as `deadline - now` before each request, the over-1-MB case, the exact stub messages, the tenant-scoped lookup (product id and tenant id, no feature slug), and no token, path or file text in logged output. No deviation was found.

Files touched match the contract: the two new source files, `product-repo.js`, `artefact-fetcher.js` (one line, the entry `size`), `fake-test-db.js`, the new test file and the plan. `server.js` is untouched; the production wiring remains gac-s10b1c2.

## Mutation checks

26 single-line breakages of the new code were each run against the story test; 26 were killed and none survived. They covered the SQL parameter order and tenant condition, the test-mode shortcut, the null provider rule, a full budget per request, the `size` mapping, class names, loader notices, tenant mismatch, the unwired stubs, `readAt` on unreadable, the unwired mapping, the 1 MB boundary, the deadline value, the timeout cause, the no-product state, the root-listing check, the lookup failure, the `DATABASE_URL` check, logging the token, `floors`, the hash on a too-large result, the session tenant fallback, the folder mapping and a null token.

## Findings

- LOW: `getDbPool()` was called outside a guard, so a throw there would escape the resolver (AC17). Fixed: it is now inside a guard and gives `lookup-failed`.
- LOW: a reader result with a class outside the named set passed through unvalidated. Fixed: a class that is not one a reader may return becomes `fetch-failed`.

The story test file passes 56 of 56 after both fixes.
