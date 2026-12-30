# Review Report: Make the definition-of-ready check see open HIGH review findings — Run 1

Review context: clean session

**Story reference:** artefacts/2026-12-29-review-learning-loop/stories/rll-s3.md
**Date:** 2026-12-30
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture / F, G, H — fixture hygiene (N/A)
**Outcome:** FAIL

---

## HIGH findings — must resolve before /test-plan

- **[1-H1]** C — AC quality. The story says "A story's runs are the files `[story-slug]-review-[N].md`", and AC7 says that for any other name H7 "judges that file alone". In this repository many reports are named with the story's short ID while the story file has a longer slug (`bse-s1-review-1.md` for `bse-s1-billing-settings-error-banner.md`). A script count over `artefacts/*/dor/` found 98 definition-of-ready files naming both a review file and a story file; in 46 the names differ, 44 of them in this short-ID way, and 16 of the 46 have more than one run. For those stories AC3 never reads the other runs, so a HIGH raised in run 1 and still open passes when the definition-of-ready names a later run that does not list it, and a row in run 1 is not seen from run 2.
  Fix: take the run family from the named file itself (every file in the same folder with the same name before `-review-[N].md`), not from the story slug, and keep AC7 only for a name with no `-review-[N]` ending. Add an AC for a short-ID name with two runs, and say which of AC1 to AC6 apply to a file judged alone.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C — AC quality. A HIGH table cell counts as "listed", and AC2 says that with no outcome table a finding listed only in an earlier run "does not fail H7". AC5 says that given such a cell outside an outcome table "H7 fails as it does today", without saying in which run. For a table cell in an earlier run the two ACs give opposite results. Today H7 reads only the named file (`src/enforcement/cli-outer-loop.js`, lines 894 to 908).
  Risk if proceeding: the test plan and the code pick one reading each, or an old cell in an earlier run blocks a story with no way to close it.
  Fix: say AC5 applies to the named file only (or to the latest run), and that AC2 covers bullets and cells alike.
  To acknowledge: run /decisions, category RISK-ACCEPT

- **[1-M2]** C — AC quality. "Listed" means only "a bullet with a bold ID under the HIGH findings heading" or a table cell, and AC6 passes H7 when no run lists a HIGH. Existing reports also write a HIGH as a bold paragraph with no bullet (`artefacts/2026-12-21-gate-advance-stage-bug/review/gasb-s1-review-1.md`, "**2-H1 (Category C, AC quality): ...**") or as a heading for each finding (`artefacts/archived/2026-04-27-prioritise-skill/review/pr.1-review-1.md`). An approximate script scan found about 97 story review files with HIGH content, about 23 of them in forms this definition does not see. "Out of Scope" declares this, but the user story still says "no story passes definition of ready with an open HIGH finding", and the web review prompt (`src/web-ui/routes/skills.js`, "REVIEW PROTOCOL") asks only for a "[finding list]" with no format.
  Risk if proceeding: an open HIGH in one of these forms passes, as it does today, and the story reads as if it could not.
  Fix: add an AC that H7 fails a HIGH section that is not empty, does not say none and yields no finding ID. Otherwise narrow the "So that" to the two formats and log the gap as a RISK-ACCEPT.
  To acknowledge: run /decisions, category RISK-ACCEPT

- **[1-M3]** E — Architecture. ADR-013 (shared governance package: every surface calls it) applies and is not in Architecture Constraints. `validate()` in `cli-outer-loop.js` is also the check the web interface runs when a definition-of-ready is confirmed (`src/web-ui/routes/journey.js`, line 2909), so the stricter H7 changes what web users can confirm, and no AC, constraint or out-of-scope line says so.
  Risk if proceeding: web confirmations start failing on reports the web splitter wrote, with no test of that path and no way there to record an outcome (rll-s1 leaves web reviews out).
  Fix: reference ADR-013 and state that the change applies to both the command line and the web, or say how the web is excluded.
  To acknowledge: run /decisions, category RISK-ACCEPT

---

## LOW findings — note for retrospective

- **[1-L1]** C — AC quality. The NFR says "a failure message names the file and finding ID", but a table-cell finding has no ID (the story says so in Out of Scope). Fix: for AC5, name the file and line.
- **[1-L2]** E — Architecture. The constraint updates only the line numbers in `governance/check-list.json`. Its H7 entry also says "Fails on any table cell starting \"HIGH\" in the review report, resolved or not", with extent "narrower", which this change makes incomplete. Fix: update that note and extent in the same change.
- **[1-L3]** C — AC quality. No AC says what H7 does when one HIGH ID has two rows that disagree, for example deferred in one run's table and fixed in another's. rll-s1 forbids a second row, but H7 reads hand-editable files. Fix: say which row wins, or that H7 fails.
- **[1-L4]** B — Scope. `discovery.md` still says the check is fixed "as its own short-track story", while the 2026-12-30 entry in `decisions.md` moved it to the normal track. Fix: update that sentence in the discovery.

---

## Summary

1 HIGH, 3 MEDIUM, 4 LOW for this story.
**Outcome:** FAIL

### Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 2 | FAIL |
| Completeness | 5 | PASS |

- **Traceability, 5:** epic, discovery and benefit-metric references resolve, and the named metric is in the coverage matrix.
- **Scope integrity, 4:** nothing falls in an out-of-scope list; the discovery wording on the track is out of date (1-L4).
- **AC quality, 2:** the lines that need rework are "A story's runs are the files `[story-slug]-review-[N].md`" with AC7 "Then it judges that file alone" (1-H1), AC2 "Then that finding does not fail H7" against AC5 "Then H7 fails as it does today" (1-M1), and the "listed" definition with AC6 "Then H7 passes" (1-M2).
- **Completeness, 5:** all template fields are populated, the persona is named and the NFR, complexity and stability are stated.

**Severity note:** the skill's listed HIGH triggers for Category C (fewer than 3 ACs, or no Given/When/Then) are not met. 1-H1 is graded HIGH on judgement: built as written, H7 would still pass an open HIGH finding for stories named the way many in this repository are, which defeats the story's purpose.

**Category E:** ADR-011 (artefact-first) is referenced and respected, and no Active ADR is violated. ADR-013 is not referenced (1-M3).
**Category F:** N/A — no journey.js-touching file in scope.
**Category G:** N/A — no skills.js-touching file in scope.
**Category H:** N/A — no journeys.js-touching file in scope.

**Verdict:** FAIL — AC quality scores 2 and there is 1 HIGH finding.
