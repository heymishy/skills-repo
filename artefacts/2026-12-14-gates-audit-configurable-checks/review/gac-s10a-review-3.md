# Review Report: Hold the platform floors as data and read an organisation's rule file text against them — Run 3

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey.js, skills.js or journeys.js test file in scope)
**Outcome:** PASS (no HIGH; four MEDIUM, one of which is the size of the story)

## Review diff against runs 1 and 2

| Earlier finding | Status in run 3 (checked against the real code) |
|---|---|
| 1-H1 floors file fail open | Resolved. `LAST_RESORT`, AC11, AC12. Verified: `governance/platform-floors.json` does not exist yet and the three literal 3s are at `src/enforcement/cli-outer-loop.js` lines 230, 647 and 664, as the story says. |
| 1-M1 interface and call sites | Resolved. Call sites verified: `gate-check-results.js` 187, `journey.js` 2807, `cli-gate-advance.js` 217, `bin/skills` 36, `governance-package.js` 293. No sixth caller outside tests. |
| 1-M2 combination rule, 1-M3 hash input, 1-M5 touchpoints | Resolved, with one unverified claim (3-L1). |
| 1-M4 AC7 not testable (fixture) | Resolved. Verified by running the unchanged validator over every `artefacts/*/dor/*-dor.md`: 786 files, 322 pass, 52 stop at H2, so AC15's floor of 40 matching entries and 5 H2 failures is reachable today. |
| 2-M1 `context` is a truthiness flag | Resolved by the separate fifth parameter and AC13b. Verified: `validateBranchComplete(resolved, repoRoot, context)` and `checkSkip` test `context` for truthiness. |
| 2-M2 size on raw bytes | Resolved (size after normalisation, AC7 CRLF case). |
| 2-M3 fixture keyed on stories | Resolved (keyed on DoR files, both hashes, coverage floor). |

## HIGH findings — must resolve before /test-plan

None.

## MEDIUM findings — resolve or acknowledge in /decisions

- **[3-M1]** C — AC13 asserts two messages from one story. "a story with 3 acceptance criteria fails ... the definition-of-ready check H2 with the messages `minimum 4 ACs required, found 3` and `fewer than 4 ACs in Given/When/Then format (found 3)`". H2 returns at its first failure (`cli-outer-loop.js` lines 645 to 669): a story with 3 criteria and settings of 4 and 4 returns only the first message; the second can appear only for a story with at least 4 criteria of which fewer than 4 are in Given/When/Then format. As written the AC cannot pass and a test plan cannot be derived from it. Fix: split into three ACs (definition-complete with 4; H2 criteria count with 4; H2 Given/When/Then count with 4, naming a fixture story that has 4 criteria and 3 in Given/When/Then form) and delete the "3 criteria fails both" wording.
  Risk if proceeding: the test plan invents the fixture and the sibling stories (gac-s10c1 AC2, AC6, AC7; gac-s10c3 AC1) copy the same impossible scenario (see 3-H1 in gac-s10c1 and gac-s10c3).
- **[3-M2]** C — Gate name list for settings is inconsistent with the other stories. This story says "Only the `definition-complete` and `definition-of-ready` gates read `settings`". gac-s10c1 says the command line reads it for `dor-signed-off`. `validate()` treats `dor-signed-off` and `definition-of-ready` as the same code (`cli-outer-loop.js`, the fall through after the six named gates). State that both names read `settings` and add the alias to AC13 or AC13b, otherwise a literal implementation keyed on the string `definition-of-ready` leaves `gate-advance` on defaults.
- **[3-M3]** C / D — Fail-closed inconsistency for a partly bad modes file. The story says "every stage (or the stage with the bad value) is treated as `block`" and AC12 says "every affected stage". The existing `readCheckModes` (`gate-check-results.js` lines 39 to 60) and gac-s10c2 AC5 make every stage `block` when any stage is invalid. Choose one rule and say it in AC12; the test plan cannot pass both.
- **[3-M4]** Sizing — 18 acceptance criteria (AC1 to AC16 plus AC13b) in three different deliverables: the pure function (AC1 to AC10, AC16), the loader (AC11, AC12) and the validator change with the frozen fixture and check-list edits (AC13 to AC15). The second and third are the part that touches pass or fail verdicts of every existing story and needs its own review attention. Proposed split in the summary of this run: `gac-s10a1` (pure function, 11 ACs after merging AC3 and AC4) and `gac-s10a2` (loader, `settings` parameter, templated messages, fixture, check-list, 8 ACs). Either is one pass.
  Risk if proceeding: one builder and one reviewer carry 18 ACs including a tokenizer, a fixture generator and a check-list edit.

## LOW findings — note for retrospective

- **[3-L1]** D — "the H2 line appears at lines 1146 and 1189 and the definition-complete line is quoted too". Those line numbers are lines of `governance/check-list.json`, not of the validator; and `check-list.json` does not quote the `DEFINITION_COMPLETE FAIL` line at all (grep finds only the two H2 quotes). The touchpoint is smaller than stated for definition-complete; the quote lines for H2 are correct. Reword so a builder does not search for a quote that is not there.
- **[3-L2]** C — AC5 and AC7 are tables of inputs each with its own expected reason. They are acceptable as table-driven tests, but AC7 holds eight malformed cases plus three size scenarios; say "each case is one row of one table-driven test" so the DoR counts one outcome per row.
- **[3-L3]** C — AC15 will erode: the fixture pins hashes of living story and DoR files. If those files are edited the matching count falls toward the floor of 40; say who regenerates it and when (a deliberate reviewed act is stated, the trigger is not).
- **[3-L4]** E — The value guard for an invalid `settings` entry is the last resort 3, not the platform floor. If the platform later raises a floor to 5 and a caller passes `NaN`, 3 applies (accepted as 2-L4); say it also in the AC so the test pins it.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS (epic, discovery, benefit-metric referenced; Metrics 2, 5 and the Tier 3 row named with a mechanism) |
| Scope integrity | 4 | PASS (nothing out of scope implemented; out of scope names later stories) |
| AC quality | 3 | PASS at the threshold (3-M1 AC13 cannot pass as written; 3-M4 size) |
| Completeness | 4 | PASS (3-L1) |

Category E (architecture): ADR-012 and ADR-013 respected; the pure module plus loader keeps file access out of the interpretation. No guardrail violated. Category F, G, H: N/A.

## Readiness for /test-plan

Ready after named edits: 3-M1 (rewrite AC13), 3-M2 (alias), 3-M3 (one rule), and the split in 3-M4 if the owner accepts it.

## Summary

0 HIGH, 4 MEDIUM, 4 LOW.
**Outcome:** PASS — no criterion below 3 and no HIGH finding; resolve 3-M1 and 3-M3 before the test plan because they change what it asserts.
