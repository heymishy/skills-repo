## Story: Record which rule file was in force with each check result

**Story ID:** gac-s10b2a
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **find on every recorded check result the hash of the rule file that was in force, the state of the read and the settings read**,
So that **an outage, a missing file and a file in force are never confused in the audit trail**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It ties each recorded result to the exact file hash, the read state and the settings, and `none` never stands for an outage.

## Architecture Constraints

- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`): this story records what gac-s10b1a resolved; it interprets nothing. The `resolvedRules` object (fields named in gac-s10b1a) reaches `runAndRecord` as `args.rules`.
- **Columns.** `gate_check_results` (gac-s4, append-only) gets four nullable columns through `migrateGateCheckResultsSchema` in `src/web-ui/modules/gate-check-results.js`, run after the `CREATE TABLE` (so a fresh database works) with `ADD COLUMN IF NOT EXISTS`: `product_id`, `rule_file_hash`, `rule_file_state` (`file`, `no-file`, `no-repository`, `no-product` or `not-read-test-mode`) and `applied_settings` (JSON text: the settings, the rejections, the not recognised list, the schema version, the notice kinds including `floors-unreadable` and `modes-unreadable`, and `appliedToVerdict` copied from `resolvedRules`). `product_id` lives only in its column. `none` is recorded only for a confirmed absence (`no-file`, `no-repository`, `no-product`) and for `not-read-test-mode`.
- **Index.** The migration also creates an index on `(tenant_id, product_id, recorded_at)`; the only existing index is `gate_check_results_tenant_feature` on `(tenant_id, feature_slug, recorded_at)`.
- **Store method.** `latestRuleFileHash(tenantId, productId)` returns `{ hash, recordedAt }` for the product's most recent row (`recorded_at` is the table's time column), scoped to the tenant, or nothing when the product has no row.
- **Refused is not "Not recorded".** When gac-s10b1c1 refuses (unreadable or malformed) nothing is recorded, because the refusal comes before `runAndRecord`. The existing gac-s4 "Not recorded" notice (`Not recorded: the results of the rule checks for this stage could not be saved.`) means the read was fine and saving failed. The refusal message contains `this refusal stops the move on to the next stage`; the Not recorded notice never does.
- `appliedToVerdict` is `false` until gac-s10c1a uses the settings in the validators and sets it `true` on `resolvedRules`; this story records whatever the object holds, so a row never claims settings were applied that the validators did not use. `not-read-test-mode` is reachable only with the fake database wired in test mode (`runAndRecord` otherwise returns `ran: false` in test mode with no store).
- **Touchpoints.** `COLUMNS`, `buildRows`, `pgStore.insert` and `select` and `runAndRecord` in `gate-check-results.js`; `src/web-ui/adapters/fake-test-db.js` must understand the four columns, the index statement and the new store query; `governance/check-list.json` and the tests that run `node scripts/check-gate-list.js` if a cited line moves.
- Product constraint 5 (files versioned and hashed; results append-only: nothing is updated or deleted).

## Dependencies

- **Upstream:** gac-s10b1c1 and gac-s10b1c2 (and so gac-s10b1a, gac-s10b1b); gac-s4 (done)
- **Downstream:** gac-s10b2b, gac-s10c4a

## Acceptance Criteria

**AC1:** Given the migration function, When it runs twice on an existing database and once on a fresh database, Then there is no error, the table is created before the columns are added, and each of the four columns exists once.

**AC2:** Given rows written before the migration, When the migration has run, Then the rows are unchanged and hold null in the four columns.

**AC3:** Given the migration, When it runs, Then the index on `(tenant_id, product_id, recorded_at)` exists once.

**AC4:** Given a stage confirmed for a product with a readable valid file, When its rows are saved, Then each row carries `rule_file_state` `file` and `rule_file_hash` equal to the gac-s10a1 hash of the file.

**AC5:** Given states `no-file`, `no-repository` and `no-product` (one row each), When rows are saved, Then `rule_file_state` is that state and `rule_file_hash` is `none`.

**AC6:** Given a journey with a product, When rows are saved, Then `product_id` is the product's id; and for a journey with no product it is null and `rule_file_state` is `no-product`.

**AC7:** Given a file with a rejected setting and an unknown key, When rows are saved, Then `applied_settings` holds the settings, the rejection (setting, value given, floor), the not recognised key and the schema version.

**AC8:** Given the loader returned a `floors-unreadable` notice, When rows are saved, Then `applied_settings` records that notice kind.

**AC9:** Given a `resolvedRules` with `appliedToVerdict` false, When rows are saved, Then `applied_settings` holds `appliedToVerdict: false` (replaced by gac-s10c1a, which makes it true).

**AC10:** Given a stage refused as unreadable and, in a second row, as malformed, When the refusal happens, Then no row is saved.

**AC11:** Given a valid read and a save that fails, When the person is told, Then the page contains `Not recorded` and does not contain `this refusal stops the move on to the next stage`.

**AC12:** Given `NODE_ENV=test`, the fake database wired and no reader, When rows are saved, Then `rule_file_state` is `not-read-test-mode` and `rule_file_hash` is `none`.

**AC13:** Given rows for two products and two tenants, When `latestRuleFileHash(tenantId, productId)` is called, Then it returns `{ hash, recordedAt }` of the most recent row for that tenant's product only, and nothing for a product with no rows.

**AC14:** Given the edits to `gate-check-results.js`, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with `governance/check-list.json` updated.

## Out of Scope

- Reading, caching and refusing (gac-s10b1a to gac-s10b1c2); the view and its notices (gac-s10b2b, gac-s10c4a); using settings in verdicts (gac-s10c1a).

## NFRs

- **Performance:** Saving adds four small columns; the hash lookup uses the new index.
- **Security:** Tenant-scoped queries; no file text stored, only the hash and settings.
- **Accessibility:** Not applicable: no screen.
- **Audit:** Each result is stored with the hash, the state, the product and the settings read.

## Complexity Rating

**Rating:** 2
**Reason:** A migration of an append-only table, a store method and recording, all on understood ground.
**Scope stability:** Stable

## Review findings answered

Run 1: 1-H2 (recorded status for unreadable): AC4 to AC6, AC10. 1-M4 (audit window and mapping): AC7 to AC9. 1-M5 (migration touchpoints, old rows): AC1, AC2, AC14.
Run 2: 2-M8 (check-list touchpoint): AC14. 2-L4 (test-mode state): AC12. gac-s10a 2-L5 (floors and modes notices recorded): AC8. gac-s10c 2-M3 (no product column or query for the hash): AC6, AC13.
Run 3 (`review/gac-s10b2-review-3.md`): 3-M2 (name the object, `recorded_at`): the object reference and AC13. 3-M3 (exact strings for the negative check): AC11. 3-L1 (index): AC3. 3-L3 (`product_id` duplicated): one source. 3-L4 (AC9 stale after c1a): AC9 says it is replaced. 3-M5 (size): split from the view stories. 3-M1 and 3-M4 (notice table, live read cost): gac-s10b2b.
Run 4 (decisions.md, 2026-12-18): the new `no-product` state is recorded (AC5, AC6).
Run 5 (names): the refusal that records nothing is gac-s10b1c1's; upstream is gac-s10b1c1 and gac-s10b1c2.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
