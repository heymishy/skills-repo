## Story: Point a refused move on at the refresh control, and bound the cost of the live read on the gates view

**Story ID:** gac-s10b2b2
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

Abbreviations: B2, B3 and B4 below are items in the owner confirmations file `reference/gac-s10-group2-owner-confirmations.md` (not the CLAUDE.md layout rule); T46 is test 46 of `tests/check-gac-s10b1c1-confirm-refusal.js`; product constraints 2 and 5 are the two product constraints recorded in `product/constraints.md` for the rule file feature.

## User Story

As a **sceptical lead engineer**,
I want to **be told, when a move on is refused because the rule file cannot be read, where to press refresh, and to have the gates view never hang or hammer GitHub while the file is unreadable**,
So that **I can recover without asking anyone, and an outage does not turn every page load into a slow, repeated request**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It joins the refusal (what stopped me) to the refresh control (how I recover) and keeps the view usable while the file is unreadable.

## Architecture Constraints

- **Split from gac-s10b2b (owner decisions of 2026-12-19, items B2, B3, B4; `reference/gac-s10-group2-owner-confirmations.md`).** This story depends on gac-s10b2b1 (the view and the page the link points to) and is released with it. It edits merged code and merged tests; each such change is listed in the contract below, so none is a surprise to the builder.
- **The refusal link (B3).** The refusal is built in `src/web-ui/routes/journey.js` as the head, the class sentence and the tail (`_RULE_FILE_HEAD + ': ' + sentence + _RULE_FILE_TAIL`, now through the wording module of gac-s10b2b1) and is returned as JSON (`message`) and, for a browser, as an escaped paragraph on the "Rule file refused" page. For the classes `repository-not-visible`, `fetch-failed`, `timeout`, `not-a-file`, `reader-not-wired`, `provider-unsupported`, `lookup-failed` and a malformed file, for a journey with a product: the JSON `message` ends with the sentence ` Or press refresh on the gates view for this product.`; the body carries `refreshUrl` equal to `/gates?product=<productId>` (the product id is passed to the refusal from `_readRulesForJourney`, which has `journey.productId`); the browser page (`Accept: text/html`) shows the escaped message, including its final sentence, unchanged in the first paragraph (the existing page test requires the whole message contiguously), and a second paragraph holds one link with the visible text `Open the gates view for this product` whose `href` is `/gates?product=<productId>`, written from the validated address only and escaped as an attribute. The product id is used only when it matches the UUID pattern (the one `gates.js` uses for the refresh route, lower-cased); otherwise the refusal is produced exactly as before (no sentence, no `refreshUrl`, no link). For `tenant-mismatch` and `product-not-found` the message does not mention refresh and the body has no `refreshUrl` (the view answers 404 for another organisation's product and the refresh route answers 404 for a missing one). A journey with no product has no refusal of these classes.
- **The board.** The board relay in `src/web-ui/routes/products.js` (the rule-file branch of `handlePostProductFeatureAdvance`) builds a NEW body from `error`, `reason`, `message` and `detail`, so it drops `refreshUrl` today; it is edited to carry `refreshUrl: _ruleBody.refreshUrl` only when that is a string that starts with `/gates?product=`. The board (`src/web-ui/views/kanban-view.js`) shows only `reason` as plain text; the sentence appears there and no link is added on the board (a link there is out of scope).
- **Merged tests that change, listed (7-H1).** (1) `tests/check-gac-s10b1c1-confirm-refusal.js` (T46 is test 46 of that file): `T46 AC9 no refusal mentions refresh` (line about 367) is REVERSED for the eight classes (each message ends with the sentence and the body carries `refreshUrl`) and KEPT for `tenant-mismatch` and `product-not-found`; the key set assertion in `T9` to `T18` (line about 257, `['detail', 'error', 'message']`) becomes `['detail', 'error', 'message', 'refreshUrl']` for the eight classes and stays as it is for the two; the helper `expectedMessage` (line about 221) appends the sentence for the eight classes, which updates `T36` to `T45` and `T49` to `T51`. This is an explicit, listed contract change made inside this story and no other. (2) `tests/check-gac-s10b1c2-relay-wiring.js`: the helper `expectedMessage` (line about 57) appends the sentence for the eight classes, which updates the test `U1` (lines about 320 to 325), the relay tests (`I4` to `I8` and the board message check) and the page tests (`I11`, `I12`); the relay tests gain an assertion that `refreshUrl` is carried for the eight classes and not for the two. (3) `tests/check-gac-s10c2-web-modes.js` is NOT changed: its sentence belongs to the organisation block-mode refusal, a different message; it must still pass. (4) `governance/check-list.json`: 14 entries cite `journey.js`; the builder updates every moved line and runs `node scripts/check-gate-list.js` after each edit. No other merged assertion changes. gac-s10b2b1 AC14 ("no assertion changed") holds for that story alone; after this story the assertions listed here are the only ones changed.
- **The live read cost on the gates view (the cost of the live read, accepted by the owner earlier).** An `unreadable` result is never cached (gac-s10b1b), so opening the view for a product in that state makes up to two GitHub requests with the viewer's token on every page load. Limits: the view races the resolver against a 1700 millisecond timer and treats a lost race as class `timeout` (the merged resolver only hands its 1500 millisecond deadline to the reader; a reader that never answers would otherwise hold the page). The limit is `deps.resolveTimeoutMs` (default 1700) so a test can use a short value; the timer is cleared when the resolver answers; a result that arrives after the race is lost is ignored and never throws; a lost race is shown and stored as class `timeout` (the abandoned read may still fill the rules cache a moment later, which the confirm path may use and a refresh clears); and the view (never the confirm path) remembers an `unreadable` result for the same person and product for 10 seconds, so a reload within 10 seconds makes no new request. In `handleGetGates` the memo is read after the product has been validated and found to have a connected repository and before the resolver is called; a hit shows the `Could not read` notice for the stored class with no resolver call; a miss calls the resolver through the race, and an `unreadable` answer (including a lost race and a resolver that throws, shown as `lookup-failed`) is stored. An entry is valid while its age is less than 10000 milliseconds on the memo's clock. The race uses `deps.setTimer` and `deps.clearTimer` when given (default `setTimeout` and `clearTimeout`) so a test can count the timers it starts and clears. A negative memo in the view does not contradict gac-s10b1b, which never caches failures for the confirm path.
- **The memory (B4).** It lives in `src/web-ui/modules/tenant-rules-view-memo.js` (new), exporting `get(tenantId, productId, login)`, `set(tenantId, productId, login, unreadableClass)`, `clear(tenantId, productId, login)`, `setClock(fn)`, `reset()` and `size()`; the key is tenant id, product id lower-cased, and login (never the token), joined so that no two different triples collide; an entry holds only the class string and the time it was written; an empty login is never stored or read; the injectable clock defaults to `Date.now` (the stub-throws rule does not apply because a real clock is the safe default); at most 500 entries are held (the oldest by write time is dropped first). The memory is in the server process, so on a deployment with more than one server a refresh clears only that server's entry and another can show a stale notice for up to 10 seconds. Any refresh outcome (`ok`, `too-soon`, `failed`, `no-repository`) for that person and product clears the entry: the refresh handler `handlePostRulesRefresh` in `src/web-ui/routes/gates.js` clears it, for the validated product id lower-cased, when `refreshTenantRules` has returned an outcome other than `not-found` or has thrown, and before it redirects, so the view that follows reads fresh; the answers 302 (no session), the CSRF refusal, 404 for an id that is not a UUID and 404 for a `not-found` outcome clear nothing. Only `unreadable` results are stored.
- **Small pins from the test plan.** The memory holds its entries in a `Map` and exports `size()` (the canary test inspects stored keys and values through `size()` and a spy on the map); a lost race still calls `clearTimer` on the handle it started (every started handle is cleared); the default 1700 is observed as the delay passed to `deps.setTimer`; the merged test T46 is renamed to say what it now asserts; the relay test harness has only rows from the eight classes, so the absence of `refreshUrl` for the other two is asserted in the new test file, not in `I4` to `I8`.
- **Touchpoints.** `src/web-ui/routes/journey.js` (`_readRulesForJourney`, `_sendRuleFileRefusal`), `src/web-ui/routes/products.js` (the relay), `src/web-ui/routes/gates.js` (`handleGetGates`, `handlePostRulesRefresh`), the new memo module, `src/web-ui/modules/rule-file-wording.js` (the tail sentence), the two merged test files above (the refresh test drives `handlePostRulesRefresh` through the wired reader adapter), `tests/check-gac-s10b2b2-refresh-link-and-memo.js` (new), `governance/check-list.json`. Tests that read committed files must tolerate CRLF checkouts.
- MC-SEC-01 (mandatory security constraint on unsanitised text): the link target is built from the validated product id (a UUID) only; nothing file-derived or request-derived is placed in it; the token is never in the memo, the message or a page. Tenant isolation: the memo key carries the tenant. Product constraints 2 and 5.

## Dependencies

- **Upstream:** gac-s10b2b1; gac-s10b1c1, gac-s10b1c2, gac-s10b1b (merged)
- **Downstream:** gac-s10c4a, gac-s10c4b (the view they extend is the one this story bounds)

## Acceptance Criteria

**AC1:** Given a refusal of class `repository-not-visible`, `fetch-failed`, `timeout`, `not-a-file`, `reader-not-wired`, `provider-unsupported`, `lookup-failed` or a malformed file (one row each), for a journey with a product whose id is a UUID, When the refusal is produced, Then the JSON `message` ends with ` Or press refresh on the gates view for this product.` and the body carries `refreshUrl` equal to `/gates?product=<productId>`.

**AC1a:** Given a journey whose product id is not a UUID, When a refusal of one of the eight classes is produced, Then the message does not mention refresh and the body has no `refreshUrl`.

**AC2:** Given the same eight refusals shown to a browser (`Accept: text/html`), When the page is rendered, Then the escaped message, including its final sentence, appears unchanged in the first paragraph, and a second paragraph holds one link with the visible text `Open the gates view for this product` whose `href` is `/gates?product=<productId>`; and for `tenant-mismatch` and `product-not-found` there is no such link.

**AC3:** Given a refusal of class `tenant-mismatch` or `product-not-found`, When the refusal is produced, Then the message does not mention refresh and the body has no `refreshUrl`.

**AC4:** Given the merged test file `tests/check-gac-s10b1c1-confirm-refusal.js`, When it runs after this story, Then T46 asserts the reversed behaviour for the eight classes and the kept behaviour for the two, and the key set assertion of `T9` to `T18` is as listed.

**AC4a:** Given every other expectation built from `expectedMessage` in the two merged test files, When they run, Then each matches the new message for the eight classes, and `tests/check-gac-s10c2-web-modes.js` passes unchanged.

**AC4b:** Given the edits to `journey.js`, When `node scripts/check-gate-list.js` runs, Then it passes with every moved line updated.

**AC5:** Given the board relay, When a refusal of one of the eight classes is relayed, Then the relayed body carries `refreshUrl` and the sentence reaches the board as text, and for `tenant-mismatch` and `product-not-found` the body carries no `refreshUrl`.

**AC6:** Given a reader that never answers and `deps.resolveTimeoutMs` set to 50, When the gates view is opened, Then the page is complete, shows the `Could not read` notice with the `timeout` sentence, and every timer started has been cleared (counted through `deps.setTimer` and `deps.clearTimer`); and the default is 1700 (read from the module, not waited for); one timing test with the real default asserts completion within 2000 milliseconds.

**AC7:** Given that page was shown, When the view is opened again for the same person and product within 10 seconds, Then the resolver (a double that counts calls) is called once in total.

**AC7a:** Given 10 seconds have passed on the memo's injected clock, When the view is opened again, Then the resolver is called again.

**AC8:** Given an unreadable product with a recorded memory and then a refresh that reads the file (the refresh handler driven through the wired reader adapter), When the view is opened straight after, Then it shows no `Could not read` notice; and Given the refresh form value in upper case, Then it clears the entry the view wrote for the lower case id.

**AC8a:** Given each of the other refresh outcomes (`too-soon`, `failed` including a thrown error, `no-repository`), Then the memory for that person and product is cleared before the view reads; and the answers 302, CSRF refusal and 404 clear nothing (both 404 cases: an id that is not a UUID, and a product of another organisation).

**AC9:** Given two people or two products, When one has an `unreadable` memory, Then the other is unaffected.

**AC9a:** Given 501 distinct keys, Then `size()` is 500, the first key written is gone, and the stored keys and values contain neither the token canary nor any file text.

**AC10:** Given a state other than `unreadable` (a file, no file, no repository, malformed, not-read-test-mode, no-product; one row each), When the view is opened twice within 10 seconds, Then nothing is memoised by this module.

## Out of Scope

- The view, its notices, the selector and the refresh control (gac-s10b2b1); the labels for rows recorded before rule files existed or with no product (gac-s20).
- A clickable link on the board; changing the 30 second refresh limit or the 5 minute cache.
- The settings display and the CI note (gac-s10c4a, gac-s10c4b).

## NFRs

- **Performance:** An unreadable state makes up to two requests inside the 1500 millisecond deadline, at most once per 10 seconds per person and product; the page is complete within 2000 milliseconds even if the reader never answers.
- **Security:** Link built from a validated UUID; no token in the memo, message or page; memo key carries the tenant.
- **Accessibility:** The refusal page link has visible text and is keyboard reachable.
- **Audit:** Not applicable: no new recorded event.

## Complexity Rating

**Rating:** 2
**Reason:** One new small module and a reversal of one merged test, but each change is named and the behaviour is narrow.
**Scope stability:** Stable

## Review findings answered

Run 8 (`review/gac-s10b2b2-review-8.md`): 8-M1 (clearing point and the two 404 cases): the memory bullet, AC8a. 8-M2 (view wiring, boundary, timer seam): the live read bullet, AC6. 8-M3 (sibling AC14 wording): the merged tests bullet.
Run 7 (`review/gac-s10b2b2-review-7.md`): 7-H1 (incomplete list of merged tests, one wrongly named): the merged tests bullet, AC4 to AC4b. 7-H2 (the board relay drops `refreshUrl`): the board bullet and AC5. 7-M1 (page rendering): AC2. 7-M2 (id not validated): AC1a. 7-M3 (memory interface): the memory bullet, AC8, AC9a. 7-M4 (timer seam): `deps.resolveTimeoutMs`, AC6. 7-M5 (observables): AC7, AC8a. 7-M6 (compound ACs): split. 7-L1 to 7-L4: the abbreviations line and the notes in the memory bullet.
Run 6 (`review/gac-s10b2b-review-6.md`) and the owner decisions B2 to B4 (2026-12-19): 6-H2 (AC10 conflicts with merged code and tests): AC1 to AC5 and the listed test changes. 6-H3 (memo never cleared): the memory bullet and AC8. 6-M2 (time limit not a number, compound AC): AC6 and AC7. 6-M8 (size): the split.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
