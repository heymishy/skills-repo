## Story: Record depth, time, change rounds and cost with every approval

**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e2-reach-and-size-the-step.md`
**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md` (item 20, and item 9)
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`

## User Story

As a **platform owner deciding whether the design step is affordable and quick enough**,
I want **every approval to record the run depth, the minutes taken, the change rounds and the model cost**,
So that **Metric 4 (time to an approved mock-up), Meta Metric 1 (options differ in substance) and Meta Metric 2 (cost of a full first pass) can be read from real numbers instead of estimates**.

## Benefit Linkage

**Metric moved:** Metric 4, Meta Metric 1 and Meta Metric 2 (all three are measured from this record).
**How:** the targets for time and cost are agent proposals not derived from evidence, and the cost ceiling is deliberately unset until the first 5 full runs. Without a record there is nothing to set it from.

## Architecture Constraints

- ADR-011: any new field in `pipeline-state.json` is a structural change and needs its own chain; this story records in the feature's artefacts and leaves a question for Definition of Ready on whether a field is wanted.
- `.github/pipeline-timings.jsonl` and its writer `scripts/lib/pipeline-timings.js` already exist; the story reuses them where they fit instead of adding a second timing mechanism (ADR-028).
- ADR-025: records carry no other account's data.
- Verification of skill behaviour (decision of 2026-12-07 in `decisions.md`): a recorded fixture run of the step against one small sample feature, checked against a short checklist of expected outputs, plus a structural check on the skill text like the existing skill-contract checks.
- The approval record is its own JSON file; `.github/pipeline-timings.jsonl` records the time of a skill run, not an approval, so it is not used for it. No field is added to `.github/pipeline-state.json` (decision of 2026-12-07).

## Dependencies

- **Upstream:** dmg-s1 (the approval), dmg-s5 (revisions) and dmg-s6 (depth).
- **Downstream:** none.

## Acceptance Criteria

**AC1:** Given an approval, When it is saved, Then the record contains the run depth, the time the step started and the time of approval, and the number of change rounds.

**AC2:** Given a run, When the record is saved, Then it contains the model tokens and credits used by the first pass and, separately, by each revision round, each figure marked with its source: the web UI's credits record, the session's usage figure where the route provides one, or entered by hand by the operator at approval and marked as such.

**AC3:** Given the reviewer's answer to whether the options could be told apart (dmg-s1 AC9), When the record is saved, Then that answer is in it.

**AC4:** Given five or more records, When the owner asks for a summary, Then the median minutes, the median change rounds and the tokens per first pass and per revision can be read from the records without a person re-adding them.

**AC5:** Given a figure cannot be measured in a particular route (for example credits where no credit system is in use), When the record is saved, Then it says "not measured" for that figure and does not leave a blank or a zero.

**AC6:** Given an approval, When the record is saved, Then it is one small JSON file in the feature folder, `design-record.json`, next to the offer record, and the summary in AC4 is printed by a script whose path is named in the Definition of Ready contract.

## Out of Scope

- Setting the per-feature cost ceiling. That is the owner's decision after the first 5 full runs.
- Dashboards. The summary can be a script's printed output.
- Recording the operator's side-by-side verdict against the comparison product (Metric 1), which is recorded at the definition of done for the five screens.

## NFRs

- **Performance:** None identified.
- **Security:** the record holds counts and times only; no repository text, tokens of credentials or account identifiers beyond the feature's own.
- **Accessibility:** None identified.
- **Audit:** the records are the audit trail for Metrics 2, 4 and Meta Metrics 1 and 2.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable
