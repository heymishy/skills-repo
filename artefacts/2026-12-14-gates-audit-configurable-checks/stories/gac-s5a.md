## Story: Open the status page of one piece of work and read what was checked at each stage

**Story ID:** gac-s5a
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e2-see-what-was-applied.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true
**Supersedes (part of):** gac-s5 (split on 2026-12-21 into gac-s5a, gac-s5b; see `reference/gac-s5-s17-owner-confirmations.md`)

## User Story

As a **sceptical lead engineer**,
I want to **open one page for a piece of work I ran in the web interface and read, stage by stage, whether it passed, which checks ran, what each result was and which rule file was in force**,
So that **I can verify what governed this work from recorded evidence rather than from the stage's name**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 3 (a person who did not build it can understand the view); Metric 4 (people open the view and come back)
**How:** gac-s4 now saves every check result and gac-s10b2a saves the rule file in force with it, but nothing shows them. This page is the first place a person can read them, and it is the page the picture marks (gac-s5b) and the command line work (gac-s17b) will reuse.

## What changed since gac-s5 was written (re-read against master on 2026-12-21)

- **Built since:** the gates view (gac-s2), its gate panel (gac-s3, including AC6, a link from a failed definition of ready to the gate: already satisfied, so it is not repeated here), recorded results with a rule file column (gac-s4, gac-s10b2a), the settings block and its `recorded before rule files existed` wording (gac-s10c4a, gac-s10c4b).
- **Dropped from gac-s5 because it cannot apply:** the old AC4 ("a short-track piece of work reads review as not applicable"). A web journey has no track field: short track exists only in the pipeline state file (`feature.track`), so the criterion moves to gac-s17b. In the web journey Review is a stage with no code check, and this story says so in words.
- **Corrected:** the old AC2 and AC3 said "passed stage". In the web a stage is recorded complete (`journey.completedStages`) before its checks run, and a stage whose blocking check failed is still recorded complete. A stage is therefore called passed only when its recorded results allow it (ADR-002: evidence, never the stage name or the completion record alone).
- **New facts used:** `readResults` (gac-s4) already reads rows for one tenant and feature; each row has the story, stage, check, result, mode, rule version, actor, time, and (gac-s10b2a) product, rule file hash, rule file state and applied settings. Nothing in `src/web-ui/` calls `readResults` yet.

## Architecture Constraints

- Design system: `artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md` including its 768 pixel rule (every layout pattern defines behaviour at and below 768 pixels). The story sets `hasDesignSystemTrack: true`; colours come from tokens only (`scripts/check-design-tokens.js`). Server-rendered through `renderShellWithNav` (the shared page shell with the navigation data), reached through the existing `sendPage` helper of `routes/gates.js`.
- ADR-002: a stage is called passed only from its recorded evidence: the stage is in the journey's `completedStages` and its recorded results contain no failed check. The stage name alone never makes it passed. "Passed, checks not recorded" is shown when the stage is complete and no row exists.
- ADR-013 (architecture decision record 13): the page only reads and displays. It runs no check and interprets no rule file (the rule file state and hash come from the saved row).
- Injectable adapter rule (CLAUDE.md D37): results are read through the existing `readResults` of `modules/gate-check-results.js`, whose unwired store already throws. The handler takes the journey lookup and the results read as injectable `deps` (as `handleGetGates` does), and the production values are the real ones; a test asserts a differentiating outcome (two journeys of two tenants read back their own different rows), not only that a function was assigned. No new store and no new adapter.
- MC-SEC-01 (mandatory security constraint): nothing from a user, a journey or a tenant reaches the page unescaped. The values shown that are not fixed text are: the feature slug, story ids (parsed from a story list a model wrote), the actor (a GitHub login), the check names and the rule file hash and state saved in rows. All are escaped with `escHtml`.
- MC-A11Y-01 and MC-A11Y-02: every state is stated in words; the list is an ordered list in pipeline order; every link is keyboard reachable; colour is never the only signal.
- Tenant isolation (product constraint 2): described in AC7. `requireJourneyAccess` lets any signed-in person open a journey that has no owner (`ownerId == null`), whatever the tenant, so it is not used alone here.
- Append-only (product constraint 5): this story only reads.
- Touchpoints, listed for the definition of ready: `src/web-ui/modules/work-status.js` (new: pure state and rendering functions), `src/web-ui/routes/gates.js` (a new exported handler `handleGetWorkStatus` and its use of `sendPage`), `src/web-ui/server.js` (one route line, behind `authGuard`), `tests/check-gac-s5a-work-status.js` (new), `tests/e2e/gac-s5a-work-status.spec.js` (new) and `tests/e2e/capability-matrix.json` (one entry for the spec, per the lesson of gac-s10c4b).

## Dependencies

- **Upstream:** gac-s2, gac-s3, gac-s4, gac-s10b2a, gac-s10c4a. All merged.
- **Downstream:** gac-s5b, gac-s17b.

## The vocabulary (fixed text used by the page)

A check's "newest result" is the row with the latest recorded time among the rows with the same story, stage and check name (rows of earlier runs are never shown as current), and a stage's run time is the latest time among its newest results. Each stage of the picture (gac-s2 order) shows exactly one of these state phrases. The phrase of the stage is the worst phrase of its blocks (Blocked, then Passed with failed checks, then Passed).

