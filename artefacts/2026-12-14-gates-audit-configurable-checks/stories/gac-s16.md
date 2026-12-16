## Story: Show the rules view read-only to someone without an account

**Story ID:** gac-s16
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e5-share-outside.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **open the rules view from the access I was given, without creating an account**,
So that **I can check the rules before deciding whether to trust the platform**.

## Benefit Linkage

**Metric moved:** Metric 3 (a person who did not build it can understand the view); Metric 4 (people open the view and come back); Tier 3 metric (no exposure through the read-only view)
**How:** It reaches the persona who will not sign up first.

## Architecture Constraints

- Design system: follows `DESIGN.md` including its 768px rule; the story sets `hasDesignSystemTrack: true`. Server-rendered through `renderShellWithNav`.
- MC-SEC-01 (mandatory security constraint): no user or tenant supplied text reaches the page unsanitised.
- MC-A11Y-01 and MC-A11Y-02: keyboard reachable; colour is never the only signal.
- Uses the existing public route pattern; no write action exists on it.

## Dependencies

- **Upstream:** gac-s15, gac-s3
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given a valid grant, When the link is opened, Then the diagram and gate panels for that organisation show with no edit or status controls.

**AC2:** Given no grant or another organisation's grant, When the view is requested, Then nothing of the organisation is shown, repeated 20 times in the isolation test.

**AC3:** Given a read-only visit, When the page is served, Then it is counted separately from signed-in views.

**AC4:** Given a valid grant, When the view is shown, Then it includes that organisation's configured settings and check reliability, and no result of any piece of work.

## Out of Scope

- Status of any piece of work.
- Editing or approving.

## NFRs

- **Performance:** Loads in under 2 seconds on staging.
- **Security:** Read only; tenant isolation tested.
- **Accessibility:** WCAG 2.1 AA.
- **Audit:** Visits are counted.

## Complexity Rating

**Rating:** 2
**Scope stability:** Unstable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
