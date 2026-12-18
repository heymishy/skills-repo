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
- **Which stages.** The handler resolves the rules once per confirmation, with `resolveTenantRules` (gac-s10b1a, through the cache of gac-s10b1b), and passes the one `resolvedRules` object on. The read and the refusal apply only to the five stages that have rule checks (`STAGE_GATES` in `gate-check-results.js`: discovery, benefit-metric, definition, test-plan, definition-of-ready). Other stages (review, estimate, trace and the rest) never read the file and are never refused because of it.
- **Accepted gaps (decisions.md).** A journey with no `productId` is state `no-repository` and is judged by the platform values: `handlePostJourney` (`journey.js` about line 516) never sets `productId`, so an organisation member who starts work outside a product avoids the organisation's file. `handlePostStories` (about line 3402) and the "more stories" branches start the next stage without passing gate confirm. Both are accepted for now and listed in Out of Scope; closing them is a decision for the owner.
- **The refusal.** For `unreadable` the handler answers HTTP 502 `{ error: 'rule-file-unreadable', message, detail: <class> }`; for `malformed` HTTP 502 `{ error: 'rule-file-malformed', message, detail: <reason> }`. Both come before `runAndRecord`, so no check results are recorded; the event `rule_file_unreadable` or `rule_file_malformed` is logged without the token, a raw path or file text.
- **The message.** For `unreadable` it reads `Rule file governance/tenant-rules.json: <class sentence> The stage is already recorded as complete and its artefact committed; this refusal stops the move on to the next stage.` For `malformed` it reads `Rule file governance/tenant-rules.json is malformed: <reason>. <malformed sentence> The stage is already recorded as complete and its artefact committed; this refusal stops the move on to the next stage.` The class and malformed sentences, each carrying its own recovery, are: `repository-not-visible`: "Your sign-in cannot see this repository, or it is empty. Ask a repository owner to give you access, then confirm again."; `fetch-failed`: "GitHub refused or failed the request (for example an expired sign-in, a rate limit, or an organisation approval or single sign-on restriction that answers 403). Sign in again, or ask an organisation owner to approve the application, then confirm again."; `timeout`: "GitHub did not answer in time. Confirm again in a minute."; `not-a-file`: "governance/tenant-rules.json is a folder, a link or a submodule. Replace it with a plain file."; `reader-not-wired`: "The platform could not read rule files (a configuration fault). Tell your platform team."; `product-not-found`: "This journey's product could not be found for your organisation. Tell your platform team."; `provider-unsupported`: "This product's repository is not on GitHub, and rule files can only be read from GitHub. Tell your platform team."; `malformed`: "Fix the file at governance/tenant-rules.json and commit it; it is read again automatically within 5 minutes (another server can take that long too).". The message does not mention a refresh button (gac-s10b2b draws it and appends the refresh link).
- **Board relay.** The board's Advance relay (`src/web-ui/routes/products.js`, about line 3936) calls `handlePostGateConfirm(req, mockRes)` with no pool. The handler takes the pool from `getDbPool()` of `export-data-source.js` when its own argument is absent (gac-s10b1a), so `products.js` needs no change; it is named as a touchpoint for its tests. The relay shows a refusal as it shows other refusals.
- **Wiring (injectable adapter rule, D37, parts 2 and 4).** The named function `wireTenantRulesReader()` in `src/web-ui/modules/tenant-rules-wiring.js` wires the real reader; `server.js` calls it when `NODE_ENV !== 'test'`. The behavioural wiring test: `artefact-fetcher.js` reads `GITHUB_API_BASE_URL` when first loaded, so the test sets it before the first require (a child process or fresh module registry), calls `setFetchRepoPath(realFetchRepoPath)` itself (server.js wires it only outside test mode) then `wireTenantRulesReader()`; the local fake GitHub server serves the exact URLs `.../contents/governance/tenant-rules.json` and `.../contents/`.
- **Touchpoints named.** `src/web-ui/routes/journey.js`; `src/web-ui/server.js`; `governance/check-list.json`, which cites `journey.js` in 14 entries (including line 2807) and fails `src/enforcement/check-list.js` when a cited line moves or stops quoting the text, so quotes, line numbers and the web notes (about line 176 and siblings) are updated; the tests that run `node scripts/check-gate-list.js` (`tests/check-gac-s4-web-check-results.js` about line 935 and `tests/check-gac-s1-check-list.js`); `node scripts/check-journey-fixture-usage.js` for any `journey.js` test (Category F).
- **Release order.** This story alone makes every checked confirmation for every product with a connected repository depend on a GitHub read and refuse on a malformed file, while changing no verdict until gac-s10c1a ships. That is deliberate: it ships with gac-s10c1a, or gac-s10c1a follows promptly.
- **A future web editor** (gac-s11) must read the raw text so a malformed file cannot block its own repair. Tenant isolation, MC-SEC-01; the token is `req.session.accessToken`.

