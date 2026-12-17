## Story: A story cannot be marked branch complete without its inner loop artefacts

**Story ID:** ils-s1
**Track:** short

## User Story

As a **platform owner**,
I want to **have the branch complete gate refuse a story that lacks any of its inner loop artefacts**,
So that **skipping part of the inner loop is stopped or written down, and does not depend on the agent remembering**.

## Benefit Linkage

**Metric moved:** Metric: stories reaching branch complete with neither every inner loop artefact nor a recorded skip. It was at least two on 2026-12-17 (dtc-s1, and gac-s1 as first briefed); the target is none.
**How:** The gate reads the files named in the record before it lets the stage advance.

## Architecture Constraints

- ADR-011 (architecture decision record 11): changes to enforcement code, skills and templates have this story.
- ADR-013: the gate stays in `src/enforcement/`.
- The list of inner loop artefacts is data in one file, read by the gate and referred to by the template and skills.
- Paths in the record are resolved inside the repository only.
- Platform change policy: by pull request.

## Dependencies

- **Upstream:** None
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given one list of the inner loop artefacts, and a branch-complete record that names a file for each of them, each inside the repository, not empty and naming the story, When the gate runs, Then it passes.

**AC2:** Given a record with an inner loop artefact missing, or naming a file that is missing, empty, outside the repository or not naming the story, When the gate runs, Then it fails and names the artefact as the list names it.

**AC3:** Given an artefact recorded as skipped, and the feature's `decisions.md` holding the line `Skip: <story-id> <artefact-id>, approved by <name>`, When the gate runs, Then it passes and its output lists the skip.

**AC4:** Given an artefact recorded as skipped with no such line, including a decisions file that only mentions the story and the artefact, When the gate runs, Then it fails.

**AC5:** Given the definition of ready template and skill, When the coding agent instructions block is read, Then it says to follow the inner loop, produce every inner loop artefact in the list, and skip one only with the owner's say-so and a decisions entry.

**AC6:** Given the branch complete skill, When it is read, Then it says to write the record with a path for each inner loop artefact and to run the gate, and each inner loop skill that produces a listed artefact says to save it to a file.

**AC7:** Given stories already past branch complete, When the pipeline state checks run, Then none of them fails because of this change.

**AC8:** Given an artefact is added to the list, When the gate runs on a record that lacks it, Then it fails naming the new artefact, with no change to the gate's code.

## Out of Scope

- Judging whether an artefact is any good: the gate proves a record exists, not that the work was done well.
- Stopping direct state writes that bypass gate commands.
- The same requirement for verify completion or for outer loop steps.

## NFRs

- **Security:** A path that leaves the repository is refused.
- **Performance:** The gate runs in under 2 seconds.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable
