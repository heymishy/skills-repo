## Story: Show the read state of the organisation's rule file on the gates view, with a product selector and a refresh control

**Story ID:** gac-s10b2b1
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **see on the gates view which state my organisation's rule file is in, what to do about it, and refresh it**,
So that **an outage, a missing file and a malformed file are never confused and I know the next step**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor); Metric 3 (a person who did not build it can understand the view)
**How:** It tells a person on the same view as the rule diagram what state their file is in and how to recover, in fixed words.

## Architecture Constraints

- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`): the view displays what the resolver `resolveTenantRules` (gac-s10b1a, merged) returned; it computes no rule. Design system: follows `DESIGN.md` including its 768px rule; `hasDesignSystemTrack: true`; server rendered through `renderShellWithNav` (the shared page wrapper every full-page handler must call). New CSS uses the design tokens only (`var(--...)`), and `node scripts/check-design-tokens.js` is run on each changed file. The criteria below are asserted on rendered text or markup, not CSS layout, so none needs classification under the layout rule (CLAUDE.md B2); the structural check of the selector and the notice block against `DESIGN.md`'s 768px rule is the platform owner's manual review at definition of ready (DoR).
- **Split from gac-s10b2b (owner decision, 2026-12-19, item B2).** This story is the view. The refusal link in the confirm refusal and the live read time limit with its 10 second memory are gac-s10b2b2, which depends on this story; the two are released together (without gac-s10b2b2 a reader that never answers would hold the page). Criteria 11 and 15 of the old story (the labels for rows recorded before rule files existed and with no product) are not here: they describe a list of recorded rows that no story builds (owner decision, item B1) and go to the later story gac-s20 (list recorded results by feature).
- **Touchpoints.** `renderGatesBody` and `handleGetGates` in `src/web-ui/routes/gates.js` (this story renders the notice block and the selector at the top of the product section, before the legend and diagrams; gac-s10c4a renders the settings block below the notice block); a new module `src/web-ui/modules/gates-rule-notices.js` (the render functions for the four notices, the refresh outcomes and the selector); a new module `src/web-ui/modules/rule-file-wording.js` (below); a new tenant scoped product query (below); `src/web-ui/routes/journey.js` (only to require the wording module, with no change of behaviour); `gates-panel.js` is not changed. `governance/check-list.json` and the tests that run `node scripts/check-gate-list.js`: 14 entries cite `journey.js`, so moving the sentences out moves cited lines, which the builder updates. Tests: `tests/check-gac-s10b2b1-gates-view-notices.js` (new) and the existing `tests/check-gac-s10b1c1-confirm-refusal.js`, `tests/check-gac-s10b1c2-relay-wiring.js` and `tests/check-gac-s10c2-web-modes.js`, each unchanged and passing.
- **One source for the wording (6-M1).** The nine class sentences, the malformed sentence and the statuses move from private variables in `journey.js` to `src/web-ui/modules/rule-file-wording.js` (new), which `journey.js` and the gates view both require; `journey.js` behaviour and its tests do not change. The test for AC1 reads the same constants, so the view cannot drift from the refusal.
- **What the view shows for each resolver state (6-M4).** The resolver returns seven states. `file`: no notice here (the settings block is gac-s10c4a). `no-repository`, `no-file`, `unreadable`, `malformed`: the notices below. `not-read-test-mode` (only when `NODE_ENV` is `test` and no reader is wired): no notice in this story (gac-s10c4b defines its line). `no-product` and `tenant-mismatch` cannot arise from `/gates` (the view always has one of the person's own products and passes no journey tenant) and have no display. The view takes the resolver from `deps.resolveTenantRules` when given (the test seam; `handleGetGates` already takes `deps`), otherwise the real one, called with `{ journeyTenantId: null, sessionTenantId, productId, pool, token, login }` where `token` and `login` come from `req.session.accessToken` and `req.session.login`. The viewer's own token is used, never a colleague's.
- **Product selection (6-M6).** One product at a time via a `product` query parameter. A value that is not a UUID, or that is not a product of the signed-in person's own tenant, answers 404 before any query. With no parameter the view shows the tenant's first product by name that has a connected repository, with a selector (a list of links) for the others. The tenant scoped query `listProductsWithRepoForTenant(pool, tenantId)` is a new function in `src/web-ui/modules/tenant-rules-wiring.js` or the product module the builder finds (named in the implementation plan), returning id, name, `repo_owner` and `repo_name` ordered by name, and the fake database answers it. A tenant with no product that has a connected repository sees the `No repository:` notice with no resolver call; the link in that case is `/products` (the products list), and for a product that exists the link is `/products/<id>` (the product page holds the connection form).
- **Fixed wording.** Each notice starts with a state word and sits in a `role="alert"` block. `No repository:` "No repository is connected to this product, so the platform's own values apply." with a link to the product repository connection page. `No rule file:` "No rule file was found in a repository that could be read, so the platform's own values apply." `Could not read:` "The rule file could not be read with your sign-in. <class sentence> A colleague with access may see a different result. Moving on from a checked stage is refused for this product until it can be read." `Malformed:` "The rule file governance/tenant-rules.json is malformed: <reason>. <malformed sentence> Moving on from a checked stage is refused for this product until it is fixed." The reason is shown as given and escaped; it comes from the interpretation function's fixed list (for example `the file is empty`, `the file holds a duplicate key`) plus `the file is over 1 MB and cannot be read`, never file text. The nine class sentences and the malformed sentence are exactly those of gac-s10b1c1, word for word (including `not-a-file` and `malformed` ending `then confirm again`): `repository-not-visible`: "Your sign-in cannot see this repository, or it is empty. Ask a repository owner to give you access, then confirm again."; `fetch-failed`: "GitHub refused or failed the request (for example an expired sign-in, a rate limit, or an organisation approval or single sign-on restriction that answers 403). Sign in again, or ask an organisation owner to approve the application, then confirm again."; `timeout`: "GitHub did not answer in time. Confirm again in a minute."; `not-a-file`: "governance/tenant-rules.json is a folder, a link or a submodule. Replace it with a plain file, then confirm again."; `reader-not-wired`: "The platform could not read rule files (a configuration fault). Tell your platform team."; `product-not-found`: "This journey's product could not be found for your organisation. Tell your platform team."; `provider-unsupported`: "This product's repository is not on GitHub, and rule files can only be read from GitHub. Tell your platform team."; `lookup-failed`: "The platform could not look up this product (a database fault). Tell your platform team."; `tenant-mismatch`: "This journey does not belong to your organisation. Check that you are signed in to the right organisation."; `malformed`: "Fix the file at governance/tenant-rules.json and commit it; it is read again automatically within 5 minutes (another server can take that long too), then confirm again.". Because `tenant-mismatch` and `product-not-found` cannot arise on this view, the test injects all nine classes through the `deps.resolveTenantRules` double and checks each sentence against the shared constants.
- **Refresh outcomes and control.** The gac-s10b1b route `POST /gates/rules/refresh` (merged; behind `authGuard` and `requireNonViewer`, form field `product`) redirects `303` to `/gates?product=<id>&refresh=<outcome>`; the view renders from that value: `ok`: "Refreshed." in a `role="status"` block; `too-soon`: "Refreshed less than 30 seconds ago." in a `role="status"` block; `failed` with `class`: "Could not refresh (<class>); the earlier copy is still in use." in a `role="alert"` block; `no-repository`: the `No repository:` notice. The refresh control is a button element in a form posting to that route with the product id in `product` and the session's CSRF token in the `_csrf` field (generated with the existing `_csrf.generateCsrfToken` and placed with `csrfField`); it is shown to a person who may confirm and not to a viewer (the route refuses a viewer).
- **Query values are never echoed (6-M5).** The view maps `refresh` and `class` to fixed wording only: an unknown `refresh` value shows nothing; an unknown `class` shows `fetch-failed`; a value is never echoed. The refresh is not recorded (no audit entry).
- MC-SEC-01 (mandatory security constraint on unsanitised text): everything file-derived or error-derived is escaped through `escapeText` (`escHtml`, exported from `routes/gates.js`); the token never appears in a page. Product constraints 2 and 5.

## Dependencies

- **Upstream:** gac-s10b1a, gac-s10b1b, gac-s10b1c1 (the sentences it moves) - all merged; gac-s10b2a (signed off, being built; this story does not read recorded rows)
- **Downstream:** gac-s10b2b2, gac-s10c4a, gac-s10c4b, gac-s19

## Acceptance Criteria

**AC1:** Given an `unreadable` state with each of the nine classes (one row each, sentences exactly as the shared constants in `rule-file-wording.js`), When the gates view is opened, Then it shows the `Could not read` notice containing exactly that class's sentence.

**AC2:** Given state `no-repository`, When the view is opened, Then it shows the `No repository:` notice with a link to the product's page `/products/<id>`.

**AC3:** Given state `no-file`, When the view is opened, Then it shows the `No rule file:` notice.

**AC4:** Given state `malformed` with the reason `the file holds a duplicate key`, When the view is opened, Then it shows the `Malformed:` notice with that reason and the malformed sentence.

**AC5:** Given state `unreadable`, When the view is opened, Then the page does not contain the `No rule file:` or `No repository:` state words and no phrase of the form `platform` followed by `apply` or `applied` in the same sentence.

**AC6:** Given each of the four notices, When the page is rendered, Then it is a `role="alert"` block that begins with its state word.

**AC7:** Given the view opened by a person who may confirm, When it is rendered, Then the refresh control is a button element reachable by keyboard inside a form that posts to `/gates/rules/refresh` with the product id and the session's CSRF token in `_csrf`; and Given a viewer, Then the control is not shown.

**AC8:** Given the view opened with `refresh=too-soon`, When it is rendered, Then it shows "Refreshed less than 30 seconds ago."

**AC9:** Given the view opened with `refresh=failed&class=timeout`, When it is rendered, Then it shows "Could not refresh (timeout); the earlier copy is still in use."

**AC10:** Given the view opened with `refresh=ok`, When it is rendered, Then it shows "Refreshed."; and Given `refresh=no-repository`, Then it shows the `No repository:` notice.

**AC11:** Given `refresh=failed&class=<script>` and Given an unknown `refresh` value, When the view is opened, Then the first page shows `Could not refresh (fetch-failed)` and does not contain the given text, and the second shows no refresh notice and does not contain the given text.

**AC12:** Given a `product` parameter that is not a UUID or not a product of the person's tenant, When the view is opened, Then the answer is 404 and no resolver call is made.

**AC12a:** Given no `product` parameter and a tenant with products, When the view is opened, Then the first product by name that has a connected repository is shown with a selector (links) for the others.

**AC12b:** Given a tenant whose products have no connected repository, When the view is opened with no parameter, Then it shows the `No repository:` notice linking to `/products`, and no resolver call is made.

**AC13:** Given file-derived or error-derived text containing markup (a malformed reason and a class double), When the page is rendered, Then it appears escaped and the page contains no token.

**AC14:** Given the shared wording module, When `journey.js` and the gates view are read, Then both require it and neither holds its own copy of a class sentence; and the tests `check-gac-s10b1c1-confirm-refusal.js`, `check-gac-s10b1c2-relay-wiring.js` and `check-gac-s10c2-web-modes.js` still pass unchanged.

## Out of Scope

- The refusal link and the live read time limit with the 10 second memory (gac-s10b2b2); the labels for rows recorded before rule files existed or with no product (gac-s20, a later story that lists recorded results by feature).
- Reading, caching, refusing (gac-s10b1a to gac-s10b1c2); recording (gac-s10b2a); the settings display (gac-s10c4a, gac-s10c4b); the CI note (gac-s10c4a).
- The file's own text in the view (gac-s19).

## NFRs

- **Performance:** A view within 60 seconds of a successful read by the same person adds under 50 milliseconds; the first view for a person, or after 60 seconds, makes one repository request (the reachability check); an unreadable state makes up to two requests inside the 1500 millisecond deadline (the memo that limits repeats is gac-s10b2b2). A test must not assert 50 milliseconds on a cold record.
- **Security:** Escaped output; tenant-scoped product selection; no token in a page; request values never echoed.
- **Accessibility:** Notices are `role="alert"` blocks that begin with a state word; refresh outcomes `ok` and `too-soon` are `role="status"`; the refresh control is a keyboard reachable button.
- **Audit:** The refresh is not recorded; display only.

## Complexity Rating

**Rating:** 2
**Reason:** Fixed notices, a selector and a refresh control on an existing view, with a wording module and a product query.
**Scope stability:** Stable

## Review findings answered

Runs 1 to 5: carried from gac-s10b2b (see `stories/gac-s10b2b.md`, "Review findings answered").
Run 6 (`review/gac-s10b2b-review-6.md`) and the owner decisions of 2026-12-19 (`reference/gac-s10-group2-owner-confirmations.md` items B1 to B4): 6-H1 (AC11, AC15 have no surface): moved out to gac-s20 (B1). 6-H2 (refusal link): moved to gac-s10b2b2 (B2, B3). 6-H3 (memo never cleared): gac-s10b2b2 (B4). 6-M1 (one source for the sentences): the wording module and AC14. 6-M2 (time limit): gac-s10b2b2. 6-M3 (false 50 millisecond claim): the Performance NFR. 6-M4 (seven states): the state table and the test seam. 6-M5 (query values): AC11. 6-M6 (product selection): the product selection bullet, AC12 to AC12b. 6-M7 (refresh outcomes, viewer, CSRF): AC7, AC10. 6-M8 (size): the split. 6-L1 (duplicate words, AC12 split): AC1, AC12 to AC12b. 6-L2 (768 structural review): the design bullet. 6-L3 (AC5 phrasing): AC5. 6-L4 (audit line): the Audit NFR. 6-L5 (reason strings): the Fixed wording bullet. 6-L6: dropped, a `no-file` result follows a successful repository check.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
