**Superseded 2026-12-18 by gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10b2a, gac-s10b2b, gac-s10c1a, gac-s10c1b, gac-s10c2, gac-s10c3, gac-s10c4a, gac-s10c4b, gac-s18 and gac-s19 (owner-approved split, revised after review runs 2 and 3; see decisions.md and reference/tenant-rules-format.md).**

## Story: Read an organisation's rule files on every surface and enforce the minimum

**Story ID:** gac-s10
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **keep my organisation's stricter settings in my own repository and have every surface apply them**,
So that **our rules are ours to read and can never fall below the platform minimum**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It creates the configured state that the view shows.

## Architecture Constraints

- ADR-013 (architecture decision record 13): rules are read and applied only in the shared governance package (`src/enforcement/`); no surface reimplements them.
- ADR-012: vendor-specific access (GitHub) sits behind an adapter.
- Injectable adapter rule (CLAUDE.md D37): an unwired stub throws, the production wiring is its own task, and a test asserts the wired behaviour.
- Product constraints 2 and 5: floors cannot be weakened; files are versioned and hashed.
- Path and input validation on anything read from the repository.
- Uses the existing product repository connection; if it cannot read the rule files this story stops and raises it, without building a second connection.

## Dependencies

- **Upstream:** gac-s1
- **Downstream:** gac-s11, gac-s12, gac-s13

## Acceptance Criteria

**AC1:** Given a tenant rule file that raises a threshold, When a check runs on any surface, Then the raised value is applied and the view shows default and tenant values.

**AC2:** Given a rule file value below the platform floor, When it is read, Then it is rejected, the floor is applied and the rejection is recorded and shown.

**AC3:** Given a malformed rule file, When it is read, Then the platform defaults apply and the view says the file could not be read.

**AC4:** Given no rule file, When the view is opened, Then it says the platform defaults apply.

**AC5:** Given two tenants, When each opens the view, Then each sees only its own settings.

**AC6:** Given a tenant rule file that adds a check, When a stage is confirmed, Then the added check runs with the platform checks and appears in the view labelled as the tenant's.

**AC7:** Given an organisation with no connected repository, When the view is opened, Then it shows the platform defaults and a link to the existing product repository connection.

**AC8:** Given a tenant's own rule file, When it is opened from a gate, Then its text is shown inside the view as plain text with its version, only to that tenant's people and those it has granted access.

## Out of Scope

- Editing rule files from the web interface (gac-s11, gac-s12).
- CI checks (gac-s13).

## NFRs

- **Performance:** Files are cached for up to 5 minutes with a refresh button.
- **Security:** Tenant isolation tested; content sanitised.
- **Accessibility:** Notices are readable by a screen reader.
- **Audit:** Each applied version's hash is recorded with results.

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
