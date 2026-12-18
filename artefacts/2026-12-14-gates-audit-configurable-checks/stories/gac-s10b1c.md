**Superseded 2026-12-18 by gac-s10b1c1 and gac-s10b1c2 (split after review run 5; owner-approved).**

## Story: Refuse the move on when an organisation's rule file cannot be read or is malformed, and prove two tenants read their own files

**Story ID:** gac-s10b1c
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
**How:** It is the point where a read failure becomes a refusal, in the code path production actually runs, and where the real adapter is wired and proven for two tenants.

## Architecture Constraints

- **Owner decision on where the refusal sits (decisions.md, 2026-12-18).** By the time the rules are read the stage is already recorded complete and its artefact committed: the chat-turn handler in `src/web-ui/routes/skills.js` (about lines 5913 to 6058) does both and sets `session._stageDone`. The move on to the next stage is what is refused, the wording the existing gac-s4 refusal uses. The read goes in `handlePostGateConfirm` in `src/web-ui/routes/journey.js` (about line 2605) outside the `if (!session._stageDone)` block, before `runAndRecord` (about line 2788) and before the definition-of-ready refusal call (about line 2807). It is not moved into `skills.js`.
- **Which stages, and what is handed on.** The handler resolves the rules once per confirmation, with `resolveTenantRules` (gac-s10b1a, through the cache of gac-s10b1b), and calls `runAndRecord({ ..., rules })` where `rules` is the `resolvedRules` object; both validator call sites (gac-s10c1a) and the mode choice (gac-s10c2) use that one argument and name. The read and the refusal apply only to the five stages that have rule checks (`STAGE_GATES` in `gate-check-results.js`: discovery, benefit-metric, definition, test-plan, definition-of-ready). Other stages never read the file and are never refused because of it.
- **Gaps (decisions.md, run 4).** A journey created without a product (`handlePostJourney`, about line 516, never sets `productId`) gets the distinct state `no-product` (gac-s10b1a): platform values, recorded and shown, not refused. Making a product required for a new journey when the tenant has a connected product is a follow-on story, named `gac-s10-require-product` and not written here. The "more stories" branches (about lines 3109 to 3194, `advanceToNextStory` and the next `test-plan` session) are inside `handlePostGateConfirm` after the read and are covered. `handlePostStories` (about line 3402) is a real bypass for the definition stage only (after a refusal at definition the person could post stories and reach review with the definition checks never run or recorded): this story adds one guard call there to the same resolver with the same refusal responses; for a journey with no product it proceeds.
- **The refusal and its status (owner decision, 2026-12-18).** The body is `{ error, message, detail }`. A malformed file: HTTP 422, error `rule-file-malformed`, detail the reason. Unreadable: error `rule-file-unreadable`, detail the class, with 502 for `repository-not-visible` and `fetch-failed` (upstream read failures), 504 for `timeout`, and 503 for the platform faults `reader-not-wired`, `product-not-found`, `provider-unsupported` and `lookup-failed`. Never 403 for a repository that is not visible, because the board relay turns 403 into "the security token is missing or expired". The refusal comes before `runAndRecord`, so no check results are recorded; the event `rule_file_unreadable` or `rule_file_malformed` is logged without the token, a raw path or file text. The relay and the journey page show the recovery sentence whatever the status.
- **The message.** For `unreadable` it reads `Rule file governance/tenant-rules.json: <class sentence> The stage is already recorded as complete and its artefact committed; this refusal stops the move on to the next stage.` For `malformed` it reads `Rule file governance/tenant-rules.json is malformed: <reason>. <malformed sentence> The stage is already recorded as complete and its artefact committed; this refusal stops the move on to the next stage.` The class and malformed sentences, each carrying its own recovery, are: `repository-not-visible`: "Your sign-in cannot see this repository, or it is empty. Ask a repository owner to give you access, then confirm again."; `fetch-failed`: "GitHub refused or failed the request (for example an expired sign-in, a rate limit, or an organisation approval or single sign-on restriction that answers 403). Sign in again, or ask an organisation owner to approve the application, then confirm again."; `timeout`: "GitHub did not answer in time. Confirm again in a minute."; `not-a-file`: "governance/tenant-rules.json is a folder, a link or a submodule. Replace it with a plain file, then confirm again."; `reader-not-wired`: "The platform could not read rule files (a configuration fault). Tell your platform team."; `product-not-found`: "This journey's product could not be found for your organisation. Tell your platform team."; `provider-unsupported`: "This product's repository is not on GitHub, and rule files can only be read from GitHub. Tell your platform team."; `lookup-failed`: "The platform could not look up this product (a database fault). Tell your platform team."; `malformed`: "Fix the file at governance/tenant-rules.json and commit it; it is read again automatically within 5 minutes (another server can take that long too), then confirm again.". The message does not mention a refresh button (gac-s10b2b draws it and appends the refresh link).
- **The relay, the board and the journey form (files approved again by the owner, 2026-12-18).** The board's Advance relay in `src/web-ui/routes/products.js` (about line 3983) maps any status of 500 or above to `{ error: 'advance-failed', detail: <raw body> }`, and `src/web-ui/views/kanban-view.js` (`_kbAdvanceErrorMessage`, about line 616) shows `body.detail` only for `validation-failed`, otherwise `body.reason`, else "Advance failed." So the relay passes `rule-file-unreadable` and `rule-file-malformed` bodies through with `reason` set to the message whatever the status (the existing `artefact-commit-failed` 502 has the same flaw and is left alone), and the board shows `reason`. The relay calls `handlePostGateConfirm(req, mockRes)` with no pool (about line 3936); the handler takes the pool from `getDbPool()` when its own argument is absent, and with neither (local mode, `DATABASE_URL` unset) the state is `no-repository`. The main journey form is a plain HTML form POST (`journey.js` about line 875): for `Accept: text/html` the handler answers with a titled page (message escaped, a back link), as the definition-of-ready 422 already does (`_wantsPage`).
- **Wiring (injectable adapter rule, D37, parts 2 and 4).** The named function `wireTenantRulesReader()` in `src/web-ui/modules/tenant-rules-wiring.js` wires the real reader; `server.js` calls it when `NODE_ENV !== 'test'`. The behavioural wiring test: `artefact-fetcher.js` reads `GITHUB_API_BASE_URL` when first loaded, so the test sets it before the first require (a child process or fresh module registry), calls `setFetchRepoPath(realFetchRepoPath)` itself (server.js wires it only outside test mode) then `wireTenantRulesReader()`; the local fake GitHub server serves the exact URLs `.../contents/governance/tenant-rules.json` and `.../contents/`.
- **Touchpoints named.** `src/web-ui/routes/journey.js` (the read, `handlePostStories`, the HTML page); `src/web-ui/routes/products.js` and `src/web-ui/views/kanban-view.js` (the relay and the board); `src/web-ui/server.js`; `governance/check-list.json`, which cites `journey.js` in 14 entries (including line 2807) and fails `src/enforcement/check-list.js` when a cited line moves or stops quoting the text, so quotes, line numbers and the web notes (about line 176 and siblings) are updated; the tests that run `node scripts/check-gate-list.js` (`tests/check-gac-s4-web-check-results.js` about line 935 and `tests/check-gac-s1-check-list.js`); the eight existing tests listed in gac-s10b1a that drive this handler with a `productId` and hand-rolled pools; `node scripts/check-journey-fixture-usage.js` for any `journey.js` test (Category F). ADR-020 (the person's own token) and ADR-025 (tenant scoping at the application layer) govern.
- **Release order.** This story alone makes every checked confirmation for every product with a connected repository depend on a GitHub read and refuse on a malformed file, while changing no verdict until gac-s10c1a ships. That is deliberate: it ships with gac-s10c1a, or gac-s10c1a follows promptly.
- **A future web editor** (gac-s11) must read the raw text so a malformed file cannot block its own repair. Tenant isolation, MC-SEC-01; the token is `req.session.accessToken`.

## Dependencies

- **Upstream:** gac-s10b1a, gac-s10b1b
- **Downstream:** gac-s10c1a, gac-s10b2a, gac-s10b2b, gac-s10c3

## Acceptance Criteria

**AC1:** Given a confirmation of a checked stage, When the handler runs, Then `resolveTenantRules` is called exactly once and `runAndRecord` receives the one `resolvedRules` object as its `rules` argument (asserted with spies).

**AC2:** Given a confirmation of a stage that has no rule checks (for example review) and an unreadable or malformed file, When the handler runs, Then the rules are not read and the stage is not refused.

**AC3:** Given each class (one table row each), When a checked stage is confirmed, Then the response status and error are: malformed 422 `rule-file-malformed`; `repository-not-visible` and `fetch-failed` 502 `rule-file-unreadable`; `timeout` 504 `rule-file-unreadable`; `reader-not-wired`, `product-not-found`, `provider-unsupported` and `lookup-failed` 503 `rule-file-unreadable`; and no row is 403.

**AC4:** Given the same two rows, When the refusal is sent, Then `runAndRecord` is not called and no check results are recorded.

**AC5:** Given the same two rows, When the refusal is sent, Then the event `rule_file_unreadable` or `rule_file_malformed` is logged and the log line contains no token, raw path or file text.

**AC6:** Given either refusal, When the message is read, Then it states that the stage is already recorded as complete and its artefact committed and that this refusal stops the move on to the next stage.

**AC7:** Given either refusal, When the message is read, Then it begins with `Rule file governance/tenant-rules.json` and, for a malformed file, gives the reason from gac-s10a1.

**AC8:** Given each of the nine rows of the recovery table, When that class or the malformed reason occurs, Then the message contains exactly that row's sentence from the table (one table-driven test, one row per class).

**AC9:** Given either refusal, When the message is read, Then it does not contain the word "refresh".

**AC10:** Given a session whose `_stageDone` is already true (the production sequence), When the gate confirm runs with an unreadable file, Then the move on is refused.

**AC11:** Given a board Advance press for a product with a connected repository and a valid file, When the relay runs with no pool argument and `getDbPool()` wired, Then the advance succeeds.

**AC12:** Given a board Advance press in local mode (no pool wired and `DATABASE_URL` unset), When the relay runs, Then the state is `no-repository` and the advance proceeds, with no exception.

**AC13:** Given a board Advance press and each of a malformed file (422), an unreadable repository (502), a timeout (504) and a platform fault (503) (one row each), When the relay runs, Then the response body passed to the board has `reason` equal to the message with its recovery sentence, and the board shows that text, not "Advance failed."

**AC14:** Given `wireTenantRulesReader()` and a local fake GitHub server serving different files for two owner and repository pairs, When two tenants each confirm a stage, Then each gets its own, different effective settings through the real adapter.

**AC15:** Given `server.js` outside test mode, When it starts, Then it calls `wireTenantRulesReader()`.

**AC16:** Given the edits to `journey.js`, `products.js` and `kanban-view.js`, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with `governance/check-list.json` updated.

**AC17:** Given a session whose `_stageDone` is not set, When the gate confirm runs with an unreadable file, Then the move on is refused.

**AC18:** Given a refusal and a browser request (`Accept: text/html`) from the journey form, When the handler answers, Then the response is a titled page with the escaped message and a back link, not raw JSON.

**AC19:** Given a journey at the definition stage whose confirm was refused as unreadable or malformed, When the person posts to `handlePostStories`, Then the same refusal response is returned and the review stage is not started.

**AC20:** Given a journey with no `productId`, When a checked stage is confirmed, Then the state is `no-product`, the stage is not refused, and the platform values apply.

## Out of Scope

- Resolving and caching (gac-s10b1a, gac-s10b1b); recording and the view (gac-s10b2a, gac-s10b2b); applying settings (gac-s10c stories).
- Not covered: stages without rule checks; making a product required for a new journey (the named follow-on story `gac-s10-require-product`, not written).
- Moving the read into `skills.js`; a manual smoke step against real GitHub for the root listing `.../contents/` is in the story's verification script, not an acceptance criterion.

## NFRs

- **Performance:** A cached read adds under 50 milliseconds; an uncached read is bound by the 1500 millisecond deadline.
- **Security:** Refusal logs carry no token, path or file text; tenant isolation proven by the two-tenant wiring test.
- **Accessibility:** The refusal message is plain text read in order.
- **Audit:** Each refusal is logged with its class or reason.

## Complexity Rating

**Rating:** 3
**Reason:** A fail closed refusal in the code path production runs, with a recovery table, a relay path with no pool, and the real adapter wiring proven for two tenants.
**Scope stability:** Unstable

## Review findings answered

Run 1: 1-H2 (unreadable has no outcome): AC3 to AC9. 1-M2 (wiring testable): AC14, AC15 and the ordering constraint.
Run 2 (`review/gac-s10b-review-2.md`): 2-H1 (read sits in a block production skips): the owner decision paragraph, honest message wording, AC6, AC10. 2-M3 (recovery): AC8. 2-M8 (check-list touchpoint): AC15. 2-L5 (reason echoes file text): AC5 and gac-s10a1 AC8.
Run 3 (`review/gac-s10b1-review-3.md`): 3-H1 (board relay has no pool): the relay paragraph and AC11 to AC13. 3-H2 (size): split in three. 3-M2 (product-less journeys, handlePostStories): the accepted gaps paragraph and Out of Scope. 3-M3 (every confirm refused): the stages paragraph and AC2. 3-M5 (refusal names a button that does not exist, recovery wrong per class): AC8, AC9. 3-M6 (compound ACs, resolved object, once per confirmation): AC1 and one outcome per AC. 3-M7 (403 recovery): the `fetch-failed` row. 3-L3 (no smoke step for the real listing): Out of Scope names the verification script step.
Run 4 (`review/gac-s10b1c-review-4.md`): 4-H1 (the relay buries the message and the board shows "Advance failed."): the relay paragraph, `products.js` and `kanban-view.js` named and approved again by the owner, AC13. 4-M1 (raw JSON on the journey form): the HTML page and AC18. 4-M2 (existing tests, test mode): the touchpoints bullet and gac-s10b1a's order rule. 4-M3 (accepted-gap text inaccurate; `handlePostStories` bypass): the gaps paragraph (the "more stories" branches are covered), AC19, AC20. 4-M4 (name what `runAndRecord` receives): `runAndRecord({ ..., rules })` and AC1. 4-L1 (two rows in AC10, two outcomes in AC15): AC10, AC17 and AC15, AC16 split. 4-L2 (statuses): the owner's statuses, AC3. 4-L3 (AC12 fail-open wording): AC12 says local mode. 4-L4 (malformed sentence says confirm again): the table row. 4-L5 (ADR-020, ADR-025): named. This story now has 20 acceptance criteria; if the test plan finds it too large the natural cut is the relay and page (AC11 to AC13, AC18) against the handler (the rest).
Answered rather than fixed: none. The accepted gaps are stated and need the owner to confirm they stay open.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
