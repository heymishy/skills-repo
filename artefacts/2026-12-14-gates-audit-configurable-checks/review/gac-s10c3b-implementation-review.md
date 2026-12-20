# Implementation review: gac-s10c3b (advisory continuous integration report of the organisation's rules)

**Reviewer:** an independent agent (not the builder), 2026-12-21, on commit 8c3b10b6b of `feature/gac-s10c3b`.
**Verdict:** PASS with findings. No HIGH finding. 30 mutation checks were run; 26 were killed and 4 survived. Three survivors were killed by new tests (T73 to T75) and re-run; the fourth is an equivalent mutant.

## Spec and quality review

All 16 acceptance criteria (AC1 to AC14, AC1b, AC10b) were checked against the code and the story's exact report lines: no violation found. The report is interpreted only through `judgeRuleBytes` and `loadWorkingCopyRules` (ADR-013, architecture decision record 13); only the hash, the reasons and the escaped rejected value are printed; `bin/skills` always exits with the exit code of `checkHGates`; the check list diff changes only the `ci.note` of the 14 entries selected by evidence; the workflow is not edited.

| Severity | Finding | Handling |
|---|---|---|
| MEDIUM | Escaping of the line separators U+2028 and U+2029 was untested (mutation M25 survived) | Fixed: test T74 |
| MEDIUM | A local run with only `GITHUB_HEAD_REF` set was not tested (M12 survived) | Fixed: test T73 |
| LOW | The no-definition-of-ready line in a local run was not pinned (M28 survived) | Fixed: test T75 (no suffix) |
| LOW | Cutting the validator's H2 text to its first line (M27 survived) | Equivalent mutant: the validator's H2 text is a single line; left as defence |
| LOW | In the repair row the head file is read a second time to obtain the rejections | Recorded in the plan; no ADR-013 breach; the gap is trivial in CI |
| LOW (owner note) | AC10 says "git cannot be started" prints the could-not-be-produced line; the merged reader (gac-s10c3a) returns `ref-unavailable` for a git that does not start, so the report says the base branch could not be read and the exit code is unchanged | Test T49 is built to the real behaviour; the fault line is proved by T50 (reader unwired) and T35 (reader throws). The story text or the reader needs an owner decision |

## Mutation checks

| # | Mutation | Result | Killed by |
|---|---|---|---|
| M1 | Valid base judged by head settings | killed | T1 to T5, T30 |
| M2 | Drop the not-applied note | killed | T6, T8, T53 |
| M3 | Repair row prints the base hash | killed | T9, T10, T11, T19, T28, T54 |
| M4 | Too-large treated as ref-unavailable | killed | T18 to T20, T58, T59 |
| M5 | Drop rejected-value escaping | killed | T10 |
| M6 | Print null floor instead of none | killed | T10, T40 |
| M7 | Drop the local run suffix on the H2 line | killed | T25 |
| M8 | Apply the raised head file for an absent base | killed | T6, T53 |
| M9 | Report changes the exit code in `bin/skills` | killed | T46, T48, T49, T55 |
| M10 | Remove the fault line in the catch | killed | T50 |
| M11 | H2 line on a both-bad row | killed | T12 to T15, T18, T20 |
| M12 | Read `GITHUB_HEAD_REF` when the base ref is unset | survived, then killed by T73 | T73 |
| M13' | Alter the check list sentence | killed | T65 |
| M14 | Drop rejections from `judgeRuleBytes` | killed | T9, T10, T37, T40, T54 |
| M15 | Add rejections to the loader result | killed | T36, T39 |
| M16 | H2 line on the not-a-file row | killed | T16, T17, T56, T57 |
| M17 | Ref unavailable reported as malformed | killed | T21, T22, T49, T55 |
| M18 | Empty base ref not treated as local | killed | T27, T61 |
| M19 | H2 not run printed as pass | killed | T31 |
| M20 | Lookup takes the last match | killed | most tests |
| M21 | Report in stdout instead of stderr | killed | most tests |
| M22 | Absent base version kind head | killed | T6, T7, T8, T28, T32, T47 |
| M23 | Both-bad row hash always none | killed | T12 to T15, T28 |
| M24' | Report printed before the `checkHGates` output | killed | T46, T47, T49, T51 to T61, T63 |
| M25 | Drop U+2028 and U+2029 from the escape | survived, then killed by T74 | T74 |
| M26 | Wrong text for an absent head | killed | T13, T20 |
| M27 | H2 text not cut to its first line | survived (equivalent mutant) | none |
| M28 | Suffix added to the no-definition-of-ready line in a local run | survived, then killed by T75 | T75 |

Re-run after the fixes: M12, M25 and M28 each fail the new test (T73, T74, T75 respectively); the story test file passes 78 of 78.

## Follow-up after merging master (2026-12-21)

PR CI failed at T66 after master moved: another story (gac-s10b2b2) re-pointed 14 citation line numbers in `governance/check-list.json`, and T66 compared them with the frozen copy. Fix, tests only: T66 now ignores `line` and `text` of citations of files this story does not change (their line numbers are guarded by `scripts/check-gate-list.js`, T64) and compares every other field of every entry in the frozen copy; a removed entry still fails. T65 no longer compares the old note text (it checks the sentence, one space before it and a non-empty note before that). T71 finds the workflow step by content, not by line number. Mutation re-run against T66, each killed: a non-note field of a non-selected entry, a note of a non-selected entry, a deleted entry, a non-note field of a selected entry, the sentence on a non-selected entry; the sentence removed from a selected entry is killed by T65; an unrelated citation line re-point is (intentionally) not killed. Entries other stories add later are not compared. The story file passes 78 of 78 in about 6 seconds alone on the merged tree.
