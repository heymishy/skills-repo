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
- **Two web call sites, both judging the file on the product repository's default branch read through gac-s10b1.** Site 1: `runAndRecord({ ..., rules })` in `src/web-ui/modules/gate-check-results.js` (called from `src/web-ui/routes/journey.js` at about line 2788), the recorded checks. Site 2: the definition-of-ready refusal call in `journey.js` (about line 2807), a second, separate `validate()` call that decides whether definition of ready is refused. `rules` is the `resolvedRules` object defined and handed on by gac-s10b1c1; both sites call `validate(path, gate, repoRoot, undefined, rules.settings)` (today site 1 calls `args.validate(absPath, gate, repoRoot)` and site 2 `_validate(absPath, 'definition-of-ready', repoRoot)`). When they do, `rules.appliedToVerdict` is set `true`, defined as "the settings were handed to a validator" (it does not depend on the check passing). For definition of ready the same confirmation also runs site 2 and answers 422, so site 1's effect is visible only in the saved rows and the captured validator result, not in the response. The command line and CI are gac-s10c1b and gac-s10c3.
- **Which gates.** The web passes `settings` for the `definition` stage (gate `definition-complete`) and the `definition-of-ready` stage (gate name `definition-of-ready`, alias `dor-signed-off`). Other stages ignore it.
- **A raised value changes the decision, not only the record**: the recorded result at site 1 and the HTTP 422 refusal at site 2 both change.
- **Fixtures.** The organisation file is `tests/fixtures/gac-s10c-tenant-rules-raised.json` (`schemaVersion` 1, `acceptanceCriteriaMinimum` 4 and `givenWhenThenMinimum` 4 together, because a Given/When/Then minimum above the criteria minimum is rejected by gac-s10a1). Story shapes: story A (3 acceptance criteria, all 3 in Given/When/Then form) fails the criteria count at both thresholds; story B (4 acceptance criteria of which 3 are in Given/When/Then form) passes at the platform values and fails only the Given/When/Then check. Check H2 returns at its first failure, so each message needs its own shape. Fixtures live under `tests/fixtures/`.
- **The consolidated definition artefact (a stated limit, for the owner to confirm at sign-off; not yet accepted).** On the web the definition stage saves one consolidated file, `artefacts/<slug>/definition.md` (`computeArtefactSavePath` in `skills.js`); only test-plan and definition-of-ready are story-scoped. `checkDefinitionComplete` counts every `**ACn:**` marker in the file it is given. A raised criteria minimum at the definition stage on the web is therefore judged against the total across all stories in that file, so it rarely fails for a multi-story feature; the per-story minimum bites at definition of ready (check H2 reads one story). This removes most of the feature's value at the definition stage on the web, and nothing outside the web enforces `definition-complete` either (gac-s10c1b); it is a recorded risk for the owner, not changed here.
- **Failure text.** A check failure is "caused by a raised value" when the count found (read from `found N` in the detail of the failed check, a text gac-s10a2 fixes) is at or above the platform floor and below the organisation's minimum. The sentence is built from `rules.floors` (gac-s10b1a), not a hard-coded 3: `Set by your organisation's rule file; the platform minimum is <floor>.` At site 1 it is added to the warning notice page text (`renderGateNotice`); at site 2 it is added to the 422 page and to the JSON `detail`. With default values nothing is added. The board's Advance path shows the warning through `_kbShowNotice` from `body.notice.failed`, which carries no sentence; the sentence is not added there (out of scope, accepted).
- **Web test setup.** In `NODE_ENV=test` `server.js` wires `setValidate(function() { return { exitCode: 0 }; })` (about line 1885) and `runAndRecord` returns `{ ran: false }` with no store, so the web tests call `setValidate` with the real `cli-outer-loop.validate`, wire the store through `fake-test-db.js` (the recording columns of gac-s10b2a are not needed here) and wire a reader double with `setReadTenantRulesFile` that returns `tests/fixtures/gac-s10c-tenant-rules-raised.json`, with a journey whose `productId` the fake database answers with an owner and repository; with no reader wired the state is `not-read-test-mode` and the raised file is never read. Site 2 is inline in the handler, so each site 2 run is a full confirm.
- **Header-less definition-of-ready artefacts (owner decision, option b, 2026-12-18).** Check H2 does not run when the DoR artefact has no story reference header (about 217 of the 786 existing DoR files). The validator (gac-s10a2) therefore fails H2 as a recorded check, with the detail `H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked`, only when the organisation's effective minimum is above the platform floor; an organisation with no file or no raised value sees no change. An organisation with a raised file is refused at that stage until the readiness file carries the header. The event `org_thresholds_not_applied` (stage, story, reason `no story reference header`) is logged by the web only in that case, when the effective value exceeds the floor.
- **Fixture completeness.** Stories A and B each carry an Out of Scope section and a complexity rating so they pass the other `definition-complete` checks; story A fails first at `ac-count`.
- **Touchpoints.** `journey.js`, `gate-check-results.js`; `governance/check-list.json` (14 entries citing `journey.js`, and the notes at about line 176 that describe web enforcement as warn only and without organisation values) and the tests that run `node scripts/check-gate-list.js`; `node scripts/check-journey-fixture-usage.js` for any `journey.js` test (Category F).
- Product constraints 2 and 5; MC-SEC-01 for any file-derived text in messages.

## Dependencies

- **Upstream:** gac-s10a2, gac-s10b1c1
- **Downstream:** gac-s10c1b (cross-surface equality), gac-s10c2, gac-s10c4a, gac-s11, gac-s13

## Acceptance Criteria

**AC1:** Given the raised file and story A, When it is confirmed at the definition stage on the web (site 1), Then the check named `ac-count` in the validator's result (`validate().checks`) has result `fail` and detail `DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3`, and the saved row has result `fail`.

**AC2:** Given the same file and story A (3 acceptance criteria, all 3 in Given/When/Then form), When definition of ready is confirmed on the web (site 1), Then the check H2 in the validator's result (`validate().checks`) has result `fail` and detail `H2 FAIL: minimum 4 ACs required, found 3`, and the saved row has result `fail`.

**AC3:** Given the same file and story B (4 acceptance criteria of which 3 are in Given/When/Then form), When definition of ready is confirmed on the web (site 1), Then the check H2 in the validator's result (`validate().checks`) has result `fail` and detail `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`, and the saved row has result `fail`.

**AC4:** Given the same file and story B, When definition of ready is confirmed on the web (site 2), Then the response is HTTP 422 and the move on is refused.

**AC5:** Given one confirmation, When sites 1 and 2 run, Then both receive the same `resolvedRules.settings` object (asserted with a spy).

**AC6:** Given a consolidated `definition.md` holding two stories of three criteria each and the raised file, When it is confirmed at the definition stage, Then it passes, because the total (6) meets the minimum 4.

**AC7:** Given a consolidated `definition.md` holding one story of three criteria and the raised file, When it is confirmed, Then it fails naming 4.

**AC8:** Given a failure caused by a raised value at site 1 (count 3, floor 3, organisation 4), When the warning notice page is shown, Then it contains, as displayed text (entities decoded, since the page encodes the apostrophe), `Set by your organisation's rule file; the platform minimum is 3.`

**AC9:** Given the settings were passed to the validators, When the handler hands on `rules`, Then `rules.appliedToVerdict` is `true`.

**AC10:** Given no organisation file anywhere, When the frozen fixture `tests/fixtures/gac-s10a-old-verdicts.json` is replayed, Then site 1 (with the real validator) gives every fixture verdict over all entries, and site 2 gives every fixture verdict over a sample of 20 confirms (up to 8 fixture entries that fail H2 and never fewer than 5 when the fixture has them, the rest passing, 20 in all), the sample because each site 2 run is a full confirm of about 570 entries otherwise.

**AC11:** Given the edits to `journey.js` and `gate-check-results.js`, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with `governance/check-list.json` quotes, line numbers and web notes updated.

**AC12:** Given a failure caused by a raised value at site 2, When the 422 is returned, Then the page (as displayed text, entities decoded) and the JSON `detail` contain `Set by your organisation's rule file; the platform minimum is 3.`

**AC13:** Given the raised file and a definition-of-ready artefact with no story reference header, When definition of ready is confirmed on the web (site 1), Then the check H2 in the validator's result (`validate().checks`) has result `fail` and detail `H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked`, and the saved row has result `fail`.

**AC14:** Given the same artefact, When definition of ready is confirmed (site 2), Then the response is HTTP 422 and the move on is refused.

