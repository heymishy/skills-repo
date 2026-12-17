## Story: Apply an organisation's stricter stage modes on the web

**Story ID:** gac-s10c2
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **switch a stage from warn to block for my organisation in the rule file and see the web refuse the move on when a check at that stage fails**,
So that **our stricter stages are real, for our organisation only, and the definition-of-ready stage can never be weakened**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It makes the organisation's mode the one the web acts on, never weaker than the platform's.

## Architecture Constraints

- ADR-013 (architecture decision record 13): the mode comes only from `interpretTenantRules` (gac-s10a), the stricter of the platform mode and the organisation's. Warn then block (decisions.md): an organisation may only tighten a mode; a file cannot make a blocking stage warn (rejected by gac-s10a and re-tested here at the surface).
- **Modes apply on the web only.** The command line has no warn: `cli-gate-advance.js` already refuses to change state on any validation failure, so an organisation's `warn` or `block` has no effect there, and CI evaluates the definition-of-ready checks as blocking (gac-s10c3). Nothing in this story changes either.
- **One reader of the platform modes.** `loadPlatformFloors` (gac-s10a) is the only reader of `governance/check-modes.json`. `readCheckModes` in `src/web-ui/modules/gate-check-results.js` becomes a thin wrapper that calls it and keeps its present return shape (`{ modes, problem }`) and its present tests; a corrupt or missing modes file still makes every stage `block`. There are no two independent fail closed readers.
- **What refused means on the web.** For a stage whose mode is `block` the stage is already recorded complete when the outcome is reached; what is refused is the move on to the next stage, with HTTP 422 `validation-failed` and the detail text `The stage is already recorded as complete; this refusal stops the move on to the next stage.` (the existing wording in `routes/journey.js`). Definition of ready is refused by its own second call (gac-s10c1, site 2), also 422. This is not the gac-s10b1 refusal for an unreadable or malformed file (HTTP 502).
- Touchpoints: `src/web-ui/modules/gate-check-results.js` (mode selection in `runAndRecord`, `readCheckModes`), `src/web-ui/routes/journey.js` (the 422 branch); `governance/check-list.json` and the tests that run `node scripts/check-gate-list.js`.
- Tenant isolation: one organisation's modes never apply to another.

## Dependencies

- **Upstream:** gac-s10a, gac-s10b1, gac-s10c1 (the resolved settings object passed at the web call sites)
- **Downstream:** gac-s10c4, gac-s11

## Acceptance Criteria

**AC1:** Given an organisation file setting the discovery stage to `block`, When a failing discovery is confirmed on the web, Then the stage is recorded complete and the response is HTTP 422 `validation-failed` with mode `block`, and the move on to the next stage is refused.

**AC2:** Given two organisations of which only one sets discovery to `block`, When each confirms a failing discovery, Then the other organisation's stage only warns and continues.

**AC3:** Given a file that sets definition-of-ready to `warn`, When a failing definition of ready is confirmed, Then it is still refused with HTTP 422.

**AC4:** Given the effective mode is the stricter of two, When the platform mode is `block` and the organisation's is `warn`, and When both are `warn`, and When the platform is `warn` and the organisation `block`, Then the effective modes are `block`, `warn` and `block`.

**AC5:** Given `governance/check-modes.json` is missing or corrupt, When any stage is confirmed, Then every stage is `block`, through `readCheckModes` calling `loadPlatformFloors`.

**AC6:** Given `readCheckModes`, When it is called on a valid modes file, Then it returns the same `{ modes, problem }` shape as before and the existing tests for it pass.

**AC7:** Given a stage confirmed with an organisation file, When its rows are saved, Then the recorded mode equals the mode the response acted on.

**AC8:** Given the command line, When the same failing story is advanced with an organisation mode of `warn` and again with `block`, Then the exit code and the unchanged state file are identical.

**AC9:** Given no organisation file, When every stage is checked, Then each stage's mode equals the mode in `governance/check-modes.json`, asserted against the file and not against a copy.

**AC10:** Given the edits to `gate-check-results.js` and `journey.js`, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with `governance/check-list.json` updated.

## Out of Scope

- Thresholds (gac-s10c1), CI (gac-s10c3), the view (gac-s10c4).
- Switching the platform's own modes (gac-s6).

## NFRs

- **Performance:** No measurable addition: the mode comes from the already resolved settings.
- **Security:** Tenant isolation holds; a file can never lower a mode.
- **Accessibility:** Not applicable beyond the existing refusal response.
- **Audit:** The recorded mode is the mode acted on.

## Complexity Rating

**Rating:** 2
**Reason:** Small, once gac-s10c1 has passed the settings to the web call sites.
**Scope stability:** Stable. This story is small and may be folded into gac-s10c1 at definition of ready if the team prefers one pull request; it is kept separate so the mode behaviour can be reviewed alone.

## Review findings answered

Run 1 (`review/gac-s10c-review-1.md`): 1-M1 (modes overclaimed): "Modes apply on the web only" and AC8. 1-M2 (refused wording, two assertions): "What refused means" and AC1, AC2 split. Run 2 (`review/gac-s10c-review-2.md`): 2-M7 (contradiction with production): the wording matches production and separates this 422 from the 502 refusal. 2-M8 (two readers of the modes file): "One reader" and AC5, AC6. 2-M10 (size): the split. Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