## Dependencies

- **Upstream:** gac-s10b1a, gac-s10b1b
- **Downstream:** gac-s10c1a, gac-s10b2a, gac-s10b2b, gac-s10c3

## Acceptance Criteria

**AC1:** Given a confirmation of a checked stage, When the handler runs, Then `resolveTenantRules` is called exactly once and the same `resolvedRules` object is handed on (asserted with a spy).

**AC2:** Given a confirmation of a stage that has no rule checks (for example review) and an unreadable or malformed file, When the handler runs, Then the rules are not read and the stage is not refused.

**AC3:** Given an `unreadable` and a `malformed` result (one row each), When a checked stage is confirmed, Then the response is HTTP 502 with error `rule-file-unreadable` and `rule-file-malformed` respectively.

**AC4:** Given the same two rows, When the refusal is sent, Then `runAndRecord` is not called and no check results are recorded.

**AC5:** Given the same two rows, When the refusal is sent, Then the event `rule_file_unreadable` or `rule_file_malformed` is logged and the log line contains no token, raw path or file text.

**AC6:** Given either refusal, When the message is read, Then it states that the stage is already recorded as complete and its artefact committed and that this refusal stops the move on to the next stage.

**AC7:** Given either refusal, When the message is read, Then it begins with `Rule file governance/tenant-rules.json` and, for a malformed file, gives the reason from gac-s10a1.

**AC8:** Given each of the eight rows of the recovery table, When that class or the malformed reason occurs, Then the message contains exactly that row's sentence from the table (one table-driven test, one row per class).

**AC9:** Given either refusal, When the message is read, Then it does not contain the word "refresh".

**AC10:** Given a session whose `_stageDone` is already true (the production sequence) and, in a second row, one whose `_stageDone` is not set, When the gate confirm runs with an unreadable file, Then the move on is refused in both.

**AC11:** Given a board Advance press for a product with a connected repository and a valid file, When the relay runs with no pool argument and `getDbPool()` wired, Then the advance succeeds.

**AC12:** Given a board Advance press when no pool is available at all (local mode), When the relay runs, Then the state is `no-repository` and the advance proceeds, with no exception.

**AC13:** Given a board Advance press and an unreadable file, When the relay runs, Then the board shows the refusal message.

**AC14:** Given `wireTenantRulesReader()` and a local fake GitHub server serving different files for two owner and repository pairs, When two tenants each confirm a stage, Then each gets its own, different effective settings through the real adapter.

**AC15:** Given `server.js` outside test mode, When it starts, Then it calls `wireTenantRulesReader()`; and Given the edits to `journey.js`, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with `governance/check-list.json` updated.

## Out of Scope

- Resolving and caching (gac-s10b1a, gac-s10b1b); recording and the view (gac-s10b2a, gac-s10b2b); applying settings (gac-s10c stories).
- Routes not covered, accepted for now: a journey started outside a product (`handlePostJourney`), `handlePostStories` and the "more stories" branches, and stages without rule checks.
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
Answered rather than fixed: none. The accepted gaps are stated and need the owner to confirm they stay open.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
