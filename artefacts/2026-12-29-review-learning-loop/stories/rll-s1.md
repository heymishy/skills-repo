## Story: Record an outcome for every review finding

**Story ID:** rll-s1
**Epic reference:** `artefacts/2026-12-29-review-learning-loop/epics/rll-e1.md`
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`

## User Story

As a **operator running a feature**,
I want to **record what was done about each finding from the story review and the inner-loop reviews**,
So that **I can show which findings changed something and which were set aside, and why**.

## Benefit Linkage

**Metric moved:** Findings with a recorded outcome
**How:** It gives every finding from both kinds of review one place where its outcome is written, and keeps the findings a fix currently removes. It also enables Metric 2 (planted bad comments declined), because the implementer can then decline, and serves Meta Metric 2 (a clean review session finds more), because each report says how it was run.

## Architecture Constraints

- ADR-011 (artefact-first): the changed skills and code ship under this story, with tests written first. Changes to skills, templates and `scripts/` merge only through a reviewed pull request.
- Outcomes are written in the review artefact on disk, which stays the record that `/trace` reads.
- The one change to what blocks a gate: a HIGH (or Critical) finding closes if it is fixed, or if a named person declines it as wrong with a reason and date. Deferred, or declined without all three, it stays open. An agent does not supply the name itself: it records only a name the person gave when asked.
- Severity words: Critical equals HIGH, Important equals MEDIUM, Minor equals LOW.
- Touched files: `skills/review/SKILL.md`, `skills/subagent-execution/SKILL.md`, `skills/implementation-review/SKILL.md`, `templates/review-report.md`, `scripts/lib/review-outcome.js`, `src/enforcement/cli-outer-loop.js` (definition-of-ready check H7).
- `scripts/lib/review-outcome.js` keeps its current results for pass and fix-required inputs.

## Dependencies

- **Upstream:** None
- **Downstream:** rll-s2 and the review trial

## Acceptance Criteria

**AC1:** Given a story review report or implementation review file with findings, When the session resolving them records a result, Then the file of the run that first raised each finding holds a "Finding outcomes" table with one row for it: finding ID, severity and one of fixed, declined or deferred. A finding repeated in a later run gets no second row.

**AC2:** Given a row marked declined or deferred with no reason, When the gate or the task result is decided, Then that finding counts as open.

**AC3:** Given a HIGH finding marked declined with a named person, a date and a reason, When check H7 reads the file, Then that finding does not fail H7, and `/review` does not count it in `highFindings`.

**AC4:** Given a HIGH finding that is deferred, has no outcome, or is declined without a name, date or reason, When check H7 reads the file, Then H7 fails and names the finding.

**AC5:** Given a review file with no "Finding outcomes" table, When H7 reads it, Then H7 gives the same result as it does today.

**AC6:** Given two or more LOW findings, When they are closed together, Then one row names every finding ID it covers.

**AC7:** Given the spec compliance, code quality or final reviewer reports a finding, When it returns, Then the finding has an ID and a severity in either set of severity words.

**AC8:** Given an inner-loop finding below Critical that the implementer answers with declined or deferred and a reason, When the review outcome is decided and no other finding needs a fix, Then the task is accepted without a code change and the task completion report shows the operator the finding and the reason.

**AC9:** Given a Critical inner-loop finding, When it is declined without a named person, date and reason, or is deferred, Then the task is not accepted.

**AC10:** Given an inner-loop review with more than one round, When the record is saved, Then it holds every finding from every round, including a result that was discarded, each with an outcome.

**AC11:** Given a story review run from the command line, When the report is written, Then it states "Review context: clean session" if the reviewer was a new agent or session given only the review skill and file paths, and "Review context: authoring session" otherwise.

## Out of Scope

- Adding outcomes to reviews written before this story.
- Changing what any reviewer looks for.
- Requiring a clean session for story review: the trial decides that.
- Reviews run in the web UI, including its report splitter.
- Proving that the named person made the decision: the check sees only that a name is recorded.

## NFRs

- Audit: a declined HIGH or Critical finding names the person, date and reason.

## Complexity Rating

**Rating:** 3
**Scope stability:** Stable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
