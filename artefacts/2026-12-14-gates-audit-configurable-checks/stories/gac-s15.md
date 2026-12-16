## Story: Decide and build how read-only access is granted and withdrawn

**Story ID:** gac-s15
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e5-share-outside.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **platform owner**,
I want to **give a named outsider read-only access to one organisation's rules view and take it away again**,
So that **a sceptic can look without being able to see anything else**.

## Benefit Linkage

**Metric moved:** Metric 4 (people open the view and come back); Tier 3 metric (no exposure through the read-only view)
**How:** It is the control that makes the read-only route safe to open.

## Architecture Constraints

- MC-SEC-01 (mandatory security constraint): no user or tenant supplied text reaches the page unsanitised.
- The access design (sign-in, signed link or other) is agreed and recorded in `decisions.md` before coding starts.
- Product constraint 12 for any signing secret.

## Dependencies

- **Upstream:** gac-s2, gac-s5
- **Downstream:** gac-s16

## Acceptance Criteria

**AC1:** Given an organisation's approver grants access, When the grant is made, Then it applies to that organisation only, has an end date and is recorded.

**AC2:** Given a withdrawn or expired grant, When it is used, Then nothing is shown.

**AC3:** Given a tampered or guessed grant, When it is used, Then nothing is shown and the attempt is recorded.

## Out of Scope

- The read-only screen itself (gac-s16).
- Access to any piece of work.

## NFRs

- **Performance:** None identified.
- **Security:** No tenant identifiable from a refused request.
- **Accessibility:** WCAG 2.1 AA.
- **Audit:** Grants, withdrawals and refusals are recorded.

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
