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
- **Columns.** `gate_check_results` (gac-s4, append-only) gets four nullable columns through `migrateGateCheckResultsSchema` in `src/web-ui/modules/gate-check-results.js`, run after the `CREATE TABLE` (so a fresh database works) with `ADD COLUMN IF NOT EXISTS`: `product_id`, `rule_file_hash`, `rule_file_state` (`file`, `no-file`, `no-repository`, `no-product` or `not-read-test-mode`) and `applied_settings` (JSON text with exactly these keys: `{ settings, rejections, notRecognised, schemaVersion, noticeKinds, appliedToVerdict }`; `noticeKinds` holds the notice kinds only, including `floors-unreadable` and `modes-unreadable`, never notice text; `appliedToVerdict` is read from `resolvedRules` after the validator call, not before). `product_id` lives only in its column. **The product id route (review 6-H1).** `resolvedRules` carries no product id, so `runAndRecord` takes a new argument `productId` (the journey's `productId`, or null), passed by the gate confirm in `src/web-ui/routes/journey.js`; `buildRows` writes it to `product_id` and it is never read from `resolvedRules`. `journey.js` is therefore a touchpoint, and the `governance/check-list.json` entries citing `journey.js` lines are re-checked. `none` is recorded only for a confirmed absence (`no-file`, `no-repository`, `no-product`) and for `not-read-test-mode`.
- **Index.** The migration also creates an index on `(tenant_id, product_id, recorded_at)`; the only existing index is `gate_check_results_tenant_feature` on `(tenant_id, feature_slug, recorded_at)`.
- **Store method.** `latestRuleFileHash(tenantId, productId)` returns `{ hash, recordedAt }` for the product's most recent row (`recorded_at` is the table's time column), scoped to the tenant, or nothing when the product has no row.
- **Refused is not "Not recorded".** When gac-s10b1c1 refuses (unreadable or malformed) nothing is recorded, because the refusal comes before `runAndRecord`. The existing gac-s4 "Not recorded" notice (`Not recorded: the results of the rule checks for this stage could not be saved.`) means the read was fine and saving failed. The refusal message contains `this refusal stops the move on to the next stage`; the Not recorded notice never does.
- `appliedToVerdict` as built (gac-s10c1a, `settingsForGate` in `gate-check-results.js`): it is set `true` on `resolvedRules` when the settings are handed to a validator, which happens only for the gates behind the `definition` and `definition-of-ready` stages (the code lists `definition-complete`, `definition-of-ready` and `dor-signed-off`, but only those two stages reach `runAndRecord`); for discovery, benefit-metric and test-plan rows it stays `false` even though gac-s10c2 applies the organisation's stage mode there (the `mode` column records the mode applied). This story records whatever the object holds after the validator call, so a row never claims settings were applied that the validators did not use. `not-read-test-mode` is reachable only with the fake database wired in test mode (`runAndRecord` otherwise returns `ran: false` in test mode with no store).
- **Fake database and proof (review 6-M3).** The fake database treats `ALTER TABLE` and `CREATE INDEX` as no-ops, so AC1 to AC3 are asserted on the SQL text sent through a recording pool double (the statements and their order), and the real PostgreSQL behaviour is covered by the real-database check named in the test plan, or stated there as a gap. AC2 is asserted on the fake database: its insert branch reads fifteen parameters per row and its select statement prefix lists fifteen columns (both edited here), and a row stored without the four new values is returned with `product_id`, `rule_file_hash`, `rule_file_state` and `applied_settings` equal to `null`; on a real PostgreSQL run only if the DoR names one, otherwise it is a stated gap.
- **Store method detail (reviews 6-M4, 7-M2).** `gate-check-results.js` exports `latestRuleFileHash(tenantId, productId)`, which throws the unwired error when the wired store has no `latestRuleFileHash` method (an older double), and otherwise returns the store's answer `{ hash, recordedAt }` (`recordedAt` an ISO 8601 string; the store method converts the driver's date value, so the exported function returns it unchanged) or `null` when the product has no row for that tenant. The default `_store` gains `latestRuleFileHash: _unwired`; `pgStore` gains the method, which sends `SELECT rule_file_hash, recorded_at FROM gate_check_results WHERE tenant_id = $1 AND product_id = $2 ORDER BY recorded_at DESC LIMIT 1`, and the fake database gets a branch for the upper case prefix of that statement. The index is `gate_check_results_tenant_product`; `product_id` is text.
- **Touchpoints.** `src/web-ui/routes/journey.js` (passes `productId`), the fake database's insert branch and select prefix (fifteen columns), `COLUMNS`, `buildRows`, `pgStore.insert` and `select` and `runAndRecord` in `gate-check-results.js`; `src/web-ui/adapters/fake-test-db.js` must understand the four columns, the index statement and the new store query; `governance/check-list.json` and the tests that run `node scripts/check-gate-list.js` if a cited line moves.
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

**AC6:** Given `runAndRecord` is called for a journey with product id P, When rows are saved, Then `product_id` is P on every row.

**AC6b:** Given a journey with no product, When rows are saved, Then `product_id` is null and `rule_file_state` is `no-product`.

**AC7:** Given a file with a rejected setting and an unknown key, When rows are saved, Then `applied_settings` holds the settings, the rejection (the interpreter's own fields `setting`, `given`, `floor` and `reason`), the not recognised key and the schema version.

**AC8:** Given the loader returned a `floors-unreadable` notice, When rows are saved, Then `applied_settings` records that notice kind.

**AC9:** Given a `definition` stage with a raised minimum, When rows are saved, Then `applied_settings` holds `appliedToVerdict: true`.

**AC9b:** Given a `discovery` stage with an organisation mode stricter than the platform's, When rows are saved, Then `applied_settings` holds `appliedToVerdict: false` and the row's `mode` is the effective mode.

**AC10:** Given a stage refused as unreadable and, in a second row, as malformed, When the refusal happens, Then no row is saved.

**AC11:** Given a valid read and a save that fails, When the person is told, Then the page contains `Not recorded` and does not contain `this refusal stops the move on to the next stage`.

**AC12:** Given `NODE_ENV=test`, the fake database wired and no reader, When rows are saved, Then `rule_file_state` is `not-read-test-mode` and `rule_file_hash` is `none`.

**AC13:** Given rows for two products and two tenants, When the exported `latestRuleFileHash(tenantId, productId)` is called, Then it returns `{ hash, recordedAt }` of the most recent row for that tenant's product only, and nothing for a product with no rows.

**AC14:** Given the edits to `gate-check-results.js` and `journey.js`, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with `governance/check-list.json` updated.

**AC15:** Given a file with 30 unknown keys of 200 characters each and a 500 character note, When rows are saved, Then `applied_settings` holds at most 20 `notRecognised` entries of at most 100 code points each and does not contain the note.

## Out of Scope

- Reading, caching and refusing (gac-s10b1a to gac-s10b1c2); the view and its notices (gac-s10b2b, gac-s10c4a); using settings in verdicts (gac-s10c1a).

## NFRs

- **Performance:** Saving adds four small columns; the hash lookup uses the new index.
- **Security:** Tenant-scoped queries; the file text is not stored, only the hash and the settings read; each `notRecognised` entry is cut to 100 code points and at most 20 are stored, and the note is never stored.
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
Run 6 (`review/gac-s10b2a-review-6.md`): 6-H1 (product id route): the product id paragraph, `journey.js` touchpoint, AC6 and AC6b. 6-H2 (`appliedToVerdict` as built): the bullet and AC9, AC9b. 6-M1 (keys), 6-M3 (fake database), 6-M4 (store detail), 6-L1 (AC6 split): the bullets and ACs. 6-M2 (cap on `notRecognised`, as already recorded in decisions.md): the Security NFR. 6-M6 (AC14 names the wrong file): AC14 now names `journey.js`. 6-M5 (calling without `rules`): for the owner, see the group 2 confirmations file.
Run 7 (`review/gac-s10b2a-review-7.md`): 7-M1 (AC2 proof on the fake database) and 7-M2 (exported function, SQL named): the two bullets and AC13. 7-L1, 7-L4: wording. 7-L2, 7-L3, 7-L5: noted for the test plan.
Answered rather than fixed: 6-M5.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
