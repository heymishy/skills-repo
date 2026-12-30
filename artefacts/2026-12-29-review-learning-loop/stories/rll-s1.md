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

- ADR-011 (artefact-first): the changed skills, templates and code ship under this story, with tests written first, and merge only through a reviewed pull request.
- Outcomes are written in the review artefact on disk, which stays the record that `/trace` reads.
- Outcome table, under the heading "## Finding outcomes", with the columns: Finding ID, Severity, Outcome, Reason, Decided by, Date.
- Story review findings keep the `templates/review-report.md` format and IDs (`**[1-H1]**`). Inner-loop findings are written `- **[T2-Q-1-1]** Important — description`: task number (T0 for the final review and for a manual `/implementation-review`), reviewer (S spec compliance, Q code quality, F final), round, sequence.
- Severity words: Critical equals HIGH, Important equals MEDIUM, Minor equals LOW.
- What closes a HIGH finding: fixed, or declined as wrong by a named person with a reason and date. Check H7 applies this rule in rll-s3.
- Touched files: `skills/review/SKILL.md`, `skills/subagent-execution/SKILL.md`, `skills/implementation-review/SKILL.md`, `templates/review-report.md`, `templates/implementation-review.md`, `scripts/lib/review-outcome.js`, `skills/test-plan/SKILL.md`, `skills/definition-of-ready/SKILL.md`.
- `scripts/lib/review-outcome.js` keeps its current results for pass and fix-required inputs.

## Dependencies

- **Upstream:** rll-s3 (without it, check H7 fails a table that has a HIGH row)
- **Downstream:** rll-s2 and the review trial

## Acceptance Criteria

**AC1:** Given a story review report or implementation review file with findings, When the session resolving them records a result, Then the file of the run that first raised each finding holds one outcome table row for it, with the outcome fixed, declined or deferred. A finding repeated in a later run gets no second row.

**AC2:** Given a finding is to be declined or deferred, When no reason has been given, Then the session asks for one before writing the row.

**AC3:** Given a HIGH or Critical finding is to be declined, When the person has not given their name, Then the session asks for it, and the finding stays open until the person supplies it.

**AC4:** Given every HIGH story review finding is fixed or validly declined and no criterion score is below 3, When the session records the last of those outcomes, with or without a new review run, Then that session sets `highFindings` to 0 and `reviewStatus` to "passed", and `/test-plan` and `/definition-of-ready` accept the report although its written verdict is FAIL.

**AC5:** Given two or more LOW findings, When they are closed together, Then one row names every finding ID it covers.

**AC6:** Given the spec compliance, code quality or final reviewer reports a finding, When it returns, Then the finding is in the inner-loop format with an ID and a severity.

**AC7:** Given an inner-loop finding below Critical that the implementer answers with declined or deferred and a reason, When no other finding needs a fix, Then the task is accepted without a code change and the message reporting the task complete shows the finding and the reason. This applies to final-review findings too.

**AC8:** Given a Critical inner-loop finding, When it is deferred, or declined without a named person, date and reason, Then the task is not accepted.

**AC9:** Given an inner-loop review with more than one round, When the record is saved, Then it holds every finding from every round, including a discarded result, each with an outcome.

**AC10:** Given a story review run from the command line, When the report is written, Then it states "Review context: clean session" if the reviewer was a new agent or session given only the review skill and file paths, and "Review context: authoring session" otherwise.

**AC11:** Given a finding from an earlier run is found again, When `/review` writes the new report, Then it uses the original finding ID, including for a declined or deferred finding.

**AC12:** Given a deferred finding is later fixed, When the outcome is recorded, Then its existing row is updated in place.

**AC13:** Given a review report or implementation review is saved, When it is written, Then it has a "**Date:**" line, and a story review report also has a "Reviewed story hash:" line holding `git hash-object` of the story file it reviewed.

## Out of Scope

- Adding outcomes to reviews written before this story.
- Changing what any reviewer looks for.
- Requiring a clean session for story review: the trial decides that.
- Reviews run in the web UI, including its report splitter; the new skill instructions say they apply to command-line runs only.
- Changing check H7: that is rll-s3.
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
