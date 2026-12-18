## Story: Apply an organisation's stricter stage modes on the web

**Story ID:** gac-s10c2
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **switch a stage from warn to block for my organisation in the rule file and see the web refuse the move on when a check at that stage fails**,
So that **our stricter stages are real, for our organisation only, and definition of ready can never be weakened**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It makes the organisation's mode the one the web acts on, never weaker than the platform's.

## Architecture Constraints

- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`). Warn then block (decisions.md): an organisation may only tighten a mode; a file cannot make a blocking stage warn (rejected by gac-s10a1, re-tested here at the surface). The effective mode is the stricter of the platform mode and the organisation's, computed in gac-s10a1.
- **Modes apply on the web only.** The command line has no warn (`cli-gate-advance.js` refuses on any failure) and CI is advisory (gac-s10c3). Nothing here changes either.
- **How the effective mode reaches the code.** Today `runAndRecord` (`src/web-ui/modules/gate-check-results.js`) takes the mode from `readCheckModes()`. After this story it takes `rules.settings.modes[stage]` from the `rules` argument (`runAndRecord({ ..., rules })`, the `resolvedRules` object named in gac-s10b1c1), and falls back to `readCheckModes()` only when `settings` is null. `runAndRecord` returns that value as `outcome.mode`; the 422 branch in `routes/journey.js` (about line 2794, `_gateRun.mode === 'block'`) and the recorded rows both use that one value. Definition of ready's second call (about line 2807, gac-s10c1a site 2) acts regardless of mode, as today.
- **One modes source.** The platform modes inside `rules.settings` come from `loadPlatformFloors()` (gac-s10a2), whose modes path honours `setModesPath(file)`, the seam the existing tests use (for example `tests/check-gac-s4-web-check-results.js` line about 384). `readCheckModes(file)` keeps its present return shape `{ modes, failedClosed, problem }` and its optional file argument, and calls the shared `readModesFile(path, Object.keys(STAGE_GATES))`; `setModesPath` in `gate-check-results.js` is the same setter. One invalid value makes every stage `block` for both, so there are no two independent fail closed readers and no two seams. `platform-floors.js` owns `setModesPath` and `gate-check-results.js` re-exports it; both `setModesPath` and `setPlatformDir` clear the loader cache (gac-s10a2), so AC6 and AC11 do not depend on test order.
- **The second 422 carries a mode and the problem sentence.** For definition of ready the first 422 branch is skipped (`session.skillName !== 'definition-of-ready'`) and the refusal comes from the second call, whose body is built at `src/web-ui/routes/journey.js` about lines 2833 to 2834 as `{ error, exitCode, detail, gateUrl, gateName }`; this story adds `mode: 'block'` to it (definition of ready always blocks), a one-line touchpoint. The 422 detail begins with the modes problem sentence when one exists (about line 2796); once modes arrive through `rules.settings`, that sentence comes from the `modes-unreadable` notice in `rules.notices`.
- **What refused means on the web.** For a stage whose mode is `block` the stage is already recorded complete when the outcome is reached; what is refused is the move on, with HTTP 422 `validation-failed` and the detail `The stage is already recorded as complete; this refusal stops the move on to the next stage.` (the existing wording in `routes/journey.js`). The board relay and the notice page show a `block` outcome as they show other 422 refusals. This is not the 502 refusal of gac-s10b1c1 for an unreadable or malformed file.
- **Fixtures.** AC3 uses two tenants, two journeys and two test-reader results (one file with discovery `block`, one with no file). `renderGateNotice` says "This stage only warns, so you can continue"; it is never shown for an organisation `block` because the 422 path precedes it.
- **Touchpoints.** `gate-check-results.js`, `routes/journey.js`, `src/web-ui/routes/products.js` (the board relay, for its test), `platform-floors.js`; `governance/check-list.json` and the tests that run `node scripts/check-gate-list.js`. Tenant isolation: one organisation's modes never apply to another.

## Dependencies

- **Upstream:** gac-s10a2, gac-s10c1a, gac-s10c1b (its fixtures are reused in AC10)
- **Downstream:** gac-s10c4a, gac-s11

## Acceptance Criteria

**AC1:** Given an organisation file setting discovery to `block` and a failing discovery, When the stage is confirmed on the web, Then the response is HTTP 422 `validation-failed` with mode `block`.

**AC2:** Given the same confirmation, When the response is sent, Then the stage is recorded complete.

**AC3:** Given two organisations of which only one sets discovery to `block`, When each confirms a failing discovery, Then the other organisation's stage only warns and continues.

**AC4:** Given a file that sets definition-of-ready to `warn` and a failing definition of ready, When it is confirmed, Then it is still refused with HTTP 422 (the refusal at definition of ready comes from the second validator call of gac-s10c1a, not from the mode, and that call's 422 body keeps its other fields, `exitCode` and `gateName`, unchanged).

**AC5:** Given platform `block` with organisation `warn`, platform `warn` with organisation `warn`, and platform `warn` with organisation `block` (one table row each), When `interpretTenantRules` computes the effective mode (and again through the confirm), Then it is `block`, `warn` and `block`.

**AC6:** Given `governance/check-modes.json` missing or with one invalid stage value (set through `setModesPath`), When a failing check is confirmed at each of `discovery`, `benefit-metric`, `definition`, `test-plan` and `definition-of-ready` (one table row per stage), Then each row's response is HTTP 422, the recorded mode is `block`, and the 422 body has `mode: 'block'` (for definition of ready the body is built at the second call, which gains the field); and for the four stages whose 422 comes from the first branch the detail begins with the `text` of the `modes-unreadable` notice (gac-s10a2: `the platform's own modes file could not be read; every stage is block`) followed by `. The stage is already recorded as complete; this refusal stops the move on to the next stage.`

