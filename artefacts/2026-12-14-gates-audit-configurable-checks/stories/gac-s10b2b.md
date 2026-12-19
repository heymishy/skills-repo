**Superseded 2026-12-19 by gac-s10b2b1 (the view) and gac-s10b2b2 (the refusal link and the live read memo) (split after review run 6; owner-approved, items B1 to B4 in `reference/gac-s10-group2-owner-confirmations.md`). Criteria 11 and 15 moved to the later story gac-s20 (list recorded results by feature). Kept for history; do not build from this file.**

## Story: Show the read state of the organisation's rule file on the gates view, with a refresh control

**Story ID:** gac-s10b2b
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

- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`): the view displays what gac-s10b1a resolved. Design system: follows `DESIGN.md` including its 768px rule; `hasDesignSystemTrack: true`; server rendered through `renderShellWithNav` (the shared page wrapper every full-page handler must call). Every AC below is asserted on rendered text or markup, not CSS layout, so none needs classification under the layout rule.
- **Touchpoints.** `handleGetGates` in `src/web-ui/routes/gates.js` and the panel render in `src/web-ui/modules/gates-panel.js` (this story renders the notice block at the top of the product section; gac-s10c4a renders the settings block below it and above the rule diagram; gac-s10c3 adds the CI advisory note below the settings); the refresh route is gac-s10b1b; `governance/check-list.json` and the tests that run `node scripts/check-gate-list.js` if a cited line moves.
- **Product selection.** One product at a time via a `product` query parameter that must be a product of the signed-in person's own tenant (otherwise 404), defaulting to the tenant's first product by name that has a connected repository, with a selector for the others. A tenant with no product that has a connected repository sees the `no-repository` notice.
- **Fixed wording.** Each notice starts with a state word and sits in a `role="alert"` block. `No repository:` "No repository is connected to this product, so the platform's own values apply." with a link to the existing product repository connection page. `No rule file:` "No rule file was found in a repository that could be read, so the platform's own values apply." `Could not read:` "The rule file could not be read with your sign-in. <class sentence> A colleague with access may see a different result. Moving on from a checked stage is refused for this product until it can be read." `Malformed:` "The rule file governance/tenant-rules.json is malformed: <reason>. <malformed sentence> Moving on from a checked stage is refused for this product until it is fixed." The nine class sentences and the malformed sentence are exactly those of gac-s10b1c1, word for word (including `not-a-file` and `malformed` ending `then confirm again`): `repository-not-visible`: "Your sign-in cannot see this repository, or it is empty. Ask a repository owner to give you access, then confirm again."; `fetch-failed`: "GitHub refused or failed the request (for example an expired sign-in, a rate limit, or an organisation approval or single sign-on restriction that answers 403). Sign in again, or ask an organisation owner to approve the application, then confirm again."; `timeout`: "GitHub did not answer in time. Confirm again in a minute."; `not-a-file`: "governance/tenant-rules.json is a folder, a link or a submodule. Replace it with a plain file, then confirm again."; `reader-not-wired`: "The platform could not read rule files (a configuration fault). Tell your platform team."; `product-not-found`: "This journey's product could not be found for your organisation. Tell your platform team."; `provider-unsupported`: "This product's repository is not on GitHub, and rule files can only be read from GitHub. Tell your platform team."; `lookup-failed`: "The platform could not look up this product (a database fault). Tell your platform team."; `tenant-mismatch`: "This journey does not belong to your organisation. Check that you are signed in to the right organisation."; `malformed`: "Fix the file at governance/tenant-rules.json and commit it; it is read again automatically within 5 minutes (another server can take that long too), then confirm again.". This story appends to the gac-s10b1c1 refusal message: ` Or press refresh on the gates view for this product.` with a link to that view.
- **Refresh outcomes.** The gac-s10b1b route redirects to `/gates?product=<id>&refresh=<outcome>`; the view renders the notice from that value: `ok`: "Refreshed."; `too-soon`: "Refreshed less than 30 seconds ago."; `failed` with `class`: "Could not refresh (<class>); the earlier copy is still in use."; `no-repository`: the `No repository:` notice. The refresh control is a button element posting to the gac-s10b1b route with the CSRF token.
- **The cost of the live read.** An `unreadable` result is never cached (gac-s10b1b), so opening the view for a product in that state makes up to two GitHub requests with the viewer's token on every page load. This is accepted, with limits: the same 1500 millisecond deadline, and the view (never the confirm path) remembers an `unreadable` result for the same person and product for 10 seconds, so a reload within 10 seconds makes no new request. The page must render within the budget with the `Could not read` notice and the class `timeout`. A negative memo of 10 seconds in the view does not contradict gac-s10b1b, which never caches failures for the confirm path.
- MC-SEC-01 (mandatory security constraint on unsanitised text): everything file-derived or error-derived is escaped; the token never appears in a page. Rows written before gac-s10b2a hold null rule file columns and are labelled "recorded before rule files existed", never `none`.

## Dependencies

- **Upstream:** gac-s10b2a, gac-s10b1b
- **Downstream:** gac-s10c4a, gac-s10c4b, gac-s10c3, gac-s19

## Acceptance Criteria

**AC1:** Given an `unreadable` state with each of the nine classes (one row each, sentences exactly as in gac-s10b1c1) (one row each), When the gates view is opened, Then it shows the `Could not read` notice containing exactly that class's sentence from the table.

**AC2:** Given state `no-repository`, When the view is opened, Then it shows the `No repository:` notice with a link to the product repository connection page.

**AC3:** Given state `no-file`, When the view is opened, Then it shows the `No rule file:` notice.

**AC4:** Given state `malformed` with the reason `the file holds a duplicate key`, When the view is opened, Then it shows the `Malformed:` notice with that reason and the malformed sentence.

**AC5:** Given state `unreadable`, When the view is opened, Then the page does not contain `platform defaults apply` or `platform's own values apply`.

