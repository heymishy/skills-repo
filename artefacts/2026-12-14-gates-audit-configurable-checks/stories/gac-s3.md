## Story: Select a gate to see what it tests and where its rule lives

**Story ID:** gac-s3
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e1-see-the-real-process.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **select any gate, or open a link to one, and see what it tests, its settings, its reliability status and its rule file**,
So that **I can check a claim about a gate myself**.

## Benefit Linkage

**Metric moved:** Metric 3 (a person who did not build it can understand the view); Metric 4 (people open the view and come back)
**How:** Four of the five test questions are answered in this panel.

## Architecture Constraints

- Design system: follows `DESIGN.md` including its 768px rule; the story sets `hasDesignSystemTrack: true`. Server-rendered through `renderShellWithNav`.
- MC-SEC-01 (mandatory security constraint): no user or tenant supplied text reaches the page unsanitised.
- MC-A11Y-01 and MC-A11Y-02: keyboard reachable; colour is never the only signal.
- ADR-013 (architecture decision record 13): rules are read and applied only in the shared governance package (`src/enforcement/`); no surface reimplements them.

## Dependencies

- **Upstream:** gac-s2
- **Downstream:** gac-s11, gac-s12

## Acceptance Criteria

**AC1:** Given the diagram, When a gate is selected, Then a panel shows what it tests, the platform default, a reliability status (with date, or "not measured") and a link to its rule file.

**AC2:** Given a link that names a gate, When a signed-in person opens it, Then the view opens with that gate selected.

**AC3:** Given a link naming a gate that does not exist, When it is opened, Then the view loads with nothing selected and says the gate was not found.

**AC4:** Given an open panel, When the person presses Escape, Then it closes and focus returns to the gate.

**AC5:** Given an old experiment result exists for a check, When the panel shows it, Then it is labelled as old and not current, with its model and date.

**AC6:** Given a gate result shown to a signed-in person in the web interface, When they look at it, Then it offers a link that opens this view with that gate selected.

**AC7:** Given a person who cannot read the repository a rule file is in, When they open the rule file from a gate, Then its text is shown inside the view as plain text with its version, and a tenant's own file is shown only to that tenant's people and those it has granted access.

## Out of Scope

- Editing any setting (epic 4).
- New evaluation runs (gac-s8).

## NFRs

- **Performance:** Panel appears with the diagram or within 1 second of selection.
- **Security:** Platform rule and skill text is readable by every signed-in person (and anyone granted read-only access); tenant files only by that tenant and its grants; only listed rule files can be opened, never an arbitrary path.
- **Accessibility:** WCAG 2.1 AA.
- **Audit:** None identified.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
