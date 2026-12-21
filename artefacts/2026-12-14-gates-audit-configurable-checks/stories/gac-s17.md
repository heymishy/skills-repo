**Superseded 2026-12-21 by gac-s17a and gac-s17b** (owner decision of 2026-12-21: refresh against what is built; the story was re-read against master and split because it was too large to build in one sitting; see `reference/gac-s5-s17-owner-confirmations.md`). The text below is the 2026-12-16 version, kept for the record.

## Story: Show the status of command-line work and record its check results

**Story ID:** gac-s17
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e2-see-what-was-applied.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **see the status view for work I ran from the command line in my own repository**,
So that **I can verify what governed it, without having used the web interface**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 4 (people open the view and come back)
**How:** It puts the sceptic's own work on the diagram, with only what was actually recorded.

## Architecture Constraints

- ADR-013 (architecture decision record 13): the command line records results through the same shared governance package entry point as the web interface.
- ADR-003 (schema first): any new field in the pipeline state file is added to its schema first.
- ADR-002: a passed stage is shown from its evidence field or recorded result, never inferred from the stage name alone.
- Repository content is untrusted input and is sanitised (MC-SEC-01).
- Design system: follows `DESIGN.md`; the story sets `hasDesignSystemTrack: true`.

## Dependencies

- **Upstream:** gac-s4, gac-s5
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given rule checks are run from the command line for a stage, When they finish, Then each check's name, result ("not run" where it did not run), time and rule version are saved in the repository.

**AC2:** Given a connected repository with a pipeline state file, When the person opens the list of work, Then each feature or story in it is listed and can be opened on the status view.

**AC3:** Given a passed stage with no recorded check results, When it is shown, Then it reads "passed, checks not recorded".

**AC4:** Given a state file that is missing, malformed or from an unknown schema version, When the list is opened, Then the view says it could not be read and shows no status as passed.

**AC5:** Given a person from another tenant, When they request this repository's work, Then they receive nothing about it.

**AC6:** Given saving a result fails on the command line, When the check finishes, Then the command says the result was not recorded and its pass or fail verdict is unchanged.

## Out of Scope

- Back-filling results for stages run before this story.
- Changing what any check tests.
- Repositories that are not connected to the web interface.

## NFRs

- **Performance:** The list opens in under 2 seconds on staging for up to 100 stories.
- **Security:** Tenant isolation is tested; repository text is sanitised.
- **Accessibility:** WCAG 2.1 AA.
- **Audit:** Each recorded result carries time and actor.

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
