# Review Report: Record an outcome for every review finding — Run 2

Review context: clean session

**Story reference:** artefacts/2026-12-29-review-learning-loop/stories/rll-s1.md
**Date:** 2026-12-29
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture / F, G, H — fixture hygiene (N/A)
**Outcome:** FAIL

---

## Review Diff — Run 2 vs Run 1

### Resolved since last run
✅ 1-H1 — a named decline implied a change to what blocks; deferred HIGH undefined — RESOLVED (constraint, AC3, AC4, discovery and decisions.md now agree)
✅ 1-H2 — an outcomes table would trip definition-of-ready check H7 — RESOLVED as raised (AC3 to AC5 and H7 in touched files); related gaps are new findings 2-H1 and 2-H2
✅ 1-M1 — reviewers gave no ID or severity — RESOLVED (AC7, severity words constraint); format is new finding 2-M1
✅ 1-M2 — first-round and discarded findings lost — RESOLVED (AC10)
✅ 1-M3 — no declined path; skills not named — RESOLVED (AC8, AC9, touched files)
✅ 1-M4 — missing reason not observable — RESOLVED (AC2)
✅ 1-M5 — writer and file of the table unstated — RESOLVED (AC1)
✅ 1-M6 — review context undefined; web splitter — RESOLVED (AC11, out of scope)
✅ 1-L1 — date missing from named decline — RESOLVED
✅ 1-L2 — Metric 2 and Meta Metric 2 not named — RESOLVED

### New findings this run
🆕 2-H1, 2-H2 — C / E — check H7
🆕 2-M1, 2-M2, 2-M3 — C
🆕 2-L1 — C; 2-L2 — E

### Carried forward unchanged
None.

### Progress summary
Run 1: 2 HIGH, 6 MEDIUM, 2 LOW
Run 2: 2 HIGH, 3 MEDIUM, 2 LOW
Change: HIGH 0, MEDIUM -3, LOW 0

SAME on HIGH count; IMPROVED on MEDIUM.

---

## HIGH findings — must resolve before /test-plan

- **[2-H1]** C — AC quality / E — Architecture. AC4 says "Given a HIGH finding that is deferred, has no outcome, ... Then H7 fails", and AC5 says "Given a review file with no \"Finding outcomes\" table ... H7 gives the same result as it does today". H7 today (`src/enforcement/cli-outer-loop.js`, line 903) only matches a table cell, `/\|\s*HIGH\b/i`. The `templates/review-report.md` format lists HIGH findings as bullets (`- **[1-H1]** ...`), which that pattern does not see. In `artefacts/`, 103 review files carry a bold HIGH finding ID and only one matches the pattern (this feature's rll-s1 run 1 report, through quoted text). So an unresolved HIGH passes H7 when no table is written, and the two ACs give opposite results for a file with an open HIGH and no table. Nothing in the story says H7 must read the bullet format.
  Fix: Say how H7 finds HIGH findings (the template's bullet IDs and the existing table cells), and for which files "no outcome" fails: for example, any review file of a story first reviewed after this ships, with AC5 limited to older files.

- **[2-H2]** C — AC quality. AC1 puts each row in "the file of the run that first raised each finding", but H7 reads one file, the one named in the definition-of-ready's "**Review artefact:**" line. If a HIGH is raised in run 1 and declined there, and run 2 carries it forward, H7 on the run 2 file sees no row and fails, against AC3. If H7 is pointed at a later run that does not repeat a deferred HIGH, it passes, against AC4.
  Fix: Add an AC that H7 reads every run of that story's review (and their outcome tables), whichever run the definition-of-ready names, and fails on any HIGH still open in any of them.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[2-M1]** C — AC quality. AC1 gives the row three things ("finding ID, severity and one of fixed, declined or deferred"), but AC2 to AC4 also need a reason, a name and a date, and no columns for them are set. AC7 requires an inner-loop ID but no format, and one implementation review file holds the findings of every task, so IDs such as "I1" can repeat. `templates/implementation-review.md` lists findings with no ID column and is not in the touched files. H7 and rll-s2 must both parse these.
  Risk if proceeding: the writer, H7 and the report script each assume a different layout.
  Fix: Give the exact table columns and the inner-loop finding ID format (unique within the file) in the story, and add `templates/implementation-review.md` to the touched files.

- **[2-M2]** C — AC quality. AC3 covers H7 and `highFindings` only. `/test-plan` and `/definition-of-ready` require a review "PASS", and `bin/skills gate-advance` refuses both unless `reviewStatus` is "passed" (`src/enforcement/cli-gate-advance.js`, lines 157 to 162). The story does not say what a named decline does to the run's verdict, scores or `reviewStatus`, or whether `/review` must be run again.
  Risk if proceeding: the HIGH is declined but the story still cannot move to /test-plan.
  Fix: Add to AC3 that once every HIGH is fixed or validly declined, `reviewStatus` is set to "passed", and say which step writes it.

- **[2-M3]** C — AC quality. The constraint "An agent does not supply the name itself: it records only a name the person gave when asked" has no AC. It is the safeguard on the only gate change, and `decisions.md` makes invented names a revisit trigger.
  Risk if proceeding: the skills ship without the instruction to ask, and no test notices.
  Fix: Add an AC: when a HIGH or Critical finding is to be declined and the person has given no name, the session asks for it and the finding stays open until it is given; a subagent returns the question to the orchestrating session.

---

## LOW findings — note for retrospective

- **[2-L1]** C — AC quality. AC2 says an unreasoned row "counts as open" when "the gate or the task result is decided". No gate or task reads MEDIUM or LOW story review findings, so for those the AC has no observable result here; say it applies to HIGH findings and inner-loop results, and leave the rest to rll-s2 AC4.
- **[2-L2]** E — Architecture. `governance/check-list.json` cites H7 and other checks in `cli-outer-loop.js` by line number and text, and `tests/check-gac-s1-check-list.js` checks citations. It is not in the touched files, so add it or note that cited line numbers must not move.

---

## Summary

2 HIGH, 3 MEDIUM, 2 LOW for this story.

### Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 2 | FAIL |
| Completeness | 5 | PASS |

- **Traceability, 5:** all references resolve and the named metrics are in the coverage matrix.
- **Scope integrity, 5:** nothing falls in the story, epic or discovery out-of-scope lists.
- **AC quality, 2:** AC5 "H7 gives the same result as it does today" contradicts AC4 "has no outcome ... Then H7 fails" (2-H1). AC1 "the file of the run that first raised each finding" does not fit a gate that reads one file (2-H2).
- **Completeness, 5:** all template fields are populated.

**Category E:** ADR-011 (artefact-first) is referenced and respected. No Active ADR is violated. Gate behaviour gaps are 2-H1 and 2-H2.
**Category F:** N/A — no journey.js-touching file in scope.
**Category G:** N/A — no skills.js-touching file in scope.
**Category H:** N/A — no journeys.js-touching file in scope.

**Verdict:** FAIL — AC quality scored below 3 and there are 2 HIGH findings.
