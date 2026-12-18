## Story: Refuse the move on, in the gate confirm and the stories route, when an organisation's rule file cannot be read or is malformed

**Story ID:** gac-s10b1c1
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **have the move on from a stage refused, with a clear reason and how to recover, when my organisation's rule file cannot be read or is malformed**,
So that **nobody can step below our rules by lacking access, by an outage or by a typo, and the web never says a stage was held back when it was not**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It is the point where a read failure becomes a refusal, in the code path production actually runs, with fixed statuses and fixed recovery sentences.

## Architecture Constraints

- **Owner decision on where the refusal sits (decisions.md, 2026-12-18).** By the time the rules are read the stage is already recorded complete and its artefact committed: the chat-turn handler in `src/web-ui/routes/skills.js` (about lines 5913 to 6058) does both and sets `session._stageDone`. The move on to the next stage is what is refused, the wording the existing gac-s4 refusal uses. The read goes in `handlePostGateConfirm` in `src/web-ui/routes/journey.js` (about line 2605) outside the `if (!session._stageDone)` block, before `runAndRecord` (about line 2788) and before the definition-of-ready refusal call (about line 2807). It is not moved into `skills.js`.
- **Which function, which stages, what is handed on.** The handler, the stories route and the relay path all call the one exported function `resolveTenantRules` (gac-s10b1a; the cache of gac-s10b1b sits inside it around the reader call, so "through the cache" needs no separate function). The handler calls it once per confirmation and then calls `runAndRecord({ ..., rules })`, where `rules` is the `resolvedRules` object; both validator call sites (gac-s10c1a) and the mode choice (gac-s10c2) use that one argument and name. The read and the refusal apply only to the five stages that have rule checks (`STAGE_GATES` in `gate-check-results.js`: discovery, benefit-metric, definition, test-plan, definition-of-ready). Other stages never read the file and are never refused because of it.
- **The stories route guard.** `handlePostStories` (about line 3402) is a real bypass for the definition stage (after a refusal at definition the person could post stories and reach review with the definition checks never run or recorded). The guard applies when the journey has completed `definition` (the only way to reach the route) and does nothing otherwise (the route behaves as today), calls the same `resolveTenantRules` (same cache), returns the same refusal responses when the state is refused, and proceeds for `no-product` and for any state that is not refused. The "more stories" branches (about lines 3109 to 3194) are inside `handlePostGateConfirm` after the read and are covered.
- **Journeys with no product.** A journey created without a product (`handlePostJourney`, about line 516, never sets `productId`) gets the state `no-product` (gac-s10b1a): platform values, recorded and shown, not refused. Making a product required for a new journey when the tenant has a connected product is a follow-on story, named `gac-s10-require-product` and not written here.
- **The refusal and its status (owner decisions, 2026-12-18).** The body is `{ error, message, detail }`. A malformed file: HTTP 422, error `rule-file-malformed`, detail the reason. Unreadable: error `rule-file-unreadable`, detail the class, with 502 for `repository-not-visible` and `fetch-failed` (upstream read failures), 504 for `timeout`, 422 for `not-a-file` (the repository answered; the content at the path is unusable, like a malformed file), 404 for `tenant-mismatch` (a cross-tenant attempt reveals nothing and is not a platform fault), and 503 for the platform faults `reader-not-wired`, `product-not-found`, `provider-unsupported` and `lookup-failed`. Never 403 for a repository that is not visible, because the board relay turns 403 into "the security token is missing or expired". The refusal comes before `runAndRecord`, so no check results are recorded; the event `rule_file_unreadable` or `rule_file_malformed` is logged without the token, a raw path or file text, and carries `reason: 'tenant-mismatch'` for that class.
- **The message.** For `unreadable` it reads `Rule file governance/tenant-rules.json: <class sentence> The stage is already recorded as complete and its artefact committed; this refusal stops the move on to the next stage.` For `malformed` it reads `Rule file governance/tenant-rules.json is malformed: <reason>. <malformed sentence> The stage is already recorded as complete and its artefact committed; this refusal stops the move on to the next stage.` The class and malformed sentences, each carrying its own recovery, are: `repository-not-visible`: "Your sign-in cannot see this repository, or it is empty. Ask a repository owner to give you access, then confirm again."; `fetch-failed`: "GitHub refused or failed the request (for example an expired sign-in, a rate limit, or an organisation approval or single sign-on restriction that answers 403). Sign in again, or ask an organisation owner to approve the application, then confirm again."; `timeout`: "GitHub did not answer in time. Confirm again in a minute."; `not-a-file`: "governance/tenant-rules.json is a folder, a link or a submodule. Replace it with a plain file, then confirm again."; `reader-not-wired`: "The platform could not read rule files (a configuration fault). Tell your platform team."; `product-not-found`: "This journey's product could not be found for your organisation. Tell your platform team."; `provider-unsupported`: "This product's repository is not on GitHub, and rule files can only be read from GitHub. Tell your platform team."; `lookup-failed`: "The platform could not look up this product (a database fault). Tell your platform team."; `tenant-mismatch`: "This journey does not belong to your organisation. Check that you are signed in to the right organisation."; `malformed`: "Fix the file at governance/tenant-rules.json and commit it; it is read again automatically within 5 minutes (another server can take that long too), then confirm again.". The message does not mention a refresh button (gac-s10b2b draws it and appends the refresh link). These sentences are the only source; gac-s10b2b reuses them word for word.
- **Touchpoints named.** `src/web-ui/routes/journey.js` (the read, `handlePostStories`); `governance/check-list.json`, which cites `journey.js` in 14 entries (including line 2807) and fails `src/enforcement/check-list.js` when a cited line moves or stops quoting the text, so quotes, line numbers and the web notes (about line 176 and siblings) are updated; the tests that run `node scripts/check-gate-list.js` (`tests/check-gac-s4-web-check-results.js` about line 935 and `tests/check-gac-s1-check-list.js`); the eight existing tests listed in gac-s10b1a that drive this handler with a `productId` and hand-rolled pools; `node scripts/check-journey-fixture-usage.js` for any `journey.js` test (Category F). ADR-020 (the person's own token, never a service account) and ADR-025 (tenant scoping at the application layer) govern.
- **Release order.** This story alone makes every checked confirmation for every product with a connected repository depend on a GitHub read and refuse on a malformed file, while changing no verdict until gac-s10c1a ships. That is deliberate: it ships with gac-s10c1a, or gac-s10c1a follows promptly. The relay, the board and the journey page for the refusal are gac-s10b1c2, which builds after this story.
- **A future web editor** (gac-s11) must read the raw text so a malformed file cannot block its own repair. Tenant isolation, MC-SEC-01; the token is `req.session.accessToken`.

## Dependencies

- **Upstream:** gac-s10b1a, gac-s10b1b
- **Downstream:** gac-s10b1c2, gac-s10c1a, gac-s10b2a, gac-s10b2b, gac-s10c3

## Acceptance Criteria

**AC1:** Given a confirmation of a checked stage, When the handler runs, Then `resolveTenantRules` is called exactly once and `runAndRecord` receives the one `resolvedRules` object as its `rules` argument (asserted with spies on those two functions).

**AC2:** Given a confirmation of a stage that has no rule checks (for example review) and an unreadable or malformed file, When the handler runs, Then the rules are not read and the stage is not refused.

**AC3:** Given each refusal class (one table row each), When a checked stage is confirmed, Then the status and error are: malformed 422 `rule-file-malformed`; `repository-not-visible` and `fetch-failed` 502, `timeout` 504, `not-a-file` 422, `tenant-mismatch` 404, and `reader-not-wired`, `product-not-found`, `provider-unsupported` and `lookup-failed` 503, all `rule-file-unreadable`; and no row is 403.

**AC4:** Given the same two kinds of refusal, When the refusal is sent, Then `runAndRecord` is not called and no check results are recorded.

**AC5:** Given the same two kinds of refusal, When the refusal is sent, Then the event `rule_file_unreadable` or `rule_file_malformed` is written to the server log as one JSON line (the `tenant-mismatch` event through the `log` argument of `resolveTenantRules`), carries `reason: 'tenant-mismatch'` for that class, and the line contains no token, raw path or file text.

**AC6:** Given either refusal, When the message is read, Then it states that the stage is already recorded as complete and its artefact committed and that this refusal stops the move on to the next stage.

**AC7:** Given either refusal, When the message is read, Then it begins with `Rule file governance/tenant-rules.json` and, for a malformed file, gives the reason from gac-s10a1.

**AC8:** Given each of the ten rows of the recovery table (nine classes and malformed), When that class or the malformed reason occurs, Then the message contains exactly that row's sentence (one table-driven test, one row per class).

**AC9:** Given either refusal, When the message is read, Then it does not contain the word "refresh".

**AC10:** Given a session whose `_stageDone` is already true (the production sequence), When the gate confirm runs with an unreadable file, Then the move on is refused.

**AC11:** Given a session whose `_stageDone` is not set, When the gate confirm runs with an unreadable file, Then the move on is refused.

**AC12:** Given a journey that completed `definition` and whose confirm was refused as unreadable or malformed, When the person posts to `handlePostStories`, Then the same refusal response is returned and the review stage is not started.

**AC13:** Given a journey with no `productId`, When a checked stage is confirmed, Then the state is `no-product`, the stage is not refused, and the platform values apply; and the stories route proceeds for it.

**AC14:** Given the edits to `journey.js` (a guard test: it passes before any edit and fails once a cited line moves without the list being updated), When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with `governance/check-list.json` updated.

## Out of Scope

- The relay, the board, the journey page for the refusal, the real wiring and the two-tenant test (gac-s10b1c2).
- Resolving and caching (gac-s10b1a, gac-s10b1b); recording and the view (gac-s10b2a, gac-s10b2b); applying settings (gac-s10c stories).
- Stages without rule checks; making a product required for a new journey (the named follow-on story `gac-s10-require-product`, not written); moving the read into `skills.js`.

## NFRs

- **Performance:** A cached read adds under 50 milliseconds; an uncached read is bound by the 1500 millisecond deadline.
- **Security:** Refusal logs carry no token, path or file text; tenant isolation holds.
- **Accessibility:** The refusal message is plain text read in order.
- **Audit:** Each refusal is logged with its class or reason.

## Complexity Rating

**Rating:** 3
**Reason:** A fail closed refusal in the code path production runs, with a status table, a recovery table and a guard on a second route.
**Scope stability:** Unstable

## Review findings answered

Run 1: 1-H2 (unreadable has no outcome): AC3 to AC9.
Run 2: 2-H1 (read sits in a block production skips): the owner decision paragraph, AC6, AC10, AC11. 2-M3 (recovery): AC8. 2-M8 (check-list touchpoint): AC14.
Run 3: 3-M2 (product-less journeys): AC13. 3-M3 (every confirm refused): AC2. 3-M5 (recovery per class): AC8, AC9. 3-M6 (compound ACs): one outcome per AC.
Run 4 (`review/gac-s10b1c-review-4.md`): 4-M3 (gap text, `handlePostStories` bypass): the stories route guard and AC12, AC13. 4-M4 (name what `runAndRecord` receives): AC1. 4-L1 (split ACs): AC10, AC11. 4-L2 (statuses): AC3. 4-L4 (malformed sentence): the table row.
Run 5 (`review/gac-s10b1c-review-5.md`): 5-M1 (`not-a-file` has no status): 422 `rule-file-unreadable`, AC3. 5-M2 (which function is called once): `resolveTenantRules`, the cache sits inside it, AC1. 5-L2 (stories guard stage condition): the guard paragraph and AC12. 5-L3 (AC13 row for `not-a-file`): AC3. 5-L4 and gac-s10b1a 5-M1 (a cross-tenant attempt as 503): `tenant-mismatch` is its own class with 404, AC3, AC5. 5-M3 (`server.js` call) and 5-L1 (`kanban-view.js`): moved to gac-s10b1c2. This story is the handler half of the approved split of gac-s10b1c.
Run 6 (test plan, `test-plans/gac-s10b1c1-test-plan.md`): the event is written to the server log as one JSON line (AC5); the stories guard does nothing outside the completed-definition case (confirmed as intended); AC14 is labelled a guard.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
