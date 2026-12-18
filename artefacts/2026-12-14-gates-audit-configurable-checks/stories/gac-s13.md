## Story: Declare an organisation's CI checks and show them on the diagram

**Story ID:** gac-s13
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **list the checks our own CI runs and see them on the picture**,
So that **the view covers what guards our code, not only the platform's gates**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability)
**How:** It adds the third layer of checks.

## Architecture Constraints

- ADR-013 (architecture decision record 13): rules are read and applied only in the shared governance package (`src/enforcement/`); no surface reimplements them.
- Declared entries live in the tenant rule file.
- Uses only what a proven connection supports: a declared check is labelled "declared".
- Design system: follows `DESIGN.md` including its 768px rule; the story sets `hasDesignSystemTrack: true`. Server-rendered through `renderShellWithNav`.

## Dependencies

- **Upstream:** gac-s10c4a and gac-s10c4b (the gates view it adds to; the rule file stories through them), gac-s2. ACs 1 and 4 (declared CI checks in a tenant rule file) also depend on the version 2 rule file format decision (gac-s18-spike, not yet created): version 1 of the format has no key for declared checks and the reader ignores unknown keys and rejects any `schemaVersion` other than 1.
- **Downstream:** gac-s14

## Acceptance Criteria

**AC1:** Given a tenant rule file listing CI checks, When the view is opened, Then they appear labelled "declared".

**AC2:** Given no declared checks, When the view is opened, Then it says none are declared.

**AC3:** Given a declared check with no stated position, When it is shown, Then it is not attached to a stage by a drawn line.

**AC4:** Given a declared CI check, When it is read, Then it has a name, the workflow file and job name it refers to, and optionally the stage it guards.

## Out of Scope

- Reading the CI configuration (gac-s14).
- CI platforms other than GitHub being read.

## NFRs

- **Performance:** None identified.
- **Security:** Content sanitised.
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
