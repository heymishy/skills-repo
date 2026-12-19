## Story: Point a refused move on at the refresh control, and bound the cost of the live read on the gates view

**Story ID:** gac-s10b2b2
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **be told, when a move on is refused because the rule file cannot be read, where to press refresh, and to have the gates view never hang or hammer GitHub while the file is unreadable**,
So that **I can recover without asking anyone, and an outage does not turn every page load into a slow, repeated request**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It joins the refusal (what stopped me) to the refresh control (how I recover) and keeps the view usable while the file is unreadable.

## Architecture Constraints

- **Split from gac-s10b2b (owner decisions of 2026-12-19, items B2, B3, B4; `reference/gac-s10-group2-owner-confirmations.md`).** This story depends on gac-s10b2b1 (the view and the page the link points to) and is released with it. It edits merged code and merged tests; each such change is listed in the contract below, so none is a surprise to the builder.
- **The refusal link (B3).** The refusal is built in `src/web-ui/routes/journey.js` as the head, the class sentence and the tail (`_RULE_FILE_HEAD + ': ' + sentence + _RULE_FILE_TAIL`, now through the wording module of gac-s10b2b1) and is returned as JSON (`message`) and, for a browser, as an escaped paragraph on the "Rule file refused" page. For the classes `repository-not-visible`, `fetch-failed`, `timeout`, `not-a-file`, `reader-not-wired`, `provider-unsupported`, `lookup-failed` and a malformed file, for a journey with a product: the JSON `message` ends with the sentence ` Or press refresh on the gates view for this product.`; the body carries `refreshUrl` equal to `/gates?product=<productId>` (the product id is passed to the refusal from `_readRulesForJourney`, which has `journey.productId`); the browser page shows the sentence with a link to that address. For `tenant-mismatch` and `product-not-found` the message does not mention refresh and the body has no `refreshUrl` (the view answers 404 for another organisation's product and the refresh route answers 404 for a missing one). A journey with no product has no refusal of these classes.
- **The board.** The board relay passes the message through (`products.js`) and the board shows it as text (`src/web-ui/views/kanban-view.js`); the sentence appears there as plain text and no link is added on the board (a link there is out of scope). The touchpoints for the board are read and tested, not edited, unless the relay drops `refreshUrl` (it must carry the field through unchanged).
- **Merged tests that change, listed.** (1) `tests/check-gac-s10b1c1-confirm-refusal.js` test T46 `T46 AC9 no refusal mentions refresh` (line about 367) asserts that no refusal mentions refresh: it is REVERSED for the eight classes above (each now ends with the sentence and carries `refreshUrl`) and KEPT for `tenant-mismatch` and `product-not-found` (still no mention). This is an explicit, listed contract change, made inside this story and no other. (2) Every wording assertion in that file, in `tests/check-gac-s10b1c2-relay-wiring.js` and in `tests/check-gac-s10c2-web-modes.js` that compares a whole refusal message is updated to the new tail for the eight classes. (3) `governance/check-list.json`: 14 entries cite `journey.js`; the builder updates every moved line and runs `node scripts/check-gate-list.js` after each edit. No other merged assertion changes.
- **The live read cost on the gates view (the cost of the live read, accepted by the owner earlier).** An `unreadable` result is never cached (gac-s10b1b), so opening the view for a product in that state makes up to two GitHub requests with the viewer's token on every page load. Limits: the view races the resolver against a 1700 millisecond timer and treats a lost race as class `timeout` (the merged resolver only hands its 1500 millisecond deadline to the reader; a reader that never answers would otherwise hold the page); and the view (never the confirm path) remembers an `unreadable` result for the same person and product for 10 seconds, so a reload within 10 seconds makes no new request. A negative memo in the view does not contradict gac-s10b1b, which never caches failures for the confirm path.
- **The memory (B4).** It lives in `src/web-ui/modules/tenant-rules-view-memo.js` (new), keyed by tenant, product and login (never the token), with an injectable clock (default `Date.now`; the stub-throws rule does not apply because a real clock is the safe default), holding at most 500 entries (the oldest entry is dropped first). Any refresh outcome (`ok`, `too-soon`, `failed`, `no-repository`) for that person and product clears the entry: the refresh handler `handlePostRulesRefresh` in `src/web-ui/routes/gates.js` clears it before it redirects, so the view that follows reads fresh. Only `unreadable` results are stored.
- **Touchpoints.** `src/web-ui/routes/journey.js` (`_readRulesForJourney`, `_sendRuleFileRefusal`), `src/web-ui/routes/gates.js` (`handleGetGates`, `handlePostRulesRefresh`), the new memo module, `src/web-ui/modules/rule-file-wording.js` (the tail sentence), the three merged test files above, `tests/check-gac-s10b2b2-refresh-link-and-memo.js` (new), `governance/check-list.json`. Tests that read committed files must tolerate CRLF checkouts.
- MC-SEC-01 (mandatory security constraint on unsanitised text): the link target is built from the validated product id (a UUID) only; nothing file-derived or request-derived is placed in it; the token is never in the memo, the message or a page. Tenant isolation: the memo key carries the tenant. Product constraints 2 and 5.

## Dependencies

- **Upstream:** gac-s10b2b1; gac-s10b1c1, gac-s10b1c2, gac-s10b1b (merged)
- **Downstream:** gac-s10c4a, gac-s10c4b (the view they extend is the one this story bounds)

## Acceptance Criteria

**AC1:** Given a refusal of class `repository-not-visible`, `fetch-failed`, `timeout`, `not-a-file`, `reader-not-wired`, `provider-unsupported`, `lookup-failed` or a malformed file (one row each), for a journey with a product, When the refusal is produced, Then the JSON `message` ends with ` Or press refresh on the gates view for this product.` and the body carries `refreshUrl` equal to `/gates?product=<productId>`.

**AC2:** Given the same eight refusals shown to a browser, When the page is rendered, Then it shows the sentence with a link whose address is `/gates?product=<productId>`.

**AC3:** Given a refusal of class `tenant-mismatch` or `product-not-found`, When the refusal is produced, Then the message does not mention refresh and the body has no `refreshUrl`.

**AC4:** Given the merged tests of gac-s10b1c1, gac-s10b1c2 and gac-s10c2, When they run after this story, Then T46 asserts the reversed behaviour for the eight classes and the kept behaviour for the two, every other wording assertion matches the new tail, and `node scripts/check-gate-list.js` passes.

**AC5:** Given the board relay, When a refusal carrying `refreshUrl` is relayed, Then the field and the sentence reach the board unchanged and the board shows the sentence as text.

**AC6:** Given a reader that never answers, When the gates view is opened for that product, Then the page is complete within 2000 milliseconds and shows the `Could not read` notice with the `timeout` sentence.

**AC7:** Given that page was shown, When the view is opened again for the same person and product within 10 seconds, Then the reader is not called again; and Given 10 seconds have passed on the injected clock, Then the reader is called again.

**AC8:** Given an unreadable product with a recorded memory and then a refresh that reads the file, When the view is opened straight after, Then it shows no `Could not read` notice; and Given each of the other refresh outcomes (`too-soon`, `failed`, `no-repository`), Then the memory for that person and product is cleared before the view reads.

**AC9:** Given two people or two products, When one has an `unreadable` memory, Then the other is unaffected; and Given 501 distinct keys, Then the memory holds at most 500 and never holds a token.

**AC10:** Given a state other than `unreadable` (a file, no file, malformed), When the view is opened twice within 10 seconds, Then nothing is memoised by this module.

## Out of Scope

- The view, its notices, the selector and the refresh control (gac-s10b2b1); the labels for rows recorded before rule files existed or with no product (gac-s20).
- A clickable link on the board; changing the 30 second refresh limit or the 5 minute cache.
- The settings display and the CI note (gac-s10c4a, gac-s10c4b).

## NFRs

- **Performance:** An unreadable state makes up to two requests inside the 1500 millisecond deadline, at most once per 10 seconds per person and product; the page is complete within 2000 milliseconds even if the reader never answers.
- **Security:** Link built from a validated id; no token in the memo, message or page; memo key carries the tenant.
- **Accessibility:** The refusal page link has visible text and is keyboard reachable.
- **Audit:** Not applicable: no new recorded event.

## Complexity Rating

**Rating:** 2
**Reason:** One new small module and a reversal of one merged test, but each change is named and the behaviour is narrow.
**Scope stability:** Stable

## Review findings answered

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
