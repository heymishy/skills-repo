# Review Report: Report missing outcomes and draw a blind sample of findings — Run 1

Review context: clean session

**Story reference:** artefacts/2026-12-29-review-learning-loop/stories/rll-s2.md
**Date:** 2026-12-29
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture / F, G, H — fixture hygiene (N/A)
**Outcome:** FAIL

---

## HIGH findings — must resolve before /test-plan

- **[1-H1]** C — AC quality / A — Traceability. No AC says which review files count. The metric is "100% on stories reviewed after outcome recording ships" with a minimum on "the first 10 such stories", but AC1 to AC3 and the 30-second requirement point the script at the whole `artefacts/` folder, where over 900 older review files have no outcomes and back-filling is out of scope. A file with findings and no outcomes table could be "missing" (AC2) or "cannot parse" (AC3, left out of the percentage).
  Fix: Add an AC giving the rule that selects files reviewed after rll-s1 ships (and the first 10 stories). Add an AC that a selected file with findings and no table counts all of them as missing.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C — AC quality. AC2 reports only a finding absent from the table. A declined or deferred row with no reason, a declined HIGH with no named person, or an outcome word outside fixed, declined and deferred would count as recorded, although the metric requires a reason.
  Risk if proceeding: the script reports 100% for records rll-s1 says are not accepted.
  Fix: Add an AC that each of these is listed and not counted.

- **[1-M2]** C — AC quality. AC1 asks for "separate counts for HIGH, MEDIUM and LOW" but the minimum validation signal is one percentage over HIGH and MEDIUM together. AC1 does not say whether a finding carried into a later run is counted again, or which file's table can close it.
  Risk if proceeding: repeat-run stories show false missing outcomes or double counts.
  Fix: State the percentages to print, including HIGH plus MEDIUM, and count each finding once per story across runs.

- **[1-M3]** C — AC quality. AC3 does not define "cannot parse". Review findings are written in several formats, implementation reviews are free-form, and neither story fixes the finding line or table columns the script reads.
  Risk if proceeding: a file in an unexpected format yields zero findings and passes as complete.
  Fix: Name the accepted finding and table formats (in rll-s1 or here), and treat a review file where no findings and no explicit "none" are recognised as unread.

- **[1-M4]** C — AC quality. AC5 removes "severity, run number and review context", but finding IDs such as `1-H1` carry both run and severity, and finding text often names a severity or refers to an earlier run.
  Risk if proceeding: the judge check and the clean-session comparison are not blind.
  Fix: Require each sample item to carry a neutral ID with the original only in the key, and say how severity and run words inside finding text are handled.

- **[1-M5]** C — AC quality. AC5 says each item holds "the story text it refers to". Inner-loop findings refer to code, diffs or test plans, and the AC does not say whether they are in the sample or what text goes with them.
  Risk if proceeding: implementation review findings are left out or cannot be graded.
  Fix: Say whether the sample covers story review findings only, or what context an inner-loop item holds.

---

## LOW findings — note for retrospective

- **[1-L1]** C — AC quality. AC4 gives the same selection for the same size and seed, which holds only if the set of review files is unchanged. Say "over the same files".
- **[1-L2]** D — Completeness. The architecture constraint "the changed skills and new script" is copied from rll-s1; this story names no changed skill, and neither the script's path nor where the sample and key are written. Name them, and keep the sample and key out of folders the script reads.
- **[1-L3]** A — Traceability. The sample feeds Meta Metric 1 (the judge agrees with a person) and Meta Metric 2 (a clean review session finds more), but the benefit linkage names only Metric 1. Name them.

---

## Summary

1 HIGH, 5 MEDIUM, 3 LOW for this story.

### Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 2 | FAIL |
| Completeness | 4 | PASS |

- **Traceability, 4:** all references resolve and Metric 1 is in the coverage matrix (1-L3).
- **Scope integrity, 5:** nothing falls in the story, epic or discovery out-of-scope lists.
- **AC quality, 2:** AC1 "Given review files that all carry outcomes" and AC3 "Given a review file it cannot parse" leave the input set and the unparsable case undefined (1-H1, 1-M3). AC2 "a finding missing from an outcomes table" misses invalid rows (1-M1). AC5 "with severity, run number and review context removed" does not remove them from IDs or text (1-M4).
- **Completeness, 4:** all template fields are populated (1-L2).

**Category E:** ADR-011 (artefact-first) is referenced and respected. No Active ADR is violated.
**Category F:** N/A — no journey.js-touching file in scope.
**Category G:** N/A — no skills.js-touching file in scope.
**Category H:** N/A — no journeys.js-touching file in scope.

**Verdict:** FAIL — AC quality scored below 3 and there is 1 HIGH finding.
