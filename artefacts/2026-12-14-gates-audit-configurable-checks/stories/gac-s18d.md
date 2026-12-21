## Story: Show the checks an organisation has added in the gates view, labelled as the organisation's and apart from the platform's

**Defined 2026-12-22 (story only; not yet reviewed, test planned or taken to a definition of ready). Fourth of five stories that replace gac-s18.**

**Story ID:** gac-s18d
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **see, in the gates view, the checks my organisation has added, marked as ours and kept apart from the platform's**,
So that **nobody mistakes one for the other and I can see why a stage failed**.

## Benefit Linkage

**Metric moved:** Metric 5 (tenants use the configurability); Metric 2 (the diagram matches what actually runs)
**How:** The view is where a lead checks what really applies; added checks that run but cannot be seen would be an unlabelled layer.

## Architecture Constraints

- The view reads the one resolved object of the page (`addedChecks`, `rejections`, `hash`, `state`, from gac-s18c's resolver fields); it merges with, and never writes into, the platform list: `governance/check-list.json` and `gates-picture` are unchanged, and no platform entry is hidden or replaced.
- Placement: a block `Your organisation's checks` in the settings block of the gates view (`buildSettingsView`, `src/web-ui/modules/gates-settings.js`) after the settings table, in a new module `src/web-ui/modules/gates-org-checks.js`. No new route.
- Design system: `DESIGN.md` including its 768px rule; tokens only; each row marked with the words `organisation's check` (text, not colour alone); server-rendered through the existing shell. `hasDesignSystemTrack: true`.
- MC-SEC-01: names, text, messages and rejection values go through `escHtml` and appear only as text.
- Layout criterion classified at definition of ready as an automated visual test (geometry at 320, 767, 768 and 1024 px) as for gac-s19, in a new Playwright spec added to the capability matrix.

## Dependencies

- **Upstream:** gac-s18c (resolver fields), gac-s10c4a and gac-s10c4b (the settings block and its spec seam).
- **Downstream:** None.

## Acceptance Criteria

**AC1:** Given state `file` and added checks, When the view is opened, Then a block headed `Your organisation's checks` lists each with its name, stage, check type in words, the text it looks for, its mode (`warn` or `block`) and message, each row carrying the words `organisation's check`, and the block says the file's hash in force.

**AC2:** Given state `file` with no added checks (including a version 1 file), When the view is opened, Then the block says `Your organisation has added no checks.`

**AC3:** Given any other state (no file, no repository, unreadable, malformed, test mode), When the view is opened, Then no such block appears (the settings block already says the file is not in force).

**AC4:** Given rejected entries of `addedChecks`, When the view is opened, Then each is listed under `Rejected entries` with its setting, the value given and its reason, and the block says the rest of the file applies.

**AC5:** Given an added check with a name that looks like a platform check or hostile text in any field, When the view is opened, Then it appears only as escaped text, in the organisation's block, and no platform gate or check entry changes.

**AC6:** Given two organisations, When each opens the view, Then each sees only its own added checks.

**AC7:** Given widths of 320, 767, 768 and 1024 pixels, When the block is shown with ten long entries, Then no row overflows the container and the layout follows `DESIGN.md` (stacked below 768 pixels, a table at and above it).

**AC8:** Given the view with and without added checks, When the platform parts are compared, Then the diagram, the stage list and the check list are byte for byte the same.

## Out of Scope

- Declared continuous integration checks (gac-s13); recorded results lists (gac-s20, where an `org-check:` row is shown with the same words, a one line amendment to that story when it is built).
- Editing (gac-s11).

## NFRs

- **Performance:** None identified.
- **Security:** escaped; tenant isolation tested.
- **Accessibility:** WCAG 2.1 AA; the label is text.
- **Audit:** the hash in force is shown.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable

## Definition of Ready Pre-check

- [x] ACs are testable without ambiguity
- [x] Out of scope is declared (not "N/A")
- [x] Benefit linkage is written (not a technical dependency description)
- [x] Complexity rated
- [x] No dependency on an incomplete upstream story
- [x] NFRs identified (or explicitly "None")
- [x] Human oversight level confirmed from parent epic
