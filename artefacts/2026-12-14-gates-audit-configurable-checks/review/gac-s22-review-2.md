# Review Report: The pipeline state integrity script rejects a bad gateChecks record - Run 2

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s22.md`
**Date:** 2026-12-22
**Categories run:** A to H as in run 1
**Reviewer note:** the reviewer is the same AI session that wrote the story, so this is not an independent review. The check was made after the test plan and verification script were written, against the same worktree.
**Outcome:** PASS

## Review Diff - Run 2 vs Run 1

### Resolved since last run
1-M1 (bounds the schema does not state) - RESOLVED (named, constants, owner questions Q2 and Q4); 1-M2 (calendar check) - RESOLVED (rule text and AC3 rows); 1-M3 (own `__proto__` key) - RESOLVED (state written as JSON text; test T10 asserts the written file really holds the own key before running); 1-M4 (script cannot be pointed elsewhere) - RESOLVED (temporary folder copy; AC9)

### Still open
None.

### New findings
- **[2-L1]** C - AC6 says "at most 9 C30 lines per story". A record-level failure (not an object, or more than 8 entries) stops the walk, so the real maximum is 8 lines (8 bad entries) or 1 line (a record-level failure). The story keeps the looser "at most 9" and the test asserts exactly 8 lines for a record with 8 bad entries and exactly 1 line for a record with 9 entries. Acknowledged, no change to the story.
- **[2-L2]** E - The hash bound 128 is above a 64 character SHA-256 digest; the real length of the printed hash was not measured because no record has `ruleFile` yet. Put to the owner within Q2.

## Summary

0 HIGH, 0 MEDIUM, 2 LOW (acknowledged). **Outcome:** PASS. Nothing open.
