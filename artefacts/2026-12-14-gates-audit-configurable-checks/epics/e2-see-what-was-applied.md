## Epic: A person can see which checks were applied to a piece of work and what is left

**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Slicing strategy:** Walking skeleton
**Architecture guardrails:** `.github/architecture-guardrails.md` was available and checked.

## Goal

Rule checks run and are recorded in the web interface as well as the command line, and every stage of a piece of work links to the same picture showing where it is, what was checked and what is still to come.

## Out of Scope

- Changing what any existing check tests.
- Back-filling results for stages completed before recording starts.
- A tenant switching checks to blocking early (needs epic 4).

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| Metric 2 (the diagram matches what actually runs) | No diagram | 0 mismatches (proposed) | gac-s4, gac-s5, gac-s6 |
| Metric 3 (a person who did not build it can understand the view) | Not yet measured | 4 of 5 questions for 4 of 5 people (proposed) | gac-s5 |
| Metric 4 (people open the view and come back) | 0 | 3 people, 2 returning, in 4 weeks (proposed) | gac-s5 |

## Stories in This Epic

- [ ] gac-s4: Run the rule checks in the web interface and record every result (`stories/gac-s4.md`)
- [ ] gac-s5: Show the status of a piece of work on the same diagram, linked from every stage (`stories/gac-s5.md`) (superseded 2026-12-21)
- [ ] gac-s5a: Open the status page of one piece of work and read what was checked at each stage (`stories/gac-s5a.md`)
- [ ] gac-s5b: Mark a piece of work's status on the diagram, select a gate on it, and link it from every stage screen (`stories/gac-s5b.md`)
- [ ] gac-s6: Switch a web check from warning to blocking (`stories/gac-s6.md`)
- [ ] gac-s17: Show the status of command-line work and record its check results (`stories/gac-s17.md`) (superseded 2026-12-21)
- [ ] gac-s17a: Record each check's result in the repository when the command line passes a stage (`stories/gac-s17a.md`)
- [ ] gac-s17b: List the work in a connected repository's state file and open it on the status page (`stories/gac-s17b.md`)

## Human Oversight Level

**Oversight:** High
**Rationale:** Touches how work is blocked, governance settings, credentials, evidence shown to sceptics or tenant isolation.

## Complexity Rating

**Rating:** 3

## Scope Stability

**Stability:** Unstable
