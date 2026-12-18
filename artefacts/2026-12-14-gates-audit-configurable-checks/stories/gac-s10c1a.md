## Story: Apply an organisation's raised thresholds to the definition checks on the web

**Story ID:** gac-s10c1a
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **see my organisation's raised acceptance criteria and Given/When/Then minimums change the verdict of the definition and definition-of-ready checks on the web**,
So that **our thresholds are real on the web, in the record and in the refusal alike**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It is the first point where an organisation's file changes a verdict, at the two web call sites, using the settings the handler resolved once.

## Architecture Constraints

- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`): thresholds come only from `interpretTenantRules` (gac-s10a1) through the `resolvedRules` object of gac-s10b1a. Settings travel in the fifth parameter of `validate` (gac-s10a2), never in `context`.
- **Two web call sites, both judging the file on the product repository's default branch read through gac-s10b1.** Site 1: `runAndRecord` in `src/web-ui/modules/gate-check-results.js` (called from `src/web-ui/routes/journey.js` at about line 2788), the recorded checks. Site 2: the definition-of-ready refusal call in `journey.js` (about line 2807), a second, separate `validate()` call that decides whether definition of ready is refused. The handler passes the one `resolvedRules.settings` object to both (gac-s10b1c resolves once), sets `resolvedRules.appliedToVerdict = true` when it does, and the recorded `applied_settings` (gac-s10b2a) then says `true`. The command line and CI are gac-s10c1b and gac-s10c3.
- **Which gates.** The web passes `settings` for the `definition` stage (gate `definition-complete`) and the `definition-of-ready` stage (gate name `definition-of-ready`, alias `dor-signed-off`). Other stages ignore it.
- **A raised value changes the decision, not only the record**: the recorded result at site 1 and the HTTP 422 refusal at site 2 both change.
- **Fixtures.** The organisation file is `tests/fixtures/gac-s10c-tenant-rules-raised.json` (`schemaVersion` 1, `acceptanceCriteriaMinimum` 4 and `givenWhenThenMinimum` 4 together, because a Given/When/Then minimum above the criteria minimum is rejected by gac-s10a1). Story shapes: story A (3 acceptance criteria, all 3 in Given/When/Then form) fails the criteria count at both thresholds; story B (4 acceptance criteria of which 3 are in Given/When/Then form) passes at the platform values and fails only the Given/When/Then check. Check H2 returns at its first failure, so each message needs its own shape. Fixtures live under `tests/fixtures/`.
- **The consolidated definition artefact.** On the web the definition stage saves one consolidated file, `artefacts/<slug>/definition.md` (`computeArtefactSavePath` in `skills.js`); only test-plan and definition-of-ready are story-scoped. `checkDefinitionComplete` counts every `**ACn:**` marker in the file it is given. A raised criteria minimum at the definition stage on the web is therefore judged against the total across all stories in that file, so it rarely fails for a multi-story feature; the per-story minimum bites at definition of ready (check H2 reads one story). Stated, not changed.
- **Failure text.** When a check fails because a raised value applies, the web failure notice adds the exact sentence `Set by your organisation's rule file; the platform minimum is 3.`
- **Web test setup.** In `NODE_ENV=test` `runAndRecord` returns `{ ran: false }` unless the fake database is wired, so the web tests wire the store through `fake-test-db.js` (the recording columns of gac-s10b2a are not needed here).
- **Touchpoints.** `journey.js`, `gate-check-results.js`; `governance/check-list.json` (14 entries citing `journey.js`, and the notes at about line 176 that describe web enforcement as warn only and without organisation values) and the tests that run `node scripts/check-gate-list.js`; `node scripts/check-journey-fixture-usage.js` for any `journey.js` test (Category F).
- Product constraints 2 and 5; MC-SEC-01 for any file-derived text in messages.

## Dependencies

- **Upstream:** gac-s10a2, gac-s10b1c
- **Downstream:** gac-s10c1b (cross-surface equality), gac-s10c2, gac-s10c4a, gac-s11, gac-s13

## Acceptance Criteria

**AC1:** Given `tests/fixtures/gac-s10c-tenant-rules-raised.json` (`schemaVersion` 1, `acceptanceCriteriaMinimum` 4 and `givenWhenThenMinimum` 4 together, because a Given/When/Then minimum above the criteria minimum is rejected by gac-s10a1) and story A (3 acceptance criteria, all 3 in Given/When/Then form), When it is confirmed at the definition stage on the web (site 1), Then the recorded check for the acceptance criteria count has result `fail` and detail `DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3`.

**AC2:** Given the same file and story A (3 acceptance criteria, all 3 in Given/When/Then form), When definition of ready is confirmed on the web (site 1), Then the recorded check H2 has result `fail` and detail `H2 FAIL: minimum 4 ACs required, found 3`.

**AC3:** Given the same file and story B (4 acceptance criteria of which 3 are in Given/When/Then form), When definition of ready is confirmed on the web (site 1), Then the recorded check H2 has result `fail` and detail `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`.

**AC4:** Given the same file and story B, When definition of ready is confirmed on the web (site 2), Then the response is HTTP 422 and the move on is refused.

**AC5:** Given one confirmation, When sites 1 and 2 run, Then both receive the same `resolvedRules.settings` object (asserted with a spy).

**AC6:** Given a consolidated `definition.md` holding two stories of three criteria each and the raised file, When it is confirmed at the definition stage, Then it passes, because the total (6) meets the minimum 4.

**AC7:** Given a consolidated `definition.md` holding one story of three criteria and the raised file, When it is confirmed, Then it fails naming 4.

**AC8:** Given a failure caused by a raised value, When the web failure notice is shown, Then it contains `Set by your organisation's rule file; the platform minimum is 3.`

**AC9:** Given the settings were passed to the validators, When the handler hands on `resolvedRules`, Then `appliedToVerdict` is `true`, and the rows saved with gac-s10b2a carry `appliedToVerdict: true`.

**AC10:** Given no organisation file anywhere, When the frozen fixture `tests/fixtures/gac-s10a-old-verdicts.json` is replayed through sites 1 and 2, Then every verdict equals the fixture.

**AC11:** Given the edits to `journey.js` and `gate-check-results.js`, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with `governance/check-list.json` quotes, line numbers and web notes updated.

## Out of Scope

- The command line (gac-s10c1b), modes (gac-s10c2), CI (gac-s10c3), the view (gac-s10c4a, gac-s10c4b).
- Reading, caching and refusing (gac-s10b1a to gac-s10b1c); recording columns (gac-s10b2a).
- Protecting the rule file against edits (a code owners rule); a repository setting for the organisation.

## NFRs

- **Performance:** The settings are resolved once per confirmation and add under 100 milliseconds when cached.
- **Security:** File-derived text in messages is escaped.
- **Accessibility:** Not applicable beyond the existing failure notice (`role="alert"`).
- **Audit:** The settings applied are the ones recorded with the results.

## Complexity Rating

**Rating:** 3
**Reason:** It changes verdicts at two call sites on the web with fixtures whose shapes must be exactly right, and the record and the refusal must agree.
**Scope stability:** Unstable

## Review findings answered

Run 1 (`review/gac-s10c-review-1.md`): 1-H1 (call sites, blocking versus record): the two sites and AC1 to AC5. 1-M3 (same reason): gac-s10c1b AC13. 1-L1 (message text): AC1 to AC3. 1-L6 (fixture): AC10.
Run 2 (`review/gac-s10c-review-2.md`): 2-M2 (check-list touchpoint): AC11. 2-M9 (consolidated definition artefact): AC6, AC7. 2-M10 (size): the split. 2-L2 (fixture reuse): AC10.
Run 3 (`review/gac-s10c1-review-3.md`): 3-H1 (impossible Given/When/Then-only scenario): the fixtures paragraph and AC1 to AC4, with both minimums raised together and story shapes that can exist. 3-M1 (size): split into c1a and c1b. 3-M2 (resolved object unnamed): the named object and AC5. 3-M3 (gate name drift): the gates paragraph (both names). 3-M4 (store in test mode): the test setup paragraph. 3-M5 (nothing outside the web enforces `definition-complete`): stated and carried to decisions.md as a recorded risk; see gac-s10c1b. 3-L2 (only AC9 needed b2): no dependency on b2a, `appliedToVerdict` lives on `resolvedRules`. 3-L4 (exact failure string): AC8.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
