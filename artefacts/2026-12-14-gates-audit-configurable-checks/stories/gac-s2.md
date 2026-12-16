## Story: Draw the outer and inner loop diagram from the check list

**Story ID:** gac-s2
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e1-see-the-real-process.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **open one picture of the whole process from the main navigation, showing which gates are code rules and which are AI verdicts**,
So that **I can see how the governing rules work without reading files**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 3 (a person who did not build it can understand the view); Metric 4 (people open the view and come back)
**How:** This is the view that the five-question test and the audit are run against.

## Architecture Constraints

- Design system: follows `DESIGN.md` including its 768px rule; the story sets `hasDesignSystemTrack: true`. Server-rendered through `renderShellWithNav`.
- MC-SEC-01 (mandatory security constraint): no user or tenant supplied text reaches the page unsanitised.
- MC-A11Y-01 and MC-A11Y-02: keyboard reachable; colour is never the only signal.
- ADR-026 (reuse the diagram renderer) is relaxed for this feature; the story adds that note to the guardrails file.
- A renderer-neutral description of the picture is built first, then drawn.
- Approved mock-up: `reference/mockup-gates-map/chosen-v1.html`; fallback is option D.

## Dependencies

- **Upstream:** gac-s1. The Metric 3 baseline (five questions on today's sources, three people) is taken before this is shown to anyone.
- **Downstream:** gac-s3, gac-s5, gac-s15

## Acceptance Criteria

**AC1:** Given a signed-in person, When they choose the entry in the main navigation, Then the outer loop with the inner loop inside it is shown, with each gate labelled "Rule" or "AI verdict" and given a different shape.

**AC2:** Given the diagram, When a required order is not enforced by code, Then it is drawn as the dashed usual order and never as a solid requirement line.

**AC3:** Given a screen narrower than 1,100px, When the view loads, Then the same stages and gates show as a vertical track with no sideways page scrolling at 390px.

**AC4:** Given keyboard or screen reader use, When the person moves through the view, Then every gate is reached in pipeline order and the content is also available as an ordered list of stages.

**AC5:** Given the view is opened, When the page is served, Then one page-view event for this view is captured through the existing server-side analytics module.

**AC6:** Given a stage with more than 8 checks, When the diagram first loads, Then it shows a count, and opening it lists each check by name with its kind, and closing it returns to the count.

**AC7:** Given the steps with no gate (Release, Measure and learn, Branch and plan, Build, Verify), When the diagram is shown, Then each appears as a box marked "no code gate" or "no enforced gate" and none is drawn as a gate.

**AC8:** Given the page-view event, When it is captured, Then it carries the signed-in person's identifier so distinct people and returns can be counted.

## Out of Scope

- The gate detail panel (gac-s3).
- Status of any piece of work (gac-s5).

## NFRs

- **Performance:** Diagram appears in under 2 seconds for up to 100 checks on staging.
- **Security:** Signed-in only; no other tenant's data.
- **Accessibility:** WCAG 2.1 AA.
- **Audit:** Page views captured for Metric 4.

## Complexity Rating

**Rating:** 3
**Scope stability:** Unstable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