| Phrase | When |
|--------|------|
| `Current` | the journey's active stage, and the journey is not complete |
| `Passed` | the stage is in `completedStages`, rows exist, and no newest check result is `fail` |
| `Passed with failed checks (warns only)` | complete, and at least one newest result is `fail` whose mode is `warn` and none is `fail` with mode `block` |
| `Blocked` | at least one newest result is `fail` whose mode is `block` |
| `Passed, checks not recorded` | the stage is in `completedStages` and no row exists for it |
| `Confirmed, no code check at this stage` | Review, when it is in `completedStages` |
| `Still to come` | a stage of the web journey that is neither complete nor active |
| `Not part of the web journey` | a stage after definition of ready (branch and plan, build, verify, branch complete, definition of done, release, measure and learn): nothing is recorded for it here |
| `Results could not be read` | the results could not be read (AC8); a stage that is complete reads this and nothing else |

## Acceptance Criteria

**AC1:** Given a signed-in person and a piece of work of their own organisation, When they open `/gates/work/<journey id>`, Then the page names the piece of work and lists every stage of the gates picture in pipeline order as an ordered list, each with exactly one state phrase from the vocabulary, the active stage reading `Current` (no stage reads `Current` when the journey is complete) and a stage of the web journey that is neither complete nor active reading `Still to come`.

**AC2:** Given a stage that is complete and has recorded results, When the page is shown, Then for each story that has results (and once for results with no story) it lists each check of the newest run with its name, its result (`pass`, `fail` or `not run`, the last never worded as passed), its mode (`warns only` or `blocking`), the time and the person who confirmed it, the rule version, and the rule file in force (its state and the first 12 characters of its hash, or `recorded before rule files existed` for a row with no rule file columns), and the stage reads `Passed`.

**AC3:** Given a complete stage whose newest result for a check is `fail` in warns-only mode, When the page is shown, Then the stage reads `Passed with failed checks (warns only)`, the failed check is listed with the word `fail`, and the page does not say `Passed` alone for that stage.

**AC4:** Given a complete stage whose newest result for a check is `fail` in blocking mode (definition of ready, or a stage the platform has switched to blocking), When the page is shown, Then the stage reads `Blocked` and never `Passed`.

**AC5:** Given a stage that is complete and has no recorded row, When the page is shown, Then it reads `Passed, checks not recorded` and lists no check for it.

**AC6:** Given the Review stage, and the stages after definition of ready, When the page is shown, Then Review reads `Confirmed, no code check at this stage` when complete (never `Passed`), and each later stage reads `Not part of the web journey` with no check listed.

**AC7:** Given a person from another organisation, or a journey id that does not exist, or a journey that has no owner and belongs to another organisation, or a session with no organisation, When they open the page, Then the answer is the same plain `Not found` with status 404, nothing about the piece of work is in it, and no result row is read before the check is made; a person who is signed out is sent to sign in as for every other page.

**AC8:** Given the results store cannot be read (it throws, or is not wired), When the page is shown, Then the page still loads, says in one `role="alert"` block that the recorded results could not be read, shows each complete stage as `Results could not be read` and lists no check; the error text of the store is not shown to the person, and the log line holds only the fixed text `[gates] the recorded results could not be read` and the error's code (no tenant, journey, slug or story id).

**AC9:** Given a feature slug, story id, actor, check name or rule file text that contains markup, When the page is shown, Then every such value is shown as plain text, and a value over its limit (200 characters for the slug and story id, 100 for the actor, 80 for a check name) is cut.

**AC10:** Given the page is served, When it is shown to a person, Then one server-side page-view event for it is captured through the existing analytics module, named `gates_work_status_opened` and shaped like the existing `gates_view_opened` (the person's identifier as the distinct id, `tenant_id` as a property and the company group), and no event is captured for a refused request.

**AC11:** Given a screen 390 pixels wide, and a screen 768 pixels wide, and a screen 769 pixels or wider, When the page is shown with a long feature slug, 10 checks in a stage and two stories, Then the page has no sideways scroll (the document is not wider than the window), no state phrase or check name is clipped, and the list keeps its order. This criterion depends on how a browser lays the page out and is classified as an automated visual test (`tests/e2e/gac-s5a-work-status.spec.js`, owner decision pattern of gac-s10c4b); see the definition of ready.

## Out of Scope

- The picture marks, the gate panel on this page and the links from every stage screen (gac-s5b).
- Work run only from the command line (gac-s17a, gac-s17b).
- Back-filling results for stages confirmed before gac-s4 (they read `Passed, checks not recorded`).
- Listing results across features (gac-s20) and the `No product linked` label (gac-s20 AC-b).
- The `ideate` and `design` journey stages: they have no place on the picture and are not listed.
- Sharing the page with people who have no account (gac-s15 and gac-s16, parked by the owner).
- Re-running or editing any check, and any write to any store.

## NFRs

- **Performance:** one results read (one query by tenant and feature) and no file read of a rule file; under 2 seconds on staging for a piece of work with 500 recorded rows; a test asserts under 1 second in process for 500 rows.
- **Security:** tenant isolation tested (AC7); every shown value escaped (AC9); the store error text is not shown (AC8); the result read uses the journey's own organisation, never one given in the address.
- **Accessibility:** WCAG 2.1 AA. State, result and mode are stated in words; the order is the pipeline order; headings and list structure are real elements.
- **Audit:** each listed result carries its time and actor; the rule file and rule version in force are shown.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable
