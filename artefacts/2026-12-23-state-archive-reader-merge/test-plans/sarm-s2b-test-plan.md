## Test Plan: State-changing commands refuse on archived features, the integrity script checks the archive file, and trace validation sees archived tracks (sarm-s2b)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2b.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-23

Tests go in one new plain Node file, `tests/check-sarm-s2b-reader-merge.js`, picked up by `npm test` through `scripts/run-all-tests.js`, written failing first. It builds throwaway repository roots in a temporary folder (an active file, an archive file, an `artefacts/` folder, and a copy of the scripts under test where a script resolves its root from its own location) and removes them at the end. The commands are called with the temporary root; scripts and `bin/skills` run as child processes. No test touches the real state file. Tests that read committed files normalise CRLF to LF.

Common fixture: feature `FA` (active only, story `FA-1`), feature `FX` (archive only, flat story `FX-1`, track `short`, artefact folder without a discovery file), feature `FS` (archive only, track `standard`, artefact folder without a discovery file), feature `FP` (in both files, active copy holds `FP-1`, archive holds `FP-2` in the `completedStories` format).

## AC Coverage

| AC | Test | Expected (failing first because) |
|----|------|----------------------------------|
| AC1 | T1: `advance` on `FX` | exit 8, message names the feature and the archive file; both files byte-identical (fails today: "Feature not found") |
| AC1 | T2: `advance` on `FP-2` (story only in the archive, feature active) | exit 8, no second copy of the story, files unchanged (fails today: story created) |
| AC1 | T3: `gateAdvance` on `FX` | exit 8, files unchanged |
| AC1 | T4: `init` with slug `FX` | exit 2, message as above, files unchanged (fails today: creates a second `FX`) |
| AC1 | T5: `advance`, `gateAdvance` and `init` on `FA` and on a new slug | exactly as before |
| AC1 | T6: `node bin/skills advance` run as a child process on `FX` | same exit code and message |
| AC2 | T7: `pipeline-state-writer.js` for `FX` | refuses, writes nothing; for `FA` writes as before |
| AC2 | T8: `review-server.js` `POST /advance` for `FX` | 4xx, same message, files unchanged; `FA` still 200 |
| AC3 | T9: `validate-trace.sh` on a temporary repository with `FX` | discovery check passes (fails today: missing `discovery.md`) |
| AC3 | T10: the same with `FS` (archived standard track, no discovery file) | the check still fails |
| AC3 | T11: no archive file | as before |
| AC3 | T12: the same three for `validate-trace.ps1` | skipped with a stated reason where PowerShell is not available; otherwise as T9 to T11 |
| AC4 | T13: integrity script on a root with a valid archive | exit 0; reports the archive checked once |
| AC4 | T14: archive not valid JSON; `features` not an array; an entry with no slug; a slug in both files that is not a partial archive | each exits 1, message names `.github/pipeline-state-archive.json` |
| AC4 | T15: no archive file | as before, exit 0 |
| AC4 | T16: an archived story whose counts would fail the per-story rule | not reported |
| AC4 | T16b: source scan of the integrity script for a rule resolving a story by id across features | none found, or the rule uses the merged view |
| AC5 | T17: run the guard; the seven files are absent from `known-pending` and not flagged | passes |
| AC5 | T18: the integrity script's `tolerant` reason mentions the archive check; no other entry changed (compared with master via `git show`) | updated; unchanged otherwise |
| AC6 | T19: compare the five named files with `git show origin/master:<path>` in a git checkout (skipped with a stated reason outside one) | identical |
| AC7 | T20: the runner finds `tests/check-sarm-s2b-reader-merge.js` by name pattern; timing under 30 seconds | picked up and fast |

Test count: 21 (T1 to T20 plus T16b), of which 20 are automated and T12 may skip where PowerShell is absent (stated in the output). Every one of the seven acceptance criteria has at least one test.

## Coverage gaps

- The refusal in `pipeline-state-writer.js` is tested through its injectable factory with a temporary root; the real wiring in `server.js` is sarm-s2a territory and not changed here.
- No CSS or layout is involved, so no AC needs a visual classification.

## Test Data Strategy

**Source:** synthetic fixtures built in a temporary folder under the repository and removed at the end. **PCI/sensitivity in scope:** No.

## NFR Tests

- Security: T1 to T8 assert a refusal writes nothing (byte hashes); the existing guards of `advance` stay covered by their own tests, which are re-run (AC7).
- Performance: a command on `FA` does not read the archive (asserted in T5 through an instrumented read); timing in T20.
- Compatibility: T5, T11, T15 show no change for active features and absent archives.

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| Shell and PowerShell scripts are tested as child processes | platform dependent | T12 skips with a stated reason; the owner's CI runs the shell version |
| The integrity script may have a cross-story rule not yet seen | only part of the script read | T16b; the story is amended if one is found |
