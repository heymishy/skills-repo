## Story: Deliver the refusal to the board and the journey page without a database pool, and wire the real reader for two tenants

**Story ID:** gac-s10b1c2
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **see the refusal and its recovery sentence on the board and on the journey page, and have the real reader wired for each organisation's own repository**,
So that **the refusal reaches the person whatever the status and the platform reads each organisation's own file in production**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It carries gac-s10b1c1's refusal to the two places a person sees it, and proves the real adapter reads two tenants' different files.

## Architecture Constraints

- **The relay, the board and the journey form (files approved again by the owner, 2026-12-18).** The board's Advance relay in `src/web-ui/routes/products.js` (about line 3983) maps any status of 500 or above to `{ error: 'advance-failed', detail: <raw body> }`, and the board script in `src/web-ui/views/kanban-view.js` (`_kbAdvanceErrorMessage`, about line 616) shows `body.detail` only for `validation-failed`, otherwise `body.reason`, else "Advance failed." So the relay passes `rule-file-unreadable` and `rule-file-malformed` bodies through with `reason` set to the message whatever the status (the existing `artefact-commit-failed` 502 has the same flaw and is left alone). `kanban-view.js` is not edited: the board already shows `body.reason`, so it is a test target only (the script is run with `vm`), approved but unchanged.
- **No pool on the relay path.** The relay calls `handlePostGateConfirm(req, mockRes)` with no pool (about line 3936). The resolver takes the pool from `getDbPool()` of `export-data-source.js` when its own argument is absent, and with neither (local mode, `DATABASE_URL` unset) the state is `no-repository` (gac-s10b1a). With `DATABASE_URL` set and no pool the state is `lookup-failed`, never a silent default. A journey of another tenant is refused by the relay's own first step (`SELECT tenant_id FROM journeys`, answering `{ error: 'not found' }`) before the handler runs, so `tenant-mismatch` reaches the relay only if the journey store and the database disagree; it is a pass-through guard for inconsistent stores, not a user scenario, and has no row in AC3.
- **The journey page.** The main journey form is a plain HTML form POST (`journey.js` about line 875), so a browser would land on raw JSON. For `Accept: text/html` the handler answers a refusal with a titled page (message escaped, a back link), as the definition-of-ready 422 already does (`_wantsPage`, about line 2813).
- **Wiring (injectable adapter rule, D37, parts 2 and 4).** The named function `wireTenantRulesReader()` in `src/web-ui/modules/tenant-rules-wiring.js` wires `realReadTenantRulesFile` and `realCheckRepositoryReadable` (gac-s10b1a, exported from `tenant-rules-reader.js`) through `setReadTenantRulesFile` and `setCheckRepositoryReadable`; `server.js` calls it under the `NODE_ENV !== 'test'` branch. The behavioural wiring test runs in a child process: `artefact-fetcher.js` reads `GITHUB_API_BASE_URL` when first loaded, so the child sets it before the first require, calls `setFetchRepoPath(realFetchRepoPath)` itself (server.js wires it only outside test mode) then `wireTenantRulesReader()`; the local fake GitHub server serves the exact URLs `.../contents/governance/tenant-rules.json` and `.../contents/`. The `server.js` call is verified by a source scan (the call sits under the non-test branch), because `server.js` cannot be required twice in one process; the behaviour is proven by the child process test.
- **Touchpoints named.** `src/web-ui/routes/products.js` (the relay passes the body through); `src/web-ui/routes/journey.js` (the HTML page); `src/web-ui/modules/tenant-rules-wiring.js` and `src/web-ui/server.js`; `governance/check-list.json` and the tests that run `node scripts/check-gate-list.js` if a cited line of `products.js` or `journey.js` moves. ADR-020 (the person's own token, never a service account) and ADR-025 (tenant scoping at the application layer) govern. Tenant isolation, MC-SEC-01 (everything shown is escaped).

## Dependencies

- **Upstream:** gac-s10b1c1
- **Downstream:** gac-s10b2a, gac-s10b2b, gac-s10c3

## Acceptance Criteria

**AC1:** Given a board Advance press for a product with a connected repository and a valid file, When the relay runs with no pool argument and `getDbPool()` wired, Then the advance succeeds.

**AC2:** Given a board Advance press in local mode (no pool wired and `DATABASE_URL` unset), When the relay runs, Then the state is `no-repository` and the advance proceeds, with no exception.

**AC3:** Given a refusal of each kind (malformed 422, `repository-not-visible` 502, `timeout` 504, `not-a-file` 422, `lookup-failed` 503; one row each), When the relay runs, Then it keeps the refusal's HTTP status and the body passed to the board has `reason` equal to the full refusal message with its recovery sentence.

**AC4:** Given (a guard: it passes today, and a negative control with `reason` absent proves the test can fail) a body with `reason` set to a refusal message, When the board script (`_kbAdvanceErrorMessage`) is run with `vm`, Then it shows that text and not "Advance failed."

**AC5:** Given a refusal and a browser request (`Accept: text/html`) from the journey form, When the handler answers, Then the response is a titled page with the escaped message and a back link, sent with the refusal's status, not raw JSON.

**AC6:** Given `wireTenantRulesReader()` and a local fake GitHub server serving different files for two owner and repository pairs, When two tenants each confirm a stage in the child process, Then each gets its own, different effective settings through the real adapter.

**AC7:** Given `server.js`, When a source scan reads it, Then it calls `wireTenantRulesReader()` under the `NODE_ENV !== 'test'` branch.

**AC8:** Given the unwired `readTenantRulesFile` and `checkRepositoryReadable`, When either is called, Then it throws its stated message.

**AC9:** Given (a guard: it passes before any edit and fails once a cited line moves without the list being updated) the edits to `products.js` and `journey.js`, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with `governance/check-list.json` updated.

## Out of Scope

- The handler, the statuses, the messages and the stories route (gac-s10b1c1); resolving and caching (gac-s10b1a, gac-s10b1b); recording and the view (gac-s10b2a, gac-s10b2b).
- Changing `kanban-view.js`; a manual smoke step against real GitHub for the root listing `.../contents/`, which is in the story's verification script, not an acceptance criterion.

## NFRs

- **Performance:** No addition beyond gac-s10b1c1.
- **Security:** The relay and page escape and never expose a token; the wiring test proves tenant isolation through the real adapter.
- **Accessibility:** The page is a titled page with a back link.
- **Audit:** Not applicable here.

## Complexity Rating

**Rating:** 2
**Reason:** A relay pass-through, a page, and a child process wiring test.
**Scope stability:** Unstable

## Review findings answered

Run 3: 3-H1 (relay has no pool): AC1, AC2. 3-M5 (who tells the person): AC3 to AC5.
Run 4 (`review/gac-s10b1c-review-4.md`): 4-H1 (the relay buries the message, the board shows "Advance failed."): AC3, AC4, the relay paragraph. 4-M1 (raw JSON on the journey form): AC5. 4-L3 (fail-open wording): AC2.
Run 5 (`review/gac-s10b1c-review-5.md`): 5-M3 (`server.js` call cannot be a plain Node test): AC7 is a source scan, AC6 is the child process test. 5-L1 (`kanban-view.js` listed as edited but unchanged): not edited, a test target only, stated. This story is the delivery half of the approved split of gac-s10b1c.
Run 6 (test plan, `test-plans/gac-s10b1c2-test-plan.md`): AC3 keeps the refusal's status and drops the `tenant-mismatch` 404 row (stated in the relay bullet); AC4 and AC9 are labelled guards with a negative control; the real implementation names are pinned; the HTML page is sent with the refusal's status.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
