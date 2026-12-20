# Implementation review: gac-s10b2b2 (point a refused move on at the refresh control, bound the cost of the live read)

**Reviewer:** an independent agent (separate from the builder), at commit 19cbdb9cb. **Verdict:** PASS WITH FINDINGS. No source defect; two test-strength gaps (medium) and three low findings, all fixed in the review-fix commit and re-checked.

## Spec and quality

All sixteen criteria (AC1, AC1a, AC2, AC3, AC4, AC4a, AC4b, AC5, AC6, AC7, AC7a, AC8, AC8a, AC9, AC9a, AC10) are implemented as written. The link is built only from a validated UUID (lower-cased) and re-validated with a strict pattern before it is written to the page; the sentence has one copy (the wording module); the two classes tenant-mismatch and product-not-found get no sentence or link; the memory key is the JSON of tenant, lower-cased product and login, an entry holds only the class and the time, the cap is 500 (oldest by write time dropped), the age check is less than 10000 milliseconds; the race never rejects, ignores a late answer and clears its timer; the refresh handler clears after the not-found return and before the redirect. `server.js`, `kanban-view.js` and `tests/check-gac-s10c2-web-modes.js` are untouched. The only edits to merged tests are the listed contract changes plus one test-isolation line in `tests/check-gac-s10b2b1-gates-view-notices.js` (the view now remembers an unreadable result, so each open there resets the memory; no assertion changed).

## Findings and answers

1. MEDIUM, T20 and T44 were vacuous: the fixture id was all digits, so upper case equalled lower case and dropping the lower-casing survived. Fixed: both now use a product id with hex letters (`aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee`) and assert the lower-case address and that no upper-case id is on the page.
2. MEDIUM, T52 did not show that the other organisation's key was untouched (clearing on not-found survived). Fixed: an entry for the other product is set first and asserted still present.
3. LOW, a test that never settles left exit code 0. Fixed: the runner sets `process.exitCode = 1` before the loop.
4. LOW, the relay prefix check was only tested with off-site values. Fixed: `/gates`, `/gates?other=1` and `/gatesX?product=a` are asserted not carried.
5. LOW, nothing pinned the stored entry's fields. Fixed: T8 asserts the stored value has exactly the keys `at` and `cls`.

Equivalent mutants (no action): clearing with an upper-case id (the memory lower-cases), href not escaped (a validated UUID has nothing to escape), reading with an empty login (never stored).

## Mutation checks (48 by the reviewer)

45 killed, 3 equivalent, with the four survivors below re-run after the fixes by the builder.

| Mutation | Before fixes | After fixes |
|---|---|---|
| Clear on not-found too (M3) | survived | killed (T52) |
| refreshUrl without lower-casing (M28) | survived | killed (T20, T44) |
| Relay prefix loosened to `/gates` (M35) | survived | killed (T29) |
| Extra field in a stored entry (M46) | survived | killed (T8) |
| No race, plain await (M22) | killed only by a missing summary with exit 0 | exit code now 1 |

Other mutations killed on the first run: age `<=`; no clear in the refresh handler, on ok-only, on too-soon, on no-repository, on failed, on a thrown error, or after the redirect; key without tenant, login or lower-casing; cap 501 or newest dropped; non-unreadable states stored; timer not cleared; default delay changed; thrown resolver or lost race mapped to the wrong class; lost race not stored; memory read after the resolver or with the wrong key; sentence or link on the two classes; malformed without a link; UUID check removed; link merged into the first paragraph; relay drops or over-passes refreshUrl; unknown class stored raw; expired entry kept.
