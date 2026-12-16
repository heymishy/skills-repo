## Story: List every gate and check in one language-neutral file

**Story ID:** gac-s1
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e1-see-the-real-process.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **have every gate and check written down in one machine-readable list that names where each comes from**,
So that **the view shows the real set and can say which checks have no evaluation**.

## Benefit Linkage

**Metric moved:** Metric 1 (checks shown with a current evaluation); Metric 2 (the diagram matches what actually runs)
**How:** The list is the denominator for coverage and the single input to the diagram.

## Architecture Constraints

- ADR-013 (architecture decision record 13): rules are read and applied only in the shared governance package (`src/enforcement/`); no surface reimplements them.
- ADR-003 (schema first): the list has a defined schema before anything reads it.
- Language-neutral data file, so a checker in another language can read it later.

## Dependencies

- **Upstream:** None
- **Downstream:** gac-s2, gac-s3, gac-s7

## Acceptance Criteria

**AC1:** Given `.github/governance-gates.yml`, `src/enforcement/gate-map.js`, each `skills/*/EVAL.md` and the review categories and hard blocks in the `skills/*/SKILL.md` files, When the check script runs, Then every gate, gated stage, rubric dimension, review category and hard block in them appears in the list with its source file and line, and the script fails naming any that is missing.

**AC2:** Given an entry in the list, When it is read, Then it states its kind (code rule or model-judged), its stage, its source, and whether it is enforced in the command line, the web interface, both or neither.

**AC3:** Given a gate defined in the sources with no proven place in the stage order, When the list is read, Then that gate is marked as having no proven position.

**AC4:** Given the Definition of ready hard blocks in the skill and the checks in the validator code, When the list is read, Then each hard block states whether a code check covers it.

**AC5:** Given a check inside a skill that is written only as prose and cannot be found by the script, When it is added to the list by hand, Then the entry names the source file and line, is marked "entered by hand", and the script fails if that line no longer contains the quoted text.

**AC6:** Given a skill whose prose has not yet been read through for checks, When the coverage count is produced, Then that skill is reported as "not yet audited" and the view does not describe the list as complete.

**AC7:** Given an entry in the list, When it is read, Then it states whether CI (continuous integration) enforces it, and if so names the workflow that runs it.

## Out of Scope

- Drawing anything (gac-s2).
- Tenant CI checks and tenant overrides (epic 4).

## NFRs

- **Performance:** The check script finishes in under 30 seconds.
- **Security:** The list holds no credentials or tenant data.
- **Accessibility:** Not applicable: no screen.
- **Audit:** None identified.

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
