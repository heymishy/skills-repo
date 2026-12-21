## Story: Mark a piece of work's status on the diagram, select a gate on it, and link it from every stage screen

**Story ID:** gac-s5b
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e2-see-what-was-applied.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true
**Supersedes (part of):** gac-s5 (split on 2026-12-21 into gac-s5a, gac-s5b)

## User Story

As a **sceptical lead engineer**,
I want to **see the same two-loop picture marked with where this piece of work is, select any gate on it, and reach it from every stage screen of the work**,
So that **I can follow a link from where I am working and check what governed this work against the picture I already know**.

## Benefit Linkage

**Metric moved:** Metric 3 (a person who did not build it can understand the view); Metric 4 (people open the view and come back)
**How:** The list of gac-s5a is exact but plain. The marked picture is the view the sceptic recognises from the gates page, and the link from every stage screen is what brings people back to it.

## What changed since gac-s5 was written (re-read against master on 2026-12-21)

- **Already built, so not repeated:** the picture and its vertical track (gac-s2), the gate panel and gate addresses `/gates?gate=<id>` (gac-s3), the link from a failed definition of ready to its gate (gac-s3 AC6).
- **New fact that changes the work:** the picture is drawn by `drawWide` and `drawNarrow` in `src/web-ui/modules/gates-svg.js`, which take only the picture and know nothing about status, and the Escape script of the gates view (`PANEL_SCRIPT` in `routes/gates.js`) puts the address back to `/gates`. Marking and selecting on the work page therefore need both to accept an optional status and an optional return address; with neither, their output must stay exactly as it is.
- **New fact about "every stage":** the stage navigator bar (`nav.sn-bar`) exists three times: in `handleGetStageReview` and `handleGetJourneyStageView` (`routes/journey.js`) and on the live session page (`routes/skills.js`), plus the page shown after a stage is confirmed (`renderGateNotice`). There is no shared helper, so the link is added through one helper function used by all four, not copied four times.
- **Dropped:** the old AC1 wording "the diagram opens with that work's current stage highlighted": that is now AC1 here with the vocabulary of gac-s5a; the old AC2 and AC3 (checks listed, `passed, checks not recorded`) are gac-s5a AC2 and AC5; the old AC4 (short track) moves to gac-s17b; the old AC5 (another organisation) is gac-s5a AC7.

## Architecture Constraints

- Design system: `artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md` including its 768 pixel rule; `hasDesignSystemTrack: true`; tokens only. Server-rendered through `renderShellWithNav` via `sendPage`.
- ADR-002: the marks come from the state phrases of gac-s5a, computed once by the same function that draws the list (`modules/work-status.js`); the picture never computes a state itself.
- ADR-013: display only.
- MC-SEC-01: the journey id placed in a link is encoded with `encodeURIComponent`; the marks are fixed words from the vocabulary; nothing from a user is placed in the drawing. `aria-label` and `<title>` texts are escaped.
- MC-A11Y-01 and MC-A11Y-02: each mark is a word plus a shape (not colour alone); the status link is a real link reachable by keyboard, in the same place in each navigator bar.
- The marked picture is the gac-s2 picture: the gates view without a piece of work stays exactly as it is (AC5), so the existing tests of gac-s2 and gac-s3 keep passing unchanged.
- Touchpoints: `src/web-ui/modules/gates-svg.js` (optional status argument), `src/web-ui/modules/work-status.js` (the link helper and a marks function), `src/web-ui/routes/gates.js` (the work page takes `?gate=`; Escape return address), `src/web-ui/routes/journey.js` and `src/web-ui/routes/skills.js` (one call each to the helper in the navigator bars; `modules/gate-check-results.js` `renderGateNotice` for the notice page), `tests/check-gac-s5b-work-picture.js` (new), `tests/e2e/gac-s5b-work-picture.spec.js` (new), `tests/e2e/capability-matrix.json` (one entry).

## Dependencies

- **Upstream:** gac-s5a (the page and the states); gac-s2, gac-s3 (merged).
- **Downstream:** gac-s17b.

## Acceptance Criteria

**AC1:** Given the work page of gac-s5a, When it is shown, Then the wide picture (1,100 pixels and wider) and the vertical track (narrower) both mark each stage with the same state phrase as the ordered list below them, and the page still holds the ordered list.

**AC2:** Given the marks, When a person cannot see colour, Then each stage's state is also given by a shape distinct for each state phrase of the vocabulary exported by `modules/work-status.js` (every phrase it lists, including those later stories add, so the test walks the exported list and not a copy of it); and by the state phrase as visible text next to the stage (wide picture) or under it (vertical track); and a key lists every shape with its phrase.

**AC3:** Given the work page with `?gate=<gate id>` (a gate of the picture), When it is shown, Then that gate is marked selected, the gate panel of gac-s3 for it is shown, and under the panel are this piece of work's recorded results for that stage (the same block as in the list of gac-s5a); for a gate whose stage has no recorded checks (for example definition of done in the web journey) the block holds the stage's state phrase only.

**AC4:** Given the work page with a gate id that does not exist, When it is shown, Then nothing is selected, the gate-not-found notice of gac-s3 is shown, and the rest of the page is unchanged; and given an open panel, When the person presses Escape, Then the panel closes, focus returns to the gate that opened it, and the address goes back to the work page (`/gates/work/<journey id>`, never to `/gates`).

**AC5:** Given the plain gates view `/gates` (no piece of work), When it is shown, Then no mark, key entry or status text is added, and the markup of both pictures is exactly what it was before this story for the same list; the Escape script on `/gates` still returns to `/gates`.

**AC6:** Given the stage review page, the stage view page and the live session page of a piece of work, When any is shown, Then its stage navigator bar holds one link with the text `Status of this work` whose address is `/gates/work/<journey id>`, reachable by keyboard, and each of the three builds it by calling the one exported helper `statusLink(journeyId)` of `modules/work-status.js` (a test replaces the export with a spy and sees all three call it with the journey's id).

**AC7:** Given the page shown after a stage is confirmed with a warning or a not-recorded notice, When it is shown, Then it holds the same link, and the link to continue is unchanged.

**AC8:** Given a navigator bar of a journey whose id contains characters that are not safe in an address, When the link is built, Then the id is encoded, and a page that has no journey id has no link and no error.

**AC9:** Given a screen 390 pixels wide, 767, 768, 769 and 1,100 pixels wide, When the work page is shown, Then at 1,100 and wider the wide picture shows and the track is hidden, below 1,100 the vertical track shows and the wide picture is hidden, the document is never wider than the window at 390 pixels, and each state phrase is visible and not clipped. This criterion depends on a browser's layout and is classified as an automated visual test (`tests/e2e/gac-s5b-work-picture.spec.js`); see the definition of ready.

## Out of Scope

- The state vocabulary and the list (gac-s5a).
- Command line work (gac-s17b).
- A link from the board card or the dashboard (neither is a stage screen).
- Any change to which gates the picture shows or what the check list says.
- Screenshot baselines: geometry and text checks only (Windows only baselines exist in this repository for the gates view; no new baseline is added).

## NFRs

- **Performance:** the marked page adds no query beyond gac-s5a; the picture is drawn in under 100 milliseconds for the real check list (a test asserts under 1 second).
- **Security:** the journey id in a link is encoded; no new input is read except the gate id, which is matched against the picture's own list of gate ids (an unknown value is never echoed).
- **Accessibility:** WCAG 2.1 AA; shapes and words, not colour, carry the state; the link is in the keyboard order of the navigator bar.
- **Audit:** none beyond gac-s5a.

## Complexity Rating

**Rating:** 3
**Scope stability:** Unstable (the three navigator bars are large pages with many tests; the count of existing tests that must be run is high)
