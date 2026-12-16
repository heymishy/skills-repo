## Story: A story cannot be marked branch complete without an inner loop record

**Story ID:** ils-s1
**Track:** short

## User Story

As a **platform owner**,
I want to **have the branch complete gate refuse a story with no implementation plan or review on record**,
So that **skipping an inner loop step is stopped or written down, and does not depend on the agent remembering**.

## Benefit Linkage

**Metric moved:** Metric: stories reaching branch complete with neither a record of each inner loop step nor a recorded skip. It was at least two on 2026-12-17 (dtc-s1, and gac-s1 as first briefed); the target is none.
**How:** The gate reads the files named in the record before it lets the stage advance.

## Architecture Constraints

- ADR-011 (architecture decision record 11): changes to enforcement code, skills and templates have this story.
- ADR-013: the gate stays in `src/enforcement/`.
- Paths in the record are resolved inside the repository only.
- Platform change policy: by pull request.

## Dependencies

- **Upstream:** None
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given a branch-complete record that names a plan file and a review file, each existing inside the repository, not empty and naming the story, When the gate runs, Then it passes.

**AC2:** Given a record with no plan or no review, or one naming a file that is missing, empty, outside the repository or not naming the story, When the gate runs, Then it fails and says which step has no record.

**AC3:** Given a step recorded as skipped with the path of a decisions file that names the story and the step, When the gate runs, Then it passes and its output lists the skipped step.

**AC4:** Given a step recorded as skipped with no decisions file, or one that does not name the story and the step, When the gate runs, Then it fails.

**AC5:** Given the definition of ready template and skill, When the coding agent instructions block is read, Then it names branch setup, implementation plan, test-driven or subagent execution, verify completion and branch complete, and says a skip needs the owner and a decisions entry.

**AC6:** Given the branch complete skill, When it is read, Then it says to write the record with its plan and review paths and to run the gate, and the review skill it follows says to save the review to a file.

**AC7:** Given stories already past branch complete, When the pipeline state checks run, Then none of them fails because of this change.

## Out of Scope

- Judging whether a plan or review is any good: the gate proves a record exists, not that the work was done well.
- Stopping direct state writes that bypass gate commands.
- The same requirement for verify completion or for outer loop steps.

## NFRs

- **Security:** A path that leaves the repository is refused.
- **Performance:** The gate runs in under 2 seconds.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable
