# Implementation review: gac-s10c1b, apply an organisation's raised thresholds on the command line, advisory for its own rules

**Reviewed commit:** 3b03d5f13 on `feature/gac-s10c1b`. **Reviewer:** an independent review agent (separate from the builder). **Verdict:** PASS, no HIGH or MEDIUM findings.

**Scope checked:** the two call sites (`src/enforcement/cli-gate-advance.js` and `bin/skills validate`), the new loader `src/enforcement/working-copy-rules.js`, the check list edits and the 76 tests in `tests/check-gac-s10c1b-cli-thresholds.js`. The story test passed 76 of 76 on the unmutated tree and the tree was clean after every mutation run.

**Architecture constraints:** only `definition-complete`, `dor-signed-off` and `definition-of-ready` read the file; settings travel in the fifth parameter of `validate` and `context` is untouched (so `branch-complete` keeps its context); an unreadable or malformed file fails closed with exit code 8 before `validate` and `advance` run, with no platform value substituted; the exact sentences match the story; the printed hash comes from the shared interpreter over the raw bytes, so LF and CRLF forms agree; every line is prepended to the returned `stderr` string; no network call; only the hash and the reason are printed.

## Mutation checks (each source file restored after each run)

| Mutation | Result | Tests that failed |
|---|---|---|
| M1 loader read for all gates | killed | T6 to T17 |
| M2 settings via context instead of the fifth parameter | killed | T1 to T3, T22, T26, T46, T50, T57, T62 to T64, T66 |
| M3 malformed falls back to platform values | killed | T36 to T44 |
| M4 unreadable falls back to platform values | killed | T33 to T35 |
| M5 advisory sentence dropped from the no-file path | killed | T47, T48, T51, T52, T55, T56 |
| M6 hash over raw bytes | killed | T26 to T31, N3 |
| M7 `bin/skills` ignores the file | killed | T25, T28, T29, T35, T44, T53 to T56a |
| M8 lines written to process streams instead of returned | killed | T23, T24, T26, T27, T30 to T32, T45 to T49 and more |
| M9 decorate dropped on the pass path | killed | T23, T24, T27, T45, T47, T49, T51, N3 |
| M10 read from the current directory instead of `repoRoot` | killed | T1 to T3, T22, T26 to T33 and more |
| M11 `not-a-file` and `read-failed` swapped | killed | T33, T34, T35, L1 |
| M12 refusal checked after advance | killed | T33, T34, T36 to T43 |

Survivors: none. (A first M12 run was invalid because the file has CRLF line endings and the multi-line replace did not apply; the re-run with a single-line replace was killed.)

## Findings

- LOW: the check list pins the quoted `validate(...)` line number in `cli-gate-advance.js` (line 221 now), so an unrelated edit above it breaks the check; T64 and T65 guard this, as before the story. No action.
- LOW: a directory read failing with a code other than `EISDIR` is classed `not-a-file` only through the `statSync` fallback; correct and covered by T33 on Windows.
- LOW: the generic malformed reason 'it could not be understood' (used if the interpreter returns no notice) is not pinned by a test. Not reachable with the current interpreter. No action.
- LOW (process): `cli-gate-advance.js` and `governance/check-list.json` have CRLF line endings; programmatic edits must keep them.

No fixes were required, so no new tests were added and no mutation re-run after fixes was needed.
