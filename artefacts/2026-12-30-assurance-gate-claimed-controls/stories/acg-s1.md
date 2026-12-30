## Story: The README describes what the assurance gate does today

**Story ID:** acg-s1
**Epic reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/epics/acg-e1.md`
**Discovery reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/benefit-metric.md`

## User Story

As a **tech lead or risk reviewer deciding whether to adopt the platform**,
I want to **read assurance claims that match what CI actually does**,
So that **I can rely on the README without checking the workflows myself**.

## Benefit Linkage

**Metric moved:** M2: README assurance statements that are untrue
**How:** Corrects the four untrue statements found.

## Architecture Constraints

- None identified that constrains a documentation change — checked against `.github/architecture-guardrails.md`.

## Dependencies

- **Upstream:** None
- **Downstream:** acg-s2, acg-s6

## Acceptance Criteria

**AC1:** Given the README's control table and standards section, When a reader reaches instruction hash verification, scope immutability and `POLICY.md` floors, Then each is described as not yet enforced in CI, with a pointer to this feature.

**AC2:** Given every README statement about the assurance gate, When it is compared with `.github/workflows/assurance-gate.yml` and `.github/scripts/run-assurance-gate.js`, Then none claims a check or a block that those files do not implement, including that the H1 to H9 readiness step reports and cannot fail the job.

**AC3:** Given the README's statements about where traces are stored, When compared with the trace commit workflow, Then they name the `traces` branch.

## Out of Scope

- Changing any workflow or script.
- Auditing README statements unrelated to the assurance gate and traces.

## NFRs

- **Performance:** Not applicable.
- **Security:** None identified.
- **Accessibility:** None identified — no user interface.
- **Audit:** None identified.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