**AC6:** Given each of the four notices, When the page is rendered, Then it is a `role="alert"` block that begins with its state word.

**AC7:** Given the view, When it is rendered, Then the refresh control is a button element reachable by keyboard that posts with the CSRF token.

**AC8:** Given the view opened with `refresh=too-soon`, When it is rendered, Then it shows "Refreshed less than 30 seconds ago."

**AC9:** Given the view opened with `refresh=failed&class=timeout`, When it is rendered, Then it shows "Could not refresh (timeout); the earlier copy is still in use."

**AC10:** Given either gac-s10b1c1 refusal, When the message is produced after this story, Then it ends with ` Or press refresh on the gates view for this product.` and a link to that view.

**AC11:** Given rows with null rule file columns, When the view shows them, Then they are labelled "recorded before rule files existed", not `none`.

**AC12:** Given a `product` parameter that is not a product of the person's tenant, When the view is opened, Then the answer is 404; and Given no parameter, Then the first product by name with a connected repository is shown with a selector for the others.

**AC13:** Given an unreadable product and a slow server, When the view is opened, Then the page renders within the budget with the `Could not read` notice and the class `timeout`, and a reload within 10 seconds makes no new GitHub request.

**AC14:** Given file-derived or error-derived text containing markup, When the page is rendered, Then it appears escaped and the page contains no token.

**AC15:** Given a recorded row whose `rule_file_state` is `no-product`, When the view lists it, Then it is labelled `No product linked: the platform's own values applied.`

## Out of Scope

- Reading, caching, refusing (gac-s10b1a to gac-s10b1c2); recording (gac-s10b2a); the settings display (gac-s10c4a, gac-s10c4b); the CI note (gac-s10c3).
- The file's own text in the view (gac-s19).

## NFRs

- **Performance:** Cached states add under 50 milliseconds; an unreadable state may make up to two requests inside the 1500 millisecond budget, at most once per 10 seconds per person and product.
- **Security:** Escaped output; tenant-scoped product selection; no token in a page.
- **Accessibility:** Notices are `role="alert"` blocks that begin with a state word; the refresh control is a keyboard reachable button.
- **Audit:** Not applicable: display only.

## Complexity Rating

**Rating:** 2
**Reason:** Fixed notices and a refresh control on an existing view, with one decided cost for the live read.
**Scope stability:** Stable

## Review findings answered

Run 1: 1-M7 (design track): the flag and AC6, AC7, AC14. 1-L6 (which screen): the gates view. 1-M5 (old-row label): AC11.
Run 2: 2-L3 (viewer's token differs from the confirmer's): the `Could not read` wording. gac-s10b2 run 2 notes are moved here.
Run 3 (`review/gac-s10b2-review-3.md`): 3-M1 (wording for all classes and state words): the table, AC1 to AC6. 3-M4 (live GitHub read on every load): "The cost of the live read" and AC13. 3-L2 (no product with a repository): the product selection bullet. 3-M5 (size): split. 3-M2, 3-M3: gac-s10b2a. gac-s10b1 3-M5 (refusal names a button that does not exist yet): AC10 appends the link only once the button exists.
Run 4 (decisions.md, 2026-12-18): the `lookup-failed` class sentence and the shown `no-product` state (AC1, AC15).
Run 5 (decisions.md, 2026-12-18 and `review/gac-s10b1b-review-5.md` 5-M4): the nine class sentences and the malformed sentence are exactly those of gac-s10b1c1, including `then confirm again`; the refresh notices are driven by the `refresh` query value of the gac-s10b1b redirect (AC8, AC9).
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
