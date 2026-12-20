# Implementation review: gac-s10c3a, read the rule file from the base branch for the continuous integration report

**Reviewed commit:** a64bac0d8 on `feature/gac-s10c3a`. **Reviewer:** an independent review agent (separate from the builder). **Verdict:** PASS, no HIGH or MEDIUM findings.

**Scope checked:** `src/enforcement/base-rules-reader.js`, `scripts/read-base-rules.js`, the one added line in `bin/skills`, and the 44 tests in `tests/check-gac-s10c3a-base-rules-reader.js` (41 numbered tests plus N1 to N3, as the test plan says). The story test passed 44 of 44 on the unmutated tree and the tree was clean after the last mutation run.

**Acceptance criteria:** AC1 (unresolvable ref and missing `--ref` exit 2, T14 to T16), AC2 (absent exits 1, a fault exits 2, T17 to T19), AC3 (a failing `git show` or size call is `ref-unavailable`, plus a real repository with the blob removed, T8, T9, T20), AC4 (bytes unchanged from a sub-folder, byte order mark, invalid UTF-8, no added newline, T13, T21, T22), AC5 (folder, submodule, link give `not-a-file` and exit 3, T24 to T26), AC6 (2 MB is `too-large` and exit 4, exactly 1048576 bytes is read, T28 to T30), AC7 (exact unwired message, T2), AC8 (child process in a temporary install returns two different results for two refs, plus the source read of `bin/skills`, T32 to T34), AC9 (the git calls appear once, the script holds none of the git words, T35, T36) are each met and each has a named test.

**Contract:** the builder commit (a64bac0d8 against its parent) changes exactly the four contracted files: the new module, the new script, one line in `bin/skills`, and the test (two lines, see the deviation below). The local `origin/master` ref is stale, so a diff against it also lists the earlier gac-s10b2a and sign-off commits that this branch is based on; none of those belong to this story. The workflow file, `scripts/read-base-flag.js` and `governance/check-list.json` are untouched. No network call. Comments name behaviour only and describe no security weakness.

**Deliberate deviation (accepted):** T36 scopes the check that nothing requires `scripts/` to `src/enforcement/`, because `src/modules/incident-recorder.js` already requires `../../scripts/lib/incident-store` and predates this story. The story's own constraint is about the reader layer, so the narrowing is sound.

## Mutation checks (each source file restored with `git checkout --` after each run)

| Mutation | Result | Tests that failed |
|---|---|---|
| M1 drop `--full-tree` | killed | T4, T21 |
| M2 drop `-z` | killed | T4 |
| M3 accept only mode 100644 | killed | T6, T27 |
| M4 treat 160000 as a file | killed | T6, T25 |
| M5 limit off by one (`>=` instead of `>`) | killed | T7, T29 |
| M6a drop the null-status check in the default runner | SURVIVED (equivalent) | none |
| M6b treat a null status as success in `ok` | killed | T11, T18 |
| M7 non-numeric size falls through | killed | T12 |
| M8 decode the bytes to a utf8 string | killed | T13, T21 |
| M9a drop the dash-leading ref refusal in the module | SURVIVED | none |
| M9b drop the dash-leading ref refusal in the script | SURVIVED | none |
| M10 script exits 1 on a fault | killed | T19 |
| M11 script prints a trailing newline | killed | T21, T22, T23, T27, T29 |
| M12 unwired default returns null instead of throwing | killed | T2, T33 |
| M13 `wireBaseRulesReader` ignores the ref | killed | T32, T33 |
| M14 script holds a git word | killed | T35 |
| M15 remove the `bin/skills` wiring | killed | T34, T41 |
| M16 ignore a failing size call | SURVIVED (equivalent) | none |
| M17 ignore a failing `git show` | killed | T8, T11 |

Survivors explained: M6a is equivalent because a null status can never equal 0, so `ok` already treats it as a failure and the explicit check in the runner only normalises the shape. M16 is equivalent because a failed size call leaves empty output, which the non-numeric check right after it turns into `ref-unavailable`. M9a and M9b are not equivalent in source but are in observable behaviour: a ref starting with a dash is refused by `git rev-parse --verify` in step 1 anyway, so the exit code (2) and the empty standard output are the same with or without the explicit refusal. The refusal is defence in depth.

## Findings

- LOW: the dash-leading ref refusal (module and script) is not pinned by any test that can tell it from git's own rejection (M9a and M9b survive). T15 only checks exit 2 and empty output, which hold either way. A cheap pin would be a recording `run` double that accepts every call, asserting `readBaseFile('-x', ...)` returns `ref-unavailable` and makes zero calls, plus a script assertion on the usage line on standard error. Not blocking.
- LOW: M6a and M16 are equivalent mutants, so the null-status line in the default runner and the `ok(sized)` check are belt and braces. No action.
- LOW (process): the module and script have CRLF line endings in the working tree; programmatic edits to them must keep them, as noted in the earlier review.
- LOW (process): the local `origin/master` ref was stale during review, so `git diff --stat origin/master` is misleading until fetched; compare against the parent of the builder commit instead.
- LOW (process): the shared scratchpad directory was used by a second concurrent review run, which overwrote a mutation runner script mid-run and ended this review's first runner early; mutations M16 and M17 were re-run from a separately named script and the tree was verified clean afterwards.

No fixes were required, so no tests were added and no mutation re-run after fixes was needed.

## Fixes after review

The first LOW finding (the dash-leading ref refusal was not pinned) was fixed by adding T15b to the test file: it asserts that `readBaseFile('-x', ...)` makes zero git calls and that the script prints a usage line (not git output) and exits 2. Mutations M9a (refusal removed from the module) and M9b (refusal removed from the script) were re-run against the new test and both are now killed (T15b fails, 44 passed and 1 failed each). M6a and M16 remain equivalent mutants. The story test file now holds 45 tests.

## Speed fix after the full suite timed out the story test file

The suite runner gives each test file 120 seconds and the story file took about 150 seconds under load (the nested run of `tests/check-gac-s10c1b-cli-thresholds.js` in T40 alone took over 100 seconds). The file now runs alone in about 20 seconds. Changes, all in the test file only (no source or script behaviour changed, all 45 tests and every assertion kept): the temporary repositories write their settings straight into the repository config and set the branch name without separate git processes; the empty repository is copied from one template built once; the wiring test copies only the three files the child process needs instead of whole folders; the two older base flag test files in T38 are started when the file loads and awaited, so their run time overlaps the other tests; and T40 no longer nests the minute-long command line threshold file (the suite already runs it) but pins that the working-copy report lines in `bin/skills` are present exactly once and unchanged, with the nested run still available by setting `GAC_NESTED_CHECKS=1`. That T40 change is a deliberate reduction of what T40 runs and is reported to the owner. Mutations M9a, M9b, M1 (drop `--full-tree`), M3 (accept only mode 100644), M5 (limit `>=`) and M11 (trailing newline) were re-run against the faster file and all are killed.