**AC7:** Given `readCheckModes` called with a path to a valid modes file, When it returns, Then the shape is `{ modes, failedClosed, problem }` as before and the existing tests for it pass.

**AC8:** Given a stage confirmed with an organisation file, When its rows are saved, Then the recorded mode equals `outcome.mode`.

**AC9:** Given a board Advance press at a stage whose effective mode is `block` and whose check fails, When the relay runs, Then the board shows the 422 refusal as it shows others (the same `Advance failed: ` shape and recovery sentence as the existing modes-file refusal).

**AC10:** Given the command line (a guard: it passes today and fails only if the implementation changes the command line), When the same failing story is advanced with an organisation mode of `warn` and with `block`, Then the exit code and the unchanged state file are identical.

**AC11:** Given no organisation file, When every checked stage is examined, Then each stage's mode equals the mode in `governance/check-modes.json` as set through `setModesPath`, asserted against that file path and not a copy.

**AC12:** Given the edits to `gate-check-results.js` and `journey.js`, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with `governance/check-list.json` updated.

**AC13:** Given the same confirmation, When the 422 is returned, Then its detail contains `The stage is already recorded as complete; this refusal stops the move on to the next stage.`

**AC14:** Given the 422 for a `block` stage, When the body and the recorded row are compared, Then the body's `mode` and the recorded mode are the same value.

## Out of Scope

- Thresholds (gac-s10c1a, gac-s10c1b), CI (gac-s10c3), the view (gac-s10c4a, gac-s10c4b).
- Switching the platform's own modes (gac-s6).

## NFRs

- **Performance:** No measurable addition: the mode comes from the already resolved settings.
- **Security:** Tenant isolation holds; a file can never lower a mode.
- **Accessibility:** Not applicable beyond the existing refusal response.
- **Audit:** The recorded mode is the mode acted on.

## Complexity Rating

**Rating:** 2
**Reason:** Small, once gac-s10c1a has passed the resolved settings to the web call sites.
**Scope stability:** Stable (small enough to fold into gac-s10c1a at definition of ready if one pull request is preferred; kept separate so mode behaviour can be reviewed alone)

## Review findings answered

Run 1: 1-M1 (modes overclaimed): "Modes apply on the web only", AC10. 1-M2 (refused wording, two assertions): AC1, AC2, AC3 split.
Run 2: 2-M7 (contradiction with production): the refused wording and the 422 versus 502 separation. 2-M8 (two readers of the modes file): "One reader of the modes file" and AC6, AC7.
Run 3 (`review/gac-s10c2-review-3.md`): 3-M1 (wrapper cannot keep the shape): the shape `{ modes, failedClosed, problem }` is kept with its file argument, AC7; one invalid stage blocks every stage, AC6. 3-M2 (implementation-described and compound ACs): one assertion per AC, AC6 asserts behaviour. 3-M3 (how the mode reaches `runAndRecord` and the 422 branch): "How the effective mode reaches the code", AC8, AC9. 3-L1 (AC8 cannot fail): labelled a regression guard, AC10. 3-L2 (fold into c1a): ordered after gac-s10c1a, folding allowed. 3-L3 (name the file path): AC11.
Run 4 (`review/gac-s10c2-review-4.md`): 4-M1 (two sources of the modes file): "One modes source" with `setModesPath` shared, AC6, AC11. 4-M2 (`rules` named earlier): the `rules` argument is named in gac-s10b1c1 AC1 and gac-s10c1a and used here unchanged. 4-M3 (compound ACs, five stages, AC4's source): AC2 split into AC2 and AC13; AC8 split into AC8 and AC14; AC6 is a five-row table with its own outcome per stage; AC4 says the refusal comes from the second call. 4-L1: stated in Fixtures. 4-L3 (fixtures listed): Fixtures. 4-L2, 4-L4: no change.
Run 5 (`review/gac-s10c2-review-5.md`): 5-M1 (AC6's definition-of-ready row cannot pass: the second 422 has no `mode`): the second call's body gains `mode: 'block'`, named at `journey.js` about lines 2833 to 2834, AC6. 5-L1 (problem sentence source): the `modes-unreadable` notice, AC6. 5-L2 (AC14 asserted an implementation line): AC14 is behavioural. 5-L3 (two modules export `setModesPath`): one owner and a re-export. PARTLY item 4-M1 (two modes sources): the loader cache is tied to `setModesPath` and complete.
Run 6 (test plan, `test-plans/gac-s10c2-test-plan.md`): AC6 pins the modes problem sentence and its join; AC4 says the second call's body keeps its other fields; AC5 names its surfaces; AC9 defines "as"; AC10 is labelled a guard.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
