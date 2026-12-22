## Story: Show the checks an organisation has added in the gates view, labelled as the organisation's and apart from the platform's

**Defined 2026-12-22. Fourth of five stories that replace gac-s18. Reviewed in `review/gac-s18d-review-1.md` (runs 1 and 2, 2026-12-22, which changed the story as listed there). Test plan, verification script and an unsigned definition of ready written 2026-12-22.**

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

- The view reads the one resolved object of the page (`state`, `addedChecks`, `rejections`, `hash`, `schemaVersion`; `addedChecks` is carried by the resolver after gac-s18c); it merges with, and never writes into, the platform list: `governance/check-list.json` and `gates-picture` are unchanged, and no platform entry is hidden or replaced. ADR-013: the view displays what the reader returned and interprets nothing.
- Placement: a block `Your organisation's checks` in the settings block of the gates view (`buildSettingsView`, `src/web-ui/modules/gates-settings.js`) after the settings table and before the note, in a new module `src/web-ui/modules/gates-org-checks.js`. No new route.
- The rows come from the shared row display `src/web-ui/modules/gates-check-rows.js` (built by gac-s11a, so every setting, given value, name, text and message is escaped, an empty `message` is shown like `null`, and a rejection's `setting` is cut and escaped). This story passes the option that adds the words `organisation's check` to each row.
- The existing list `Rejected` of the settings block (`renderRejections`) lists every rejection the reader returns. Rejections whose setting starts with `addedChecks` belong to this block, so `renderRejections` is amended to leave them out and they are shown once, under `Rejected entries` here. Rejections of every other setting, and those of `ciChecks` (gac-s13 will take those), stay in the existing list unchanged.
- The name is shown as the id the results record, `org-check:<name>` (built with `buildOrgCheckId` of `src/enforcement/added-checks.js`; a name that cannot build one is shown as escaped text without the prefix and does not stop the page).
- Design system: `DESIGN.md` including its 768px rule; tokens only; each row marked with the words `organisation's check` (text, not colour alone); server-rendered through the existing shell. `hasDesignSystemTrack: true`.
- MC-SEC-01: names, text, messages and rejection values go through `escHtml` and appear only as text.
- Layout criterion classified at definition of ready as an automated visual test (geometry at 320, 767, 768 and 1024 px) as for gac-s19, in a new Playwright spec added to `tests/e2e/capability-matrix.json`.

## Dependencies

- **Upstream:** gac-s18c (the resolver carries `addedChecks` in every state), gac-s11a (the shared row display), gac-s10c4a and gac-s10c4b (the settings block and its spec seam). All three must be merged first.
- **Downstream:** None.

## Acceptance Criteria

**AC1:** Given state `file` and added checks, When the view is opened, Then a block headed `Your organisation's checks` lists each with its id (`org-check:<name>`), stage, check type in words, the text it looks for, its mode (`warn` or `block`) and message (`no message` when there is none or it is empty), each row carrying the words `organisation's check`, and the block says the hash of the file in force (`hash` of the resolved object) and that these checks are judged when a stage is confirmed on the web, followed by the fixed sentence `A check marked "not judged" did not run when the stage was confirmed, and it does not block, even if its mode is block.`.

**AC2:** Given state `file` with no added checks (including a version 1 file), When the view is opened, Then the block says `Your organisation has added no checks.`

**AC3:** Given any other state (no file, no repository, unreadable, malformed, test mode, or no resolver answer), When the view is opened, Then no such block appears (the settings block already says the file is not in force).

**AC4:** Given rejected entries (rejections whose setting starts with `addedChecks`), When the view is opened, Then each is listed under `Rejected entries` in this block with its setting, the value given and its reason, the block says the rest of the file applies, and none of them also appears in the settings block's own `Rejected` list, while rejections of other settings still appear there.

**AC5:** Given an added check with a name that looks like a platform check, or hostile text in any field (name, text, message, a rejection's setting or value), When the view is opened, Then it appears only as escaped text, in the organisation's block, and no platform gate or check entry changes.

**AC6:** Given two organisations, When each opens the view, Then each sees only its own added checks.

**AC7:** Given widths of 320, 767, 768 and 1024 pixels, When the block is shown with ten long entries, Then no row overflows the container and the layout follows `DESIGN.md` (stacked at 768 pixels and below, a table above 768 pixels, as the built settings block does).

**AC8:** Given the gates view with and without added checks, When the platform parts are compared, Then the diagram, the stage list and the check list (everything `renderGatesBody` produces outside the settings block) are byte for byte the same, and so is the settings block outside the new block and the filtered rejection list.

## Out of Scope

- Declared continuous integration checks (gac-s13); recorded results lists (gac-s20, where an `org-check:` row is shown with the same words, a one line amendment to that story when it is built).
- Editing (gac-s11a and gac-s11b show proposals and approvals).

## NFRs

- **Performance:** None identified (pure rendering of an object already in memory).
- **Security:** escaped; tenant isolation tested.
- **Accessibility:** WCAG 2.1 AA; the label is text, each table has header cells with `scope`.
- **Audit:** the hash in force is shown.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable

## Definition of Ready Pre-check

- [x] ACs are testable without ambiguity
- [x] Out of scope is declared (not "N/A")
- [x] Benefit linkage is written (not a technical dependency description)
- [x] Complexity rated
- [ ] No dependency on an incomplete upstream story (gac-s18c and gac-s11a must be merged first)
- [x] NFRs identified (or explicitly "None")
- [x] Human oversight level confirmed from parent epic
