## Story: Declare an organisation's CI checks and show them in the gates view

**Redefined 2026-12-22 on the `ciChecks` key of the owner-accepted version 2 format (`spikes/gac-s18-spike.md`, decision of 2026-12-21). It replaces the draft that waited on the format decision. Two changes of reading are put to the owner as questions: "on the diagram" is read as in the gates view's stage list and a separate group, with no new line drawn into the hand-laid diagram; and the story no longer reads the file itself (gac-s18a does).**

**Story ID:** gac-s13
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **list the checks our own CI runs in the rule file and see them in the gates view, plainly marked as declared**,
So that **the view covers what guards our code and not only the platform's gates, without claiming the platform checked them**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability)
**How:** It adds the third layer of checks (the organisation's own CI), honestly labelled; gac-s14 later compares the declaration with what GitHub reports.

## Architecture Constraints

- ADR-013 (architecture decision record 13): the file is read only by `interpretTenantRules` (gac-s18a); this story reads the returned `ciChecks` and adds no interpretation. Declared entries are declared only: nothing runs them, fetches the workflow, or judges them (spike Option C).
- Uses only what a proven connection supports: every entry is labelled `declared`, and the text says the platform did not run or check it. No pass, fail, tick or colour is used for a declared check.
- Placement: a block `Declared by your organisation` in the settings block of the gates view after the organisation's added checks block (gac-s18d, if built; otherwise after the settings table), in a new module `src/web-ui/modules/gates-declared-ci.js`; and a line `Declared guard: <name>` under the stage named by `guards` in the stage list. The diagram drawing (`gates-svg.js`) and the platform list (`governance/check-list.json`) are not edited.
- Design system: `DESIGN.md` including its 768px rule, tokens only, server-rendered through the existing shell; `hasDesignSystemTrack: true`. Layout criterion classified at definition of ready as an automated visual test.
- MC-SEC-01 (mandatory security constraint): every value from the file goes through `escHtml`.
- Tenant isolation: only the signed-in person's organisation's entries.

## Dependencies

- **Upstream:** gac-s18a (reads `ciChecks`, version 2), gac-s18c AC1 (the resolver carries `ciChecks`), gac-s10c4a and gac-s10c4b (the settings block and spec seam), gac-s2.
- **Downstream:** gac-s14.
- **Merge first:** gac-s18a and gac-s18c.

## Acceptance Criteria

**AC1:** Given a version 2 file that declares CI checks, When the gates view is opened, Then a block `Declared by your organisation` lists each with its name, workflow file, job identifier and description (when given), each marked with the word `declared`, and says `These are declared in your organisation's rule file. The platform did not run or check them.`

**AC2:** Given state `file` or `no-file` with no declared checks (no `ciChecks`, an empty list, or a version 1 file that holds the key), When the view is opened, Then the block says `No continuous integration checks are declared.`

**AC3:** Given a declared check with a `guards` stage, When the view is opened, Then its name appears under that stage in the stage list as `Declared guard: <name>`; and Given one with no `guards`, Then it appears only in the block and is not attached to any stage.

**AC4:** Given declared entries that are rejected (the rules of gac-s18a AC6: unknown key, wrong type, a workflow file outside `.github/workflows/`, a repeated pair of file and job, more than 20), When the view is opened, Then each is listed under `Rejected entries` with its setting, the value given and the reason, and the block says the rest of the file applies.

**AC5:** Given any state other than `file` and `no-file` (no repository, unreadable, malformed, test mode), When the view is opened, Then no declared block appears and no `Declared guard` line appears.

**AC6:** Given hostile text in any declared field, When the view is opened, Then it appears only as escaped text and no platform gate, check or stage line changes.

**AC7:** Given two organisations, When each opens the view, Then each sees only its own declared checks.

**AC8:** Given the view with and without declared checks, When the platform parts are compared, Then the diagram, the check list and the stage lines other than `Declared guard` lines are byte for byte the same.

**AC9:** Given widths of 320, 767, 768 and 1024 pixels with twenty long entries, When the block is shown, Then no row overflows the container and the layout follows `DESIGN.md` (stacked below 768 pixels, a table at and above it).

**AC10:** Given any declared check, When the view is shown, Then nothing in the markup or text says it passed, failed, is verified, or runs on the platform, and the word `declared` appears on every row.

## Out of Scope

- Reading the file (gac-s18a); the organisation's added checks (gac-s18b to gac-s18d); reading the CI configuration from GitHub and flagging differences (gac-s14).
- CI platforms other than GitHub.
- Drawing a new line in the diagram (question 1 in the report).
- Editing the declaration (gac-s11).

## NFRs

- **Performance:** None identified (no new read).
- **Security:** escaped; tenant isolation tested; no value logged.
- **Accessibility:** WCAG 2.1 AA; the label is text, not colour alone.
- **Audit:** None identified.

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
