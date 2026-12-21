**Superseded 2026-12-22 by gac-s11a (check a proposed change to the rule file before opening a pull request) and gac-s11b (show proposed changes and who approved them, read from GitHub). Reason: the owner decided on 2026-12-21 that approval is a pull request on the organisation's own repository, with no approval system on the platform's side (decisions.md). Acceptance criteria 1, 3, 4 and 7 of this text described a platform approval flow and no longer apply; criteria 2, 5 and 6 are carried by gac-s11a; the audit need is carried by GitHub's own record plus the hash recorded with every result. The text below is kept for history only and is not to be built.**

## Story: Edit a code-rule threshold with a named approver

**Story ID:** gac-s11
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **raise a threshold or add a check, and have it take effect only when my organisation's approver signs off**,
So that **our stricter rules apply with a clear record of who agreed**.

## Benefit Linkage

**Metric moved:** Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** This is the first path by which a tenant edit takes effect.

## Architecture Constraints

- Design system: follows `DESIGN.md` including its 768px rule; the story sets `hasDesignSystemTrack: true`. Server-rendered through `renderShellWithNav`.
- MC-SEC-01 (mandatory security constraint): no user or tenant supplied text reaches the page unsanitised.
- ADR-013 (architecture decision record 13): rules are read and applied only in the shared governance package (`src/enforcement/`); no surface reimplements them.
- Reuses the existing sign-off route and named-approver pattern (ADR-006).
- Product constraint 2.

## Dependencies

- **Upstream:** gac-s10c1a, gac-s10c1b, gac-s10c2, gac-s10c3a, gac-s10c3b, gac-s10c4a, gac-s18 (for added checks, AC6), gac-s6, gac-s3. AC6 (added checks) also depends on the version 2 rule file format decision (gac-s18-spike, not yet created), because version 1 of the format has no way to describe a check.
- **Downstream:** gac-s12

## Acceptance Criteria

**AC1:** Given a proposed raise, When it is submitted, Then it shows as proposed and is not applied until the approver signs off.

**AC2:** Given a proposed value below the floor, When it is submitted, Then it is refused with the floor stated.

**AC3:** Given approval, When the change is applied, Then a new versioned rule file is written to the tenant repository and the record names the approver.

**AC4:** Given a person who is not the approver, When they try to approve, Then it is refused.

**AC5:** Given a warns-only check, When the tenant's approver switches it to blocking, Then it blocks for that tenant only and cannot be switched back after the platform switches it for everyone.

**AC6:** Given an added check is proposed, When the approver approves it, Then it is written to the rule file and runs from the next stage confirmation, and before approval it does not run.

**AC7:** Given the named approver is also the person who proposed the change, When they approve it, Then it takes effect and both the record and the view show "approved by the person who proposed it".

## Out of Scope

- Editing AI criteria (gac-s12).
- Approval by email or chat.

## NFRs

- **Performance:** None identified.
- **Security:** Only the named approver can approve; credentials stay server side.
- **Accessibility:** WCAG 2.1 AA.
- **Audit:** Proposal, approval and application are each recorded.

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
