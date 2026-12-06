## Epic: A person can reach the design step from any project, choose how much research to run, and see what it cost

**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`
**Slicing strategy:** Walking skeleton. These stories add the entry, the run depth and the measurement around the skeleton built in epic 1; none of them is needed for the skeleton to run, and each is demo-able once it exists.
**Architecture guardrails:** `.github/architecture-guardrails.md` was available and was checked. ADR-012 (platform-agnostic adapters), ADR-004 (`context.yml` is the single configuration source) and ADR-011 apply.

## Goal

The pipeline offers the design step when a feature adds or changes a screen, without depending on this repository's `src/web-ui/` layout, and a person can also start it themselves. They choose a full run or a lighter run at the start and are told which one they got. Every approval records how long it took, how many rounds of change it needed, which depth was used and what it cost, so the owner can set a per-feature ceiling from real numbers.

## Out of Scope

- The method itself (epic 1) and the web UI pane (epic 3).
- Setting the per-feature cost ceiling. Meta Metric 2 says to set it after the first 5 full runs, using the measured numbers.
- Automatic selection of the run depth. The person chooses.
- Changing `pipeline-state.json`'s structure. Whether the approval is counted from the artefact folder or from a new field is decided at Definition of Ready, because a structural change needs its own chain (ADR-011).

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| Metric 2: UI features with a mock-up approved before stories are written | 0 | At least half of the first 10 UI features | The offer makes the step reachable for features that add or change a screen |
| Metric 4: time from describing a screen to an approved mock-up | Not yet established; about 4 minutes of agent time per trial run | Median under 15 minutes, no more than 3 change rounds | The light run is the way to cut time; the record measures it |
| Meta Metric 2: cost of a full first pass | About 200,000 tokens per run, from two trials | Ceiling set after the first 5 full runs | The record collects tokens and credits per run and per revision |

## Stories in This Epic

- [ ] dmg-s6: Choose a full run or a light run, and see which was used
- [ ] dmg-s7: Offer the design step when a feature adds or changes a screen, independent of this repository's layout
- [ ] dmg-s8: Record depth, time, change rounds and cost with every approval

## Human Oversight Level

**Oversight:** Medium
**Rationale:** dmg-s7 reads a project's own configuration and decides whether to offer a step, which wrongly offered or never offered would quietly make Metric 2 meaningless.

## Complexity Rating

**Rating:** 2

## Scope Stability

**Stability:** Unstable
**Reason:** dmg-s7 depends on whether the command-line route can run a design step at all, which the decisions log says has not been checked.
