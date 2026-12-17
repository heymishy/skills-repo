## Story: Read an organisation's rule file through the product repository connection and record which rules were applied

**Story ID:** gac-s10b
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **keep my organisation's rule file in my own repository and have the platform read it from there**,
So that **our rules are ours, and every recorded check result shows which version of them was in force**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It brings the organisation's file into the platform without a second connection, and ties each recorded result to the exact file and settings applied.

## Architecture Constraints

- ADR-013 (architecture decision record 13): the text is interpreted only by the shared function from gac-s10a; this story fetches, caches and records.
- ADR-012: vendor-specific access (GitHub) sits behind an adapter. This story reuses the existing product repository connection: the product's `repo_provider`, `repo_owner` and `repo_name` columns (`src/web-ui/modules/product-repo.js`) and the repository path adapter `fetchRepoPath` in `src/web-ui/adapters/artefact-fetcher.js`. It builds no second connection. If the connection cannot read `governance/tenant-rules.json` from the default branch, this story stops and raises it for a decision.
- Injectable adapter rule (CLAUDE.md D37), four mandatory parts: (1) the new rule file reader is an injectable adapter whose unwired default throws `Adapter not wired: readTenantRulesFile. Call setReadTenantRulesFile() with a real implementation before use.`; (2) an explicit acceptance criterion (AC8) requires the real implementation to be wired in `server.js` and verified; (3) the implementation plan names the wiring as its own task, separate from the reader and cache task; (4) the wiring test asserts behaviour: two organisations each read their own, different file and get different effective settings, not merely that a function reference was assigned.
- Mock shape check: the existing `fetchRepoPath` returns the decoded file text as a string, a directory entry array for a folder, throws `ArtefactNotFoundError` on 404 and `ArtefactFetchError` on other failures. Test mocks must return exactly those shapes, and the test plan must read the real wiring in `server.js` before writing them.
- The results table `gate_check_results` (created in gac-s4, append-only) is extended by an idempotent migration run at server start, in a module under `src/web-ui/modules/` called from `server.js`: new nullable columns `rule_file_hash` (SHA-256, or "none") and `applied_settings` (the effective settings as JSON text). Existing rows are untouched and nothing is ever updated or deleted (product constraint 5, files versioned and hashed, results append-only).
- Tenant isolation (product constraint 4): the file is looked up only through the signed-in person's own organisation's product; the cache key includes the tenant, owner, repository and path. One organisation's file is never read for, or shown to, another.
- Path and input validation: the path is a fixed constant, never built from request data; owner and repository come from the stored product row and are checked against the provider's name pattern before use; the text is limited to 10 KB before parsing; anything shown on a screen is escaped (MC-SEC-01, the mandatory security constraint on unsanitised text).
- Product constraint 2 (floors cannot be weakened) holds because the text is only ever interpreted by the gac-s10a function.
- The access token is the signed-in person's `req.session.accessToken` (never `req.session.token`).

## Dependencies

- **Upstream:** gac-s10a
- **Downstream:** gac-s10c, gac-s19

## Acceptance Criteria

**AC1:** Given a product with a connected repository that holds `governance/tenant-rules.json`, When the gates view is opened, Then the file is read through the existing connection and the shared function from gac-s10a returns its effective settings.

**AC2:** Given a file was read less than 5 minutes ago, When the view is opened again, Then the repository is not asked again; and When the person presses the refresh button, Then it is read again at once.

**AC3:** Given a product with no connected repository, When the view is opened, Then the platform defaults apply and the view says so with a link to the existing product repository connection page.

**AC4:** Given the repository has no `governance/tenant-rules.json`, When the view is opened, Then the platform defaults apply and the view says no rule file was found.

**AC5:** Given a malformed or over-size file, When the view is opened, Then the platform defaults apply and the view says the file could not be read and why, using the reason from gac-s10a.

**AC6:** Given two organisations whose repositories hold different rule files, When each opens the view, Then each sees only its own settings, and neither the cache nor any notice contains the other's content.

**AC7:** Given a stage is confirmed in the web interface, When its check results are saved, Then each row carries the SHA-256 hash of the file in force (or "none") and the settings that were applied, existing rows are unchanged, and the migration can be run twice without error.

**AC8:** Given the web server starts in production mode, When two different organisations each trigger a read, Then each reads its own file through the real adapter wired in `server.js` and gets its own, different effective settings; an unwired reader throws instead of returning defaults.

## Out of Scope

- Applying the settings to a verdict or a mode, and the side by side display (gac-s10c).
- Showing the file's own text in the view (gac-s19).
- Editing the file from the web interface (gac-s11, gac-s12).
- Reading an organisation-wide default file.
- A second repository connection: if the existing one cannot read the file, the story stops.

## NFRs

- **Performance:** A cached read adds under 50 milliseconds; an uncached read has a 10 second timeout and then shows the "could not be read" notice with the platform defaults.
- **Security:** Tenant isolation tested; text escaped; no token or raw path written to logs.
- **Accessibility:** Notices are readable by a screen reader and do not rely on colour alone.
- **Audit:** Each result is stored with the hash of the file in force.

## Complexity Rating

**Rating:** 3
**Reason:** A new injectable adapter, a cache, a migration of an append-only table, and a tenant isolation test that must prove behaviour, all on a path that runs at every stage confirmation.
**Scope stability:** Unstable (it depends on the existing connection being able to read the file)

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
