## Test Plan: Web pages, adapters and approval lookups find archived features by slug, and lists keep hiding them (sarm-s2a)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2a.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-23

Tests go in one new plain Node file, `tests/check-sarm-s2a-reader-merge.js`, picked up by `npm test` through `scripts/run-all-tests.js`, written failing first. It builds throwaway repository roots in a temporary folder (an active file, an archive file, and where needed an `artefacts/` folder) and removes them at the end; it reads no real state file. Scripts and the web server wiring are run as child processes against the temporary root. Tests that read committed files normalise CRLF to LF and never freeze a copy of a file other stories edit.

Common fixture (built by a helper in the test): feature `FA` (active only, story `FA-1`), feature `FX` (archive only, with a flat story `FX-1` and an epic-nested story `FX-2`), feature `FP` (in both files, active copy holds `FP-1`, archive holds `FP-2` in the `completedStories` format) and `FQ` (same, `stories` format).

## AC Coverage

| AC | Test | Expected (failing first because) |
|----|------|----------------------------------|
| AC1 | T1: `findFeature` from `state-archive-lookup.js` for `FA` with the archive file malformed | `{ archived: false }`, no error (fails: the export does not exist) |
| AC1 | T2: same, through an instrumented `fs.readFileSync` counting reads of the archive path | zero archive reads for the active hit |
| AC1 | T3: `FX`, `FP`, `FQ` and an unknown slug | `archived: true`; for `FP` and `FQ` (still active) the active copy with `archived: false`, without the archived stories (the archive is read only on a miss); `null` |
| AC1 | T4: archive absent, empty, invalid JSON, no `features`, a null entry | no throw; a miss; byte hash of both files unchanged |
| AC1 | T5: parity: for every input of T1 to T4 the result equals `findFeature` of the scripts loader (deep equal) | equal |
| AC2 | T6: `artefact-trace.js` resolves `FX` by slug (same output as the same data in the active file); unknown slug as before | resolves |
| AC2 | T7: `feature-story-structure.js` for `FX` | resolves; structure equals the active-file equivalent |
| AC2 | T8: playback lookup and discovery and benefit-metric read for `FX`; the playback feature list excludes `FX` | resolves; list active-only |
| AC2 | T9: journey slug allowlist accepts `FX`; backfill for `FX` finds it; an unknown slug and a path-like slug are still rejected; the non-terminal list excludes `FX` | accepted; rejected; hidden |
| AC2 | T10: products roadmap cross-reference marks an item whose feature is `FX` as registered | registered |
| AC2 | T11: `teams-adapter.js` default story lookup finds `FX-1` and `FX-2` by id | found |
| AC2 | T12: `cli-outer-loop.js` story id and slug names include `FX-1`, `FX-2` and `FP-2` | included |
| AC3 | T13: the real local-first function from the `server.js` wiring (loaded in a child process with `COPILOT_REPO_PATH` set to the temporary root): `FA` and `FX` both resolvable by slug | resolvable |
| AC3 | T14: the feature list built from the returned data shows `FA` and not `FX` | hidden |
| AC3 | T15: local file absent, then unparsable | falls back to the remote fetch exactly as before (stubbed fetch called once) |
| AC4 | T16: status report on a root with `FX` | body unchanged for active features and one line `1 features archived`; no line when there is no archive file |
| AC4 | T17: the six dashboard files and the `journeys.js` picker read the active file only (source assertion plus the picker's output on the fixture) | `FX` absent |
| AC4 | T18: no file under `src/` requires anything under `scripts/` (source scan of `src/`, CRLF tolerant) | none |
| AC5 | T19: run the guard from `check-sarm-s1-reader-merge.js`; the eight converted files are absent from the `known-pending` list and not flagged | passes |
| AC5 | T20: the eight reclassified files are `tolerant` and each reason cites the owner decision; no other entry changed (compared with the register on master, read with `git show`) | present; unchanged otherwise |
| AC6 | T21: compare the six named files with `git show origin/master:<path>` in a git checkout (skipped with a stated reason outside one) | identical |
| AC7 | T22: the runner finds `tests/check-sarm-s2a-reader-merge.js` by its name pattern; timing at the end of the file under 30 seconds | picked up and fast |

Test count: 22 (T1 to T22), all automated in the unit chain. Every one of the seven acceptance criteria has at least one test. T13 to T15 exercise the real wiring and assert observable outcomes (an archived and an active feature both resolvable, the list hiding the archived one), not only that a function was assigned.

## Coverage gaps

- The consumers of the `server.js` local-first return value are not yet enumerated; the first implementation task lists them, and any consumer that builds a list from the returned object gets an assertion added to T14.
- The browser pages themselves are not rendered; the lookups behind them are tested. No CSS or layout is changed, so no AC needs a visual classification.

## Test Data Strategy

**Source:** synthetic fixtures built in a temporary folder under the repository and removed at the end. **PCI/sensitivity in scope:** No.

## NFR Tests

- Security: T9 asserts the slug allowlist still rejects unknown and path-like slugs; T4 asserts nothing is written; no test passes a path from outside the root.
- Performance: T2 asserts the archive is not read on an active hit; timing in T22.
- Compatibility: T6 to T12 include the active-file case with the same output as before.

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| `server.js` consumers not enumerated | found at build | first task of the plan; T14 extended |
| The second search must stay equal to `mergeState` | two implementations | parity test T5 |
