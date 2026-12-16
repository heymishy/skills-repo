## Story: Read CI checks from GitHub and flag differences from what was declared

**Story ID:** gac-s14
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **see where what we declared differs from what our CI configuration actually runs**,
So that **I do not have to trust the declaration**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Tier 3 metric (no tenant CI credential outside the secrets store)
**How:** It closes the gap between declared and real checks.

## Architecture Constraints

- ADR-012: vendor-specific access (GitHub) sits behind an adapter.
- Injectable adapter rule (CLAUDE.md D37): an unwired stub throws, the production wiring is its own task, and a test asserts the wired behaviour.
- Product constraint 12: a per-tenant credential held in the secrets store; its design is agreed and recorded in `decisions.md` before coding starts.
- At most one read per tenant every 15 minutes.

## Dependencies

- **Upstream:** gac-s13. The credential design decision.
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given a connected repository, When the CI configuration is read, Then the unit compared is a workflow job, matched on workflow file and job name, and each declared job that is missing and each found job not declared is flagged.

**AC2:** Given GitHub cannot be reached, When the view is opened, Then the last read is shown with its age and a notice.

**AC3:** Given a credential is stored, When the repository, logs, build and page output are scanned, Then the credential appears in none of them.

**AC4:** Given a read happened less than 15 minutes ago, When the view is opened, Then no new call is made to GitHub.

## Out of Scope

- Changing a tenant's CI configuration.
- Platforms other than GitHub.

## NFRs

- **Performance:** No page waits on a live GitHub call.
- **Security:** Credential only in the secrets store; least access needed.
- **Accessibility:** Notices readable by a screen reader.
- **Audit:** Each read is recorded without the credential.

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
