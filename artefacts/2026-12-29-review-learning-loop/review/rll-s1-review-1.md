# Review Report: Record an outcome for every review finding — Run 1

Review context: clean session

**Story reference:** artefacts/2026-12-29-review-learning-loop/stories/rll-s1.md
**Date:** 2026-12-29
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture / F, G, H — fixture hygiene (N/A)
**Outcome:** FAIL

---

## HIGH findings — must resolve before /test-plan

- **[1-H1]** B — Scope / C — AC quality. AC3 reads "Given a HIGH or Critical finding marked declined, When no named person is recorded against it, Then it still counts as open". With a name recorded, a HIGH story review finding is therefore no longer open. Today it blocks /test-plan until resolved. This contradicts the story's own constraint "Which story review findings block a gate does not change" and the discovery out-of-scope line "HIGH findings block exactly as they do now". It also says nothing about a HIGH or Critical finding marked deferred, which AC1 allows, so deferred can be used to avoid the named person.
  Fix: State what a named decline and a deferral each do to the story review gate and to task acceptance. Either a HIGH finding stays blocking whatever its row says, or amend the discovery and the constraint to say a named decline clears it. Apply the named-person rule to deferred as well, or say deferred never closes a HIGH or Critical finding.

- **[1-H2]** C — AC quality / E — Architecture. AC1 requires an outcomes table inside the review file listing each finding's severity. The definition-of-ready H7 check (`src/enforcement/cli-outer-loop.js`, line 903) fails any review file matching `/\|\s*HIGH\b/i`, so a row such as `| 1-H1 | HIGH | fixed |` fails H7 even though the finding is fixed. No AC or constraint covers this.
  Fix: Add an AC that H7 passes a review file whose HIGH rows are closed and fails one whose HIGH rows are open, and name the H7 check as a touched file. Alternatively specify a table format that H7 cannot match, though that leaves H7 blind to open rows.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C — AC quality. AC1 and AC3 assume every inner-loop finding has an ID and a severity. `skills/subagent-execution/SKILL.md` asks only the code quality reviewer for Critical, Important or Minor; the spec compliance reviewer gives no severity, and neither gives IDs. Existing implementation review files also use HIGH, MEDIUM and LOW, which the constraint's mapping does not mention.
  Risk if proceeding: spec compliance findings cannot be recorded or gated, and rll-s2 has no ID to match.
  Fix: Add an AC that both reviewers and the final reviewer return each finding with an ID and a severity, and say which severity words are accepted.

- **[1-M2]** C — AC quality. AC6 says the saved record "holds the original findings". `scripts/lib/review-outcome.js` takes only `{status}`, `buildFinalRecord` returns only the post-fix result on the redispatched side, and when both reviews fail the code quality result is discarded. The AC does not say whether those discarded findings count.
  Risk if proceeding: the first round's code quality findings never reach the implementer or get an outcome, and AC6 can still be claimed as met.
  Fix: Say that every finding from every review round, including a discarded result, is kept and given an outcome, and where the findings are carried (skill text or `review-outcome.js`).

- **[1-M3]** C — AC quality. AC5 lets an implementer close an Important finding by declining it, and gives no interface for that answer in a process that knows only pass and fix-required. `skills/implementation-review/SKILL.md` says "Important → must fix before opening a PR" and the story does not name that skill. No one re-checks the reason.
  Risk if proceeding: two skills give opposite rules, and the implementer alone can set aside any non-Critical finding.
  Fix: Name each skill and script that changes, state the declined input and the resulting action, and say whether the reviewer or anyone else sees the reason.

- **[1-M4]** C — AC quality. AC2 says "the skill asks for one and does not accept the row". It does not say which skill or what "asks" means when the writer is a subagent with no one to ask, and no code checks it.
  Risk if proceeding: the AC can only be tested by finding words in a skill file.
  Fix: Rephrase as an observable result, for example that a declined or deferred row with no reason counts as open, and have rll-s2 report it.

- **[1-M5]** C — AC quality. AC1 does not say who writes the outcomes, when, or in which file. `/review` does not fix stories, and a finding is often resolved by editing the story and running review again, so the finding is in the run 1 file while its resolution shows in run 2.
  Risk if proceeding: outcomes are missed or recorded twice, and Metric 1 cannot be read consistently.
  Fix: Say which step writes the table, and that each finding's outcome is written once, in the file of the run that first raised it.

- **[1-M6]** C — AC quality. AC7 does not say how the reviewer decides between "authoring session" and "clean session". The web UI also rebuilds per-story report headers from a fixed list (`src/web-ui/utils/review-artefact-splitter.js`, from line 150), which would drop the new line.
  Risk if proceeding: web UI reports never state the context, and terminal reports may state it wrongly.
  Fix: Define "clean session" in the AC, and cover the web UI splitter or put web UI reviews out of scope.

---

## LOW findings — note for retrospective

- **[1-L1]** D — Completeness. The audit NFR requires "the person and date", but AC3 asks only for a named person. Add the date to AC3.
- **[1-L2]** A — Traceability. The benefit linkage names only Metric 1. rll-s1 also enables Metric 2 (planted bad comments declined, through AC5), and AC7 serves Meta Metric 2 (a clean review session finds more). Name both.

---

## Summary

2 HIGH, 6 MEDIUM, 2 LOW for this story.

### Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 2 | FAIL |
| AC quality | 2 | FAIL |
| Completeness | 4 | PASS |

- **Traceability, 4:** all references resolve and Metric 1 is in the coverage matrix (1-L2).
- **Scope integrity, 2:** AC3 "Then it still counts as open and the story or task is not accepted" implies a named decline closes a HIGH story finding, against discovery "**Changing what blocks a gate** — HIGH findings block exactly as they do now."
- **AC quality, 2:** AC1 "a \"Finding outcomes\" table listing each finding ID, its severity" trips H7 (1-H2). AC3 "marked declined" leaves deferred HIGH findings undefined (1-H1). AC1 and AC6 assume findings data the inner loop does not produce or keep (1-M1, 1-M2).
- **Completeness, 4:** all template fields are populated (1-L1).

**Category E:** ADR-011 (artefact-first) is referenced and respected. No Active ADR is violated. The clash with the existing H7 check is recorded as 1-H2.
**Category F:** N/A — no journey.js-touching file in scope.
**Category G:** N/A — no skills.js-touching file in scope.
**Category H:** N/A — no journeys.js-touching file in scope.

**Verdict:** FAIL — two criteria (scope integrity, AC quality) scored below 3 and there are 2 HIGH findings.
