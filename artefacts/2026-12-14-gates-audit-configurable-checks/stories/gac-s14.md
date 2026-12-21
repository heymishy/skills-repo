**Updated 2026-12-22 for the owner's decisions of 2026-12-21 (reuse the connected repository access; compare the job identifier, per `spikes/gac-s18-spike.md` open question 5). Stays at definition: not reviewed again, no test plan.**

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

**Metric moved:** Metric 2 (the diagram matches what actually runs); Tier 3 metric (no tenant CI credential outside the secrets store; met by storing none)
**How:** It closes the gap between declared and real checks.

## Architecture Constraints

- ADR-012: vendor-specific access (GitHub) sits behind an adapter.
- Injectable adapter rule (CLAUDE.md D37): an unwired stub throws, the production wiring is its own task, and a test asserts the wired behaviour.
- Credential (owner decision of 2026-12-21, `decisions.md`): reuse the access the rule file reader already uses for the product's connected repository (the signed-in person's own token through the repository path adapter, ADR-020). No new secret, no stored tenant credential and no new setup. It can see only what that access can see; a private repository and an organisation approval or single sign-on restriction are untested and the view says so when a read is refused. This replaces the earlier plan of a per-tenant credential in the secrets store (product constraint 12 is met because nothing new is stored).
- At most one read per tenant every 15 minutes.

## Dependencies

- **Upstream:** gac-s13 (and through it gac-s18a, the reader of the declared `ciChecks`). The credential decision is made: reuse the connected repository access (see Architecture Constraints).
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given a connected repository, When the CI configuration is read, Then the unit compared is a workflow job, matched on the workflow file (exact, case sensitive) and the job identifier (the key under `jobs:` in the workflow file, not its display name; a matrix job is matched on the identifier and the expanded suffix is ignored), and each declared job that is missing and each found job not declared is flagged; the declared entries are read from the interpreted `ciChecks` (gac-s18a), never from the raw file text.

**AC2:** Given GitHub cannot be reached, When the view is opened, Then the last read is shown with its age and a notice.

**AC3:** Given a person's token is used for the read, When the repository, logs, build and page output are scanned, Then the token appears in none of them and nothing is stored.

**AC4:** Given a read happened less than 15 minutes ago, When the view is opened, Then no new call is made to GitHub.

## Out of Scope

- Changing a tenant's CI configuration.
- Platforms other than GitHub.

## NFRs

- **Performance:** No page waits on a live GitHub call.
- **Security:** The person's own token, never stored or logged; least access needed (read only).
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
