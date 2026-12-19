# Review Report: gac-s10c3b (continuous integration, advisory report of the organisation's rules judged by the base branch file) — Run 8

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c3b.md`
**Date:** 2026-12-19
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey, skills or journeys route test file in scope)
**Numbering:** run 8 for this story; the predecessor is `review/gac-s10c3b-review-7.md` (2 HIGH, 7 MEDIUM, 5 LOW). Sources checked in this worktree: `src/enforcement/governance-package.js`, `src/enforcement/working-copy-rules.js`, `src/enforcement/cli-outer-loop.js`, `src/enforcement/tenant-rules.js`, `bin/skills`, `.github/workflows/assurance-gate.yml`, `governance/check-list.json`, `scripts/check-gate-list.js`, the sibling story `stories/gac-s10c3a.md`, `reference/gac-s10-group2-owner-confirmations.md` and `CLAUDE.md`. Limit of this review: `src/enforcement/base-rules-reader.js` and `scripts/read-base-rules.js` are not present in this worktree (only the sibling story text describes them), so the reader's five outcomes (`bytes`, `absent`, `ref-unavailable`, `not-a-file`, `too-large`) were checked against gac-s10c3a's text, not against code.
**Outcome:** PASS (0 HIGH, 4 MEDIUM, 6 LOW). Both run 7 HIGH findings are resolved and verified against code. Four MEDIUM items remain, all exact-text or testability gaps created or left by the edits; none needs structural rework. One of them (8-M3) needs the owner's one-line confirmation.

## Run 7 findings: verification

| Run 7 finding | Status | Evidence |
|---|---|---|
| 7-H1 (count 21 should be 14) | RESOLVED | Independent recount of `governance/check-list.json` (124 entries): exactly 14 entries have CI evidence containing the `assurance-gate.yml` line 180 `child.spawnSync('node', ['bin/skills', 'validate', '--story', storySlug, '--ci'] ...)` (each paired with line 161 `continue-on-error: true`). 19 entries cite `assurance-gate.yml` in some way, so the selector matters: the other 5 cite line 66 (`run-assurance-gate.js`) and must NOT change. The story's text now reads "the line that spawns `bin/skills validate --story` (14 entries at the time of writing; the test selects them by that evidence, not by a fixed number)", which selects exactly the 14. The Architecture Constraints bullet says "whose CI evidence is the H-gate step" with 14, consistent with AC12. See 8-L1 for a precision point. |
| 7-H2 (no `H2 PASS` line exists) | RESOLVED | Verified shape in `cli-outer-loop.js`: `validate(..., settings)` for `definition-of-ready` returns `withChecks(DOR_CHECKS, ...)`, so `result.checks` is an array of `{ id, name, result, detail? }` with `id` in `H1, H2, H3, H4, H5, H6, H7, H8, H8-ext, H9`, `result` one of `pass`, `fail`, `not-run`, and `detail` (set only on `fail`) holding the validator's own `stderr`. The three H2 texts are at exactly lines 628, 674 and 691 as cited. For a story that passes H2 but fails H5, H2 is `pass` (check index before the failed one); for an H1 failure H2 is `not-run`; for the header-less case at platform floor `skip('H2')` makes it `not-run` and the story's `H2 not checked` applies. The new text ("taken from the `checks` array ... H2 FAIL text ... `H2 PASS` ... `H2 not checked` ... A failure of any other check ... is never printed") is correct. AC1, AC2, AC13 quote the lines. |
| 7-M1 (exact lines, AC8 failing rows) | RESOLVED, with 8-M1 and 8-M2 | The version line per row, the not-a-file line, the too-large reason, the head reasons and "three failing rows" are all stated and consistent between the table, the Report lines bullet, AC4, AC6 and AC8. Two gaps remain (8-M1, 8-M2). |
| 7-M2 (rejections thrown away) | RESOLVED | `judgeRuleBytes` returns `rejections` on `valid` only; `loadWorkingCopyRules` returns the same object minus it; AC14 says "identical apart from the extra `rejections` field". Verified the interpreter's `reject()` shape is `{ setting, given, floor, reason }` (`tenant-rules.js` line 166), the loader today drops it (`working-copy-rules.js`), and a malformed result carries `hash`. See 8-M4 and 8-L3 for what is printed. |
| 7-M3 (stream, local wording, empty base ref) | RESOLVED, with 8-M2 | "all report lines are in the returned `stderr`, one per line ... `stdout` is empty"; "unset or empty"; gac-s10c1b's lines not repeated. Local failing lines still lack text (8-M2). |
| 7-M4 (no DoR file) | RESOLVED | Exact line and AC10b added. See 8-L4 for the signed-off edge. |
| 7-M5 (exit code cases, test repository, half report) | RESOLVED | AC9 has both exit cases; AC10 says the report is built completely first; the Test repository bullet lists the copied files (`bin`, `src/enforcement`, `scripts` including `scripts/read-base-rules.js`, `governance`, `.github/pipeline-state.json`, `artefacts/f/dor/<slug>-dor.md`, the story copy). `checkHGates` reads `.github/pipeline-state.json` (signed-off branch, returns `SKIP — dorStatus is signed-off for <slug>` then `[skills-validate] Results: 9 passed, 0 failed`) and `artefacts/*/dor/<slug>-dor.md`, matching the story. |
| 7-M6 (judging call) | RESOLVED | The exact call `validate(dorPath, 'definition-of-ready', repoRoot, undefined, settings)` matches the real signature `validate(artefactPath, gateName, repoRoot, context, settings)`; floors come from `loadPlatformFloors` (the platform install). |
| 7-M7 (behaviours beyond approved decisions) | NOT RESOLVED | The story says they are "listed for the owner in `reference/gac-s10-group2b-owner-confirmations.md`". That file does not exist in this worktree (`reference/` holds `gac-s10-group2-owner-confirmations.md`, `gac-s10-group-owner-confirmations.md` and others; only story files mention `group2b`). See 8-M3. |
| 7-L1 (stale 217 of 786) | OPEN | Text still says "about 217 of 786 existing files" (7-L1 measured 166 of 796). Carried as 8-L2. |
| 7-L2 (abbreviations) | OPEN | Carried as 8-L2. |
| 7-L3, 7-L4, 7-L5 | OPEN | Carried in 8-L5. |

## Verified facts (claims that are correct)

- `.github/workflows/assurance-gate.yml` line 161 `continue-on-error: true`, line 180 the `spawnSync`; `checkHGates` calls `validate(dorPath, 'definition-of-ready', repoRoot)` with three arguments, so organisation settings never reach it and the report cannot change its exit code. `bin/skills` line 39 shows the existing `validate <path> <gate>` mode uses `thresholdRules`; the `--story --ci` branch is separate and is where the report is added.
- The DoR lookup is inline in `checkHGates` today (a real extraction, covered by AC14's "same result for a fixed set of stories").
- The decision table covers every one of gac-s10c3a's five reader outcomes; the too-large fold into malformed matches owner decision C3; the wrapper matches C4 and AC10.
- AC1 and AC2 arithmetic holds: story B has four `**ACn:**` criteria, three in Given/When/Then; minimum 4 gives `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)` (line 691 template); platform minimums 3 and 3 give H2 `pass`.
- No hard-wrapped prose; no personal names or private paths in the PUBLIC-repository wording.

## HIGH findings — must resolve before /test-plan

None.

## MEDIUM findings — resolve or acknowledge in /decisions

- **[8-M1]** C — The story does not say whether the H2 line is printed on the three failing rows, so the "last line" wording of the Report lines bullet contradicts AC5 and AC6. The bullet says "The last line is about the acceptance criteria check (H2 ...)" for every report, but on the rows where nothing was judged (both bad, not a file, ref unavailable) there is no judged result: the version line says `judged none`. Is the final line then `FAIL ...` or an H2 line (which would be judged by what, the platform values)? AC5 and AC6 say only that the report "prints" the FAIL line. A test cannot assert the last line of a failing report.
  Fix: in the Report lines bullet, replace "The last line is about the acceptance criteria check (H2, hard check 2 of the definition of ready), taken from" with "On every row where something was judged (valid base, absent base, repair row, local run) the last line is about the acceptance criteria check (H2, hard check 2 of the definition of ready), taken from", and add at the end of the bullet's row-lines sentence: "On the three failing rows (both bad, not a file, ref unavailable) nothing is judged, no H2 line is printed, and the `FAIL` line is the last line of the report." Add to AC4, AC5 and AC6: "and it is the last line".
- **[8-M2]** C — A local run's failing lines have no exact text, so AC7 cannot be asserted for the malformed and folder rows. The table gives a local run only a version line (`judged checked-out governance/tenant-rules.json hash <hash or none> (local run)`); AC7 says "reports the failure for the malformed file and the folder" without any words. The both-bad line names a base file, which a local run does not have. Also unstated: whether the H2 line follows (by 8-M1's rule it should not, nothing is judged on a failing file).
  Fix: add to the Report lines bullet: "A local run whose checked-out file is malformed prints, after the version line, `ADVISORY (organisation rules): FAIL checked-out file is malformed: <reason> (local run)`; one that is a folder or link prints `ADVISORY (organisation rules): FAIL checked-out file could not be read: not-a-file (local run)`; in both cases the version line is `judged none governance/tenant-rules.json hash <hash or none> (local run)` and no H2 line follows. A valid or absent file continues to the H2 line." Replace AC7's "reports the failure for the malformed file and the folder" with those two exact lines.
- **[8-M3]** Scope, OWNER DECISION — The pointer to the owner's confirmation file is broken, so the six behaviours beyond the approved decisions are still unconfirmed. The "Review findings answered" section says 7-M7 is "listed for the owner in `reference/gac-s10-group2b-owner-confirmations.md`"; that file does not exist in the repository (checked `reference/`). The same wrong pointer is also in gac-s10b2b1, gac-s10c4a and gac-s10c4b. The six items are: an absent base is judged by the platform values and a head file added by the pull request is not applied; a folder or submodule base is reported failing and not judged by the head; the repair row prints the head's rejected settings; a local run judges the checked-out file; the `H2 not checked` wording; the version line names a hash even when nothing was judged.
  Fix: either create the file with these six items and a recommendation each (recommendation: accept all six as written; consequence of no: a one-sentence change to one table row or line each) and have the owner confirm, or change the sentence to name an existing file. Until confirmed, `/test-plan` can proceed on the stated text, but the DoR must not be signed with the file missing. This is the only item in this report that needs the owner.
- **[8-M4]** C, E — The `rejected in the head file: <setting>, <given>, <floor or none>` line prints a value taken from the file's text, which contradicts the story's own "never raw file text" rule and can break the one-line-per-rejection format. `given` is `givenOf(value)` in `tenant-rules.js` (lines 152 to 164): a string is cut to a fixed number of code points but not escaped, an object becomes its JSON text, cut. A head file value that is a string holding a newline and the text `ADVISORY (organisation rules): H2 PASS` would put a forged line in a public CI log, and the Security NFR ("only the hash and reason are printed, never raw file text") and the Report lines bullet's last sentence ("Only the hash and reason are printed, never raw file text") are false for this line. The rejected line is a head-file-only line, but the head is exactly the part a pull request author controls.
  Fix: add to the Report lines bullet: "In a rejected line, `<given>` is printed as the JSON text of the value (`JSON.stringify`), so a line break or control character in the file's text appears as an escape and never as a new line; the interpreter has already cut it to a short length." Change the last sentence of the bullet and the Security NFR to "Only the hash, the reasons and, for a rejected setting, the short escaped value the interpreter recorded are printed, never other file text." Add to AC3: "and a head value holding a line break is printed on the one line, escaped".

## LOW findings — note for retrospective

- **[8-L1]** C — AC12 and the check list bullet should name the selector as the evidence line's text, not its number, because line 180 moves when the workflow changes (no edit is planned, but the test should not hard-code `180`). State: "selected by an evidence entry whose file is `.github/workflows/assurance-gate.yml` and whose text contains `'validate', '--story'`". This also excludes the 5 entries that cite line 66.
- **[8-L2]** C — Carried: "about 217 of 786" is stale (166 of 796 at 2026-12-19); replace with "a minority of existing files (the count changes as files are added)". Expand abbreviations at first use per the repository writing standard: `H-gate`, `6-M3`, `7-M1`, `7-H2`, `6-M5`, `6-M7`, `C1 to C4` (owner decisions, Part C of `reference/gac-s10-group2-owner-confirmations.md`), `AC1b`, `story B`.
- **[8-L3]** C — "A `null` floor (a mode or the note) is printed as `none`" is incomplete: `reject()` also records a `null` floor for non-floor reasons such as a threshold that "must be a whole number" (`tenant-rules.js` line 172). Reword to "a `null` floor (any rejection that has no platform floor) is printed as `none`".
- **[8-L4]** C — AC10b says the exit code is "that of `checkHGates` (1)". That holds only when the slug is not a signed-off story in the state file (a signed-off story returns the SKIP branch with exit 0 before the DoR lookup). State "a slug that is not signed off in `.github/pipeline-state.json`".
- **[8-L5]** C — Carried from run 7 and still open: AC1 should assert the literal hash of `tests/fixtures/gac-s10c-tenant-rules-raised.json` (recorded once in the test) rather than a hash recomputed by the same function; the story still says "the report builds the ref itself" only implicitly (it consumes the five outcome objects of gac-s10c3a and builds `origin/<GITHUB_BASE_REF>`); and the valid-base row does not print the base file's own rejected settings, so a reviewer sees no sign that a base setting below the floor was clamped (acceptable, but say so). The result's `checks` entry is also best described by name: the H2 text is the `detail` of the `checks` entry with `id` `H2`; add "when the result has no `checks` array the line is `H2 not checked`".
- **[8-L6]** E — The Dependencies line "Upstream: gac-s10c3a; gac-s10a1, gac-s10a2, gac-s10c1b - merged" reads as if gac-s10c3a is merged. In this worktree its implementation files are absent. Write "gac-s10c3a (merged first, per the Architecture Constraints); the others are merged".

## Decision table and AC consistency check

| Row (table) | Version line (bullet) | Other lines (bullet) | AC | Consistent |
|---|---|---|---|---|
| valid base | `judged base origin/<ref> hash <hash>` | H2 line | AC1, AC1b | yes |
| absent base | `judged base origin/<ref> hash none` | not-applied line if head present, H2 line | AC2 | yes |
| malformed base, valid head | `judged head ... hash <head hash>` | rejected lines, H2 line | AC3 | yes (see 8-M4) |
| malformed or too-large base, bad head | `judged none origin/<ref> hash <base hash or none>` | `FAIL base file ...; head file ...` | AC4, AC6 | yes; last line unstated (8-M1) |
| not a file base | `judged none origin/<ref> hash none` | one `FAIL ... not-a-file` line | AC6 | yes; last line unstated (8-M1) |
| ref unavailable | `judged none origin/<ref> hash none` | `FAIL the base branch could not be read; re-run this job` | AC5 | yes; last line unstated (8-M1) |
| local run | `judged checked-out ... (local run)` | failing lines undefined | AC7 | no (8-M2) |
| no DoR file | none | single line | AC10b | yes |
| fault | none | single line | AC10 | yes |

AC8 now says "three failing rows", matching the table. AC9 and AC10 never change the exit code. AC11 (environment variables) is testable. AC14 is testable by feeding the same bytes to both functions.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS (every run 6 and run 7 finding is mapped; the owner-confirmation pointer is broken, 8-M3) |
| Scope integrity | 3 | PASS (nothing out of scope; six behaviours still await owner confirmation, 8-M3) |
| AC quality | 3 | PASS (8-M1, 8-M2, 8-M4 exact-text gaps, addressable without rework) |
| Completeness | 4 | PASS (check list count and selector correct; DoR-missing, fault and exit code cases covered) |

Category E: ADR-013 respected (interpretation in `src/enforcement/`, settings in the fifth parameter, floors from the platform install). One interpreter rule satisfied by `judgeRuleBytes`. Injectable adapter rule (D37): the adapter, its throwing default and wiring belong to gac-s10c3a; this story receives `readBaseBranchFile` as a parameter, which is correct. Categories F, G, H: N/A.

## Readiness for /test-plan

Ready once the four MEDIUM items are applied or acknowledged: 8-M1, 8-M2 and 8-M4 are exact-text edits that can be made in one pass (about six sentences and the wording of AC3, AC4 to AC7, AC10b); 8-M3 needs the owner's one-line confirmation and the missing reference file to be written. No HIGH finding blocks. LOW items do not block.

## Summary

0 HIGH, 4 MEDIUM, 6 LOW. **Outcome:** PASS.
