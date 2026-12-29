# Review Report: Report missing outcomes and draw a blind sample of findings — Run 2

Review context: clean session

**Story reference:** artefacts/2026-12-29-review-learning-loop/stories/rll-s2.md
**Date:** 2026-12-29
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture / F, G, H — fixture hygiene (N/A)
**Outcome:** FAIL

---

## Review Diff — Run 2 vs Run 1

### Resolved since last run
✅ 1-H1 — no rule for which files count — RESOLVED (AC1, AC3)
✅ 1-M1 — invalid rows counted as recorded — RESOLVED (AC4)
✅ 1-M2 — combined count and repeat runs — RESOLVED (AC2)
✅ 1-M4 — sample not blind (IDs, severity words) — RESOLVED (AC7)
✅ 1-M5 — inner-loop items in the sample — RESOLVED (AC6, out of scope)
✅ 1-L1 — same file set — RESOLVED (AC6)
✅ 1-L2 — script and output paths — RESOLVED (constraints)
✅ 1-L3 — Meta Metrics not named — RESOLVED

### New findings this run
🆕 2-H1 — A / C — inner-loop format does not exist (continues 1-M3 at higher severity)
🆕 2-M1, 2-M2, 2-M3 — C
🆕 2-L1, 2-L2 — C

### Carried forward unchanged
None under its old ID. 1-M3 (no fixed finding or table format) is partly open and continues as 2-H1.

### Progress summary
Run 1: 1 HIGH, 5 MEDIUM, 3 LOW
Run 2: 1 HIGH, 3 MEDIUM, 2 LOW
Change: HIGH 0, MEDIUM -2, LOW -1

SAME on HIGH count; IMPROVED on MEDIUM and LOW.

---

## HIGH findings — must resolve before /test-plan

- **[2-H1]** A — Traceability / C — AC quality (continues 1-M3). AC5 accepts "the inner-loop format that rll-s1 sets", but rll-s1 sets none: its AC7 only requires "an ID and a severity", and its AC1 names three items for a table row with no columns for the reason, name or date that AC4 here checks. `templates/implementation-review.md` has no finding ID.
  Fix: Write the accepted inner-loop finding format and the outcomes table columns into rll-s1 (see rll-s1 finding 2-M1), or into this story, and have AC4 and AC5 point to them.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[2-M1]** C — AC quality. AC7 gives each item "the story text it refers to". A fixed finding refers to text that has since been rewritten, so the current story file no longer holds the problem.
  Risk if proceeding: the grader judges good findings as not worth raising, which skews the judge check and the clean-session comparison.
  Fix: Say the story text is the version that was reviewed (for example from git at the report's commit), and what happens when that cannot be found.

- **[2-M2]** C — AC quality. AC6 and AC7 do not say which findings the sample is drawn from: all review files, those covered by AC1's start date, or a chosen set. The trial needs 20 findings for the judge check and a mixed set from two reviews of the same 10 stories.
  Risk if proceeding: the sample includes old unreadable formats, or cannot be limited to the trial's reviews.
  Fix: Add an AC that the sample takes the same start date and limit as the report, or an explicit list of review files.

- **[2-M3]** C — AC quality. AC1 selects stories by when their "first review is dated", without saying where the date is read from or what counts as a review. Short-track stories have only an implementation review, and `/subagent-execution` saves one with no required date line.
  Risk if proceeding: stories are silently left out of the metric.
  Fix: Name the date source (for example the "**Date:**" line, else the first commit of the file), list undated files as unread, and say whether an implementation review can be a story's first review.

---

## LOW findings — note for retrospective

- **[2-L1]** C — AC quality. AC7 removes "severity words ... from it", and "it" can be read to include the story text, which may use those words as content (rll-s1 does). Say the removal applies to finding text, list the words, and say what replaces them.
- **[2-L2]** C — AC quality. AC2 and AC4 speak only of HIGH, MEDIUM and LOW. Say that Critical, Important and Minor are counted as those, so a declined Critical with no name is also listed.

---

## Summary

1 HIGH, 3 MEDIUM, 2 LOW for this story.

### Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 3 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 2 | FAIL |
| Completeness | 5 | PASS |

- **Traceability, 3:** story references resolve; AC5 refers to a format rll-s1 does not set (2-H1).
- **Scope integrity, 5:** nothing falls in the story, epic or discovery out-of-scope lists.
- **AC quality, 2:** AC5 "the inner-loop format that rll-s1 sets" cannot be tested (2-H1).
- **Completeness, 5:** all template fields are populated.

**Category E:** ADR-011 (artefact-first) is referenced and respected. No Active ADR is violated.
**Category F:** N/A — no journey.js-touching file in scope.
**Category G:** N/A — no skills.js-touching file in scope.
**Category H:** N/A — no journeys.js-touching file in scope.

**Verdict:** FAIL — AC quality scored below 3 and there is 1 HIGH finding.