**AC15:** Given the same artefact, When definition of ready is confirmed, Then the event is written to the server log as one JSON line with the fields `event` (`org_thresholds_not_applied`), `stage`, `story` (the journey's current story id, `null` when none) and `reason` (`no story reference header`).

**AC16:** Given no organisation file and a definition-of-ready artefact with no story reference header, When definition of ready is confirmed, Then H2 does not run, the stage passes as today, and no `org_thresholds_not_applied` event is logged.

## Out of Scope

- The command line (gac-s10c1b), modes (gac-s10c2), CI (gac-s10c3), the view (gac-s10c4a, gac-s10c4b).
- Reading, caching and refusing (gac-s10b1a to gac-s10b1c2); recording columns (gac-s10b2a).
- Protecting the rule file against edits (a code owners rule); a repository setting for the organisation.

## NFRs

- **Performance:** The settings are resolved once per confirmation and add under 100 milliseconds when cached.
- **Security:** File-derived text in messages is escaped.
- **Accessibility:** Not applicable beyond the existing failure notice (`role="alert"`).
- **Audit:** The settings handed to the validator are `rules.settings`.

## Complexity Rating

**Rating:** 3
**Reason:** It changes verdicts at two call sites on the web with fixtures whose shapes must be exactly right, and the record and the refusal must agree.
**Scope stability:** Unstable

## Review findings answered

Run 1 (`review/gac-s10c-review-1.md`): 1-H1 (call sites, blocking versus record): the two sites and AC1 to AC5. 1-M3 (same reason): gac-s10c1b AC13. 1-L1 (message text): AC1 to AC3. 1-L6 (fixture): AC10.
Run 2 (`review/gac-s10c-review-2.md`): 2-M2 (check-list touchpoint): AC11. 2-M9 (consolidated definition artefact): AC6, AC7. 2-M10 (size): the split. 2-L2 (fixture reuse): AC10.
Run 3 (`review/gac-s10c1-review-3.md`): 3-H1 (impossible Given/When/Then-only scenario): the fixtures paragraph and AC1 to AC4, with both minimums raised together and story shapes that can exist. 3-M1 (size): split into c1a and c1b. 3-M2 (resolved object unnamed): the named object and AC5. 3-M3 (gate name drift): the gates paragraph (both names). 3-M4 (store in test mode): the test setup paragraph. 3-M5 (nothing outside the web enforces `definition-complete`): stated and carried to decisions.md as a recorded risk; see gac-s10c1b. 3-L2 (only AC9 needed b2): no dependency on b2a, `appliedToVerdict` lives on `resolvedRules`. 3-L4 (exact failure string): AC8.
Run 4 (`review/gac-s10c1a-review-4.md`): 4-M1 (AC9 depends on a later story): the clause about saved rows is deleted; AC9 keeps only `rules.appliedToVerdict`. 4-M2 (how settings reach the validators): the call sites bullet, `runAndRecord({ ..., rules })` and `validate(path, gate, repoRoot, undefined, rules.settings)`, the object defined in gac-s10b1c1. 4-M3 (consolidated definition count): stated as a limit for the owner to confirm at sign-off, with the command line risk. 4-M4 (sentence trigger and surface): the failure text bullet, AC8, AC12. 4-M5 (test seams, cost of the replay): the test setup bullet and AC10 (all entries at site 1, a sample of 20 at site 2, with the reason). 4-M6 (header-less DoR artefacts skip H2): the header-less bullet and AC13, flagged for the owner. 4-L1 (check name): `ac-count` in AC1. 4-L3 (`appliedToVerdict` definition): defined. 4-L4 (AC10 duplicates a2 AC13): one site 1 run and one sampled site 2 run.
Run 5 (`review/gac-s10c1a-review-5.md`): 5-M1 (the reader is missing from the test setup): the test setup bullet names the reader double, the journey and the real validator. 5-M2 (event fires for every header-less DoR; AC13 three outcomes): the owner's option b, the event only when the effective value exceeds the floor, AC13 to AC16 one outcome each. 5-M3 (the floor for the failure sentence): `rules.floors`. 5-L1 (audit NFR refers to later recording): reworded. 5-L2 (how the handler learns the count): from `found N` in the failed check's detail. 5-L3 (fixtures need Out of Scope and complexity): the fixture completeness bullet. PARTLY item 4-M5 (test seams): complete. This story now has 16 acceptance criteria; it is the only first-group story at that size besides gac-s10a1, gac-s10a2 and the two b1 stories.
Run 6 (test plan, `test-plans/gac-s10c1a-test-plan.md`): AC1 to AC3 and AC13 read the detail from `validate().checks` and the saved row's result, not a detail column; the site 1 and site 2 visibility is stated; the notice sentence is asserted as displayed text and the board path is out of scope; AC10's sample rule is stated (up to 8 failing, 20 in all); AC15's destination and fields are pinned.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
