## Test Plan: Every remaining reader and writer of the pipeline state file handles archived features correctly (sarm-s2)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-23

Tests go in one new plain Node file, `tests/check-sarm-s2-reader-merge.js`, picked up by `npm test` through `scripts/run-all-tests.js`, written failing first. It builds throwaway repository roots in a temporary folder (an active file, an archive file, and where needed an `artefacts/` folder) and removes them at the end; it reads no real state file except in T40 and T41. Where the file under test is a script, a shell script or a command, it is run as a child process against the temporary root. Tests that read committed files normalise CRLF to LF and never freeze a copy of a file other stories edit. The existing tests named in AC11 keep every assertion; they change only where they look a feature or story up.

Common fixture (built by a helper in the test): feature `FA` (active only, story `FA-1`), feature `FX` (archive only, with a flat story `FX-1`, an epic-nested story `FX-2`, track `short`, no discovery file in its artefact folder), feature `FP` (in both files, active copy holds `FP-1`, archive holds `FP-2` in the `completedStories` format), and a second `FQ` in the `stories` format.

## AC Coverage

| AC | Test | Expected (failing first because) |
|----|------|----------------------------------|
| AC1 | T1: `findFeature` from `state-archive-lookup.js` for `FA` with the archive malformed | `{ archived: false }`, no error (fails: export does not exist) |
| AC1 | T2: same, through an instrumented `fs.readFileSync` counting reads of the archive path | zero archive reads for the active hit |
| AC1 | T3: `FX`, `FP`, `FQ` and an unknown slug | `archived: true`; the merged feature (both stories present); `null` |
| AC1 | T4: archive absent, empty, invalid JSON, no `features`, a null entry | no throw; miss; byte hash of both files unchanged |
| AC1 | T5: parity: for every input of T1 to T4, the result equals `findFeature` from the scripts loader (deep equal) | equal |
| AC2 | T6: `artefact-trace.js` resolves `FX` by slug (same output as the same data in the active file) and an unknown slug as before | resolves |
| AC2 | T7: `feature-story-structure.js` for `FX` | resolves, structure equals the active-file equivalent |
| AC2 | T8: playback lookup and the discovery and benefit-metric read for `FX`; the playback feature list excludes `FX` | resolves; list active-only |
| AC2 | T9: journey slug allowlist accepts `FX`; backfill for `FX` finds it; unknown slug still rejected; the non-terminal list excludes `FX` | accepted; rejected; hidden |
| AC2 | T10: products roadmap cross-reference marks a roadmap item whose feature is `FX` as registered | registered |
| AC2 | T11: `teams-adapter.js` default story lookup finds `FX-1` and `FX-2` by id | found |
| AC2 | T12: `cli-outer-loop.js` story id and slug names include `FX-1`, `FX-2` and `FP-2` | included |
| AC3 | T13: the real local-first function from `server.js` wiring (loaded in a child process, per the re-require rule, with `COPILOT_REPO_PATH` set to the temporary root): `FA` and `FX` both resolvable by slug | resolvable |
| AC3 | T14: the feature list built from the returned data shows `FA` and not `FX` | hidden |
| AC3 | T15: local file absent, then unparsable | falls back to the remote fetch exactly as before (stubbed fetch is called once) |
| AC4 | T16: `advance` on `FX` | exit 8, message names the feature and the archive file; both files byte-identical |
| AC4 | T17: `advance` on `FP-2` (story only in the archive, feature active) | exit 8, no second copy of the story added, files unchanged |
| AC4 | T18: `gateAdvance` on `FX` | exit 8, files unchanged |
| AC4 | T19: `init` with slug `FX` | exit 2, message as above, files unchanged |
| AC4 | T20: `advance`, `gateAdvance` and `init` on `FA` and a new slug | exactly as before (no regression) |
| AC4 | T20b: `node bin/skills advance` run as a child process on `FX` | same exit code and message |
| AC5 | T21: `pipeline-state-writer.js` for `FX` refuses and writes nothing; for `FA` writes | refuse; write |
| AC5 | T22: `review-server.js` `POST /advance` for `FX` | 4xx, same message, files unchanged; `FA` still 200 |
| AC6 | T23: `validate-trace.sh` on a temporary repository with `FX` (short, archived, no `discovery.md`) | discovery check passes (fails today: "missing discovery.md") |
| AC6 | T24: an archived standard-track folder with no discovery file | the check still fails |
| AC6 | T25: no archive file | as before |
| AC6 | T26: the same three for `validate-trace.ps1` | skipped with a stated reason where PowerShell is not available; otherwise as T23 to T25 |
| AC7 | T27: `ci-state-lookup.js` regulated-flag, branch-to-slug and stories lookups for `FA`, compared with the output of the inline code copied from master's workflow (read live from `git show origin/master:.github/workflows/assurance-gate.yml`, tolerant of CRLF) | same results |
| AC7 | T28: the same for `FX` | results returned |
| AC7 | T29: unknown slug, absent archive, damaged archive | empty result, exit 0 |
| AC7 | T30: `ci-audit-comment.js` and `extract-pr-slug.js` given the merged object versus an equivalent active-only object | same output |
| AC8 | T31: the workflow text contains no `pipeline-state.json` read of its own (every one replaced by a call to `scripts/ci-state-lookup.js`); the YAML parses; a line-level diff with master touches only those steps | held until owner question 8 is answered; then fails today because five inline reads exist |
| AC9 | T32: integrity script on a root with a valid archive | exit 0, reports the archive checked once |
| AC9 | T33: archive not valid JSON; `features` not an array; an entry with no slug; a slug in both files that is not a partial archive | each exit 1, message names `.github/pipeline-state-archive.json` |
| AC9 | T34: no archive file | as before, exit 0 |
| AC9 | T35: a story in the archive with counts that would fail the per-story rule | not reported (counts are not rechecked) |
| AC10 | T36: status report on a root with `FX` | body unchanged for the active features and one line `1 features archived`; no line when there is no archive |
| AC10 | T37: the six dashboard files and `journeys.js` picker read the active file only (source assertion plus the picker's output on the fixture) | `FX` absent |
| AC10 | T38: guard register entries for those files are `tolerant` and carry the owner decision as reason | present |
| AC11 | T39: run each converted test of AC11 as a child process on today's master files | exit 0 |
| AC11 | T40: the same on the trial branch's two state files in a scratch copy (verification script, scenario 4; also run by the owner on the full suite) | exit 0; before the change the converted ones fail there |
| AC11 | T41: source assertion that each converted test requires the loader (or `state-archive-lookup`) and keeps its assertion count (counts read from master with `git show`) | loader used; no assertion removed |
| AC12 | T42: run `tests/check-sarm-s1-reader-merge.js` | passes; its register has no `known-pending` entry |
| AC12 | T43: run the guard's flagging function over the repository | no unregistered file; no stale entry |
| AC13 | T44: compare the six named files with `git show origin/master:<path>` in a git checkout (skipped with a stated reason outside one) | identical |
| AC14 | T45: the runner finds `tests/check-sarm-s2-reader-merge.js` by name pattern; timing at the end of the file under 30 seconds | picked up and fast |

Test count: 46 planned (T1 to T45, with T20b), of which 44 are automated in the unit chain; T26 may be skipped where PowerShell is absent (stated in the output), and T40 is run by hand in the verification script. Every one of the fourteen acceptance criteria has at least one test.

## Coverage gaps

- T31 cannot be written until owner question 8 is answered (the approach is a text and parse check, so no live run of the workflow is needed). If the owner answers that the workflow is not to be changed, AC7 still holds and AC8 is replaced by a register note; the story is amended before the build.
- The `server.js` consumers of the local-first return value are not yet enumerated (T14 depends on it); the first task of the implementation plan is to list them, and any consumer that builds a list from the returned object gets its own assertion added to T14.
- The browser end-to-end spec (`fpd-s1-walkthrough-capture.spec.js`) is not in the unit chain and needs a browser; it is run by hand against a scratch copy (scenario 6 of the verification script).
- No CSS or layout behaviour is involved (the dashboards are not changed), so no AC needs a visual classification.

## Test Data Strategy

**Source:** synthetic fixtures built in a temporary folder under the repository (so any path guard that needs the root to contain the file is satisfied) and removed at the end. The trial run uses `git show origin/chore/archive-completed-features-2026-12-23:<path>` written into a scratch copy, never into the main checkout. **PCI/sensitivity in scope:** No.

## NFR Tests

- Security: T16 to T22 assert that a refused command writes nothing; T9 asserts the slug allowlist still rejects an unknown slug and a path-like slug; no test passes a path from outside the root.
- Performance: T2 asserts the archive file is not read on an active hit; T32 asserts the archive is parsed once; the file is timed at its end and must finish in under 30 seconds.
- Compatibility: T20, T25, T34 and T39 show no change on today's master.

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| The size of the story | about 40 files in one story | the review proposes a three-way split; the order of tasks in the plan makes each group a separate commit |
| T40 and the end-to-end spec are manual | need the trial branch's large files and a browser | verification script scenarios 4 and 6; the owner's full-suite run |
| The guard cannot see an indirect reader | a textual scan | unchanged from sarm-s1; the owner's full-suite run is the second net |
