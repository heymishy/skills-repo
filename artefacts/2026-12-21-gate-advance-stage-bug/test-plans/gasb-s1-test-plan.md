## Test Plan: A definition-of-done gate advance moves the story to the definition-of-done stage

**Story reference:** artefacts/2026-12-21-gate-advance-stage-bug/stories/gasb-s1.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-21

Tests go in one new plain Node file, `tests/check-gasb-s1-gate-advance-stage.js`, picked up by `npm test` through `scripts/run-all-tests.js`, written failing first. The file sets `NODE_ENV=test` before requiring any module, so the journey sync transport is never wired and no network is touched. Every test builds its own throwaway repository root inside a folder created under the repository (the path guard in `advance()` needs the root to contain the state file), copies a definition-of-done artefact fixture written by the test itself, and removes the folder at the end. The fixture state is written by the test; no test reads or copies the live `.github/pipeline-state.json`, `CLAUDE.md` or any other file other stories edit, except the one skill file in AC7, which is read live and checked by phrases, not by a stored copy.

Expected run time alone: under 5 seconds (pure file work in-process). Line endings: every assertion on a markdown file first replaces `\r\n` with `\n`, so a Windows checkout passes.

## AC Coverage

| AC | Test | Expected (failing first because) |
|----|------|----------------------------------|
| AC1 | T1: story at `branch-complete` with `prStatus` merged, valid artefact; call `gateAdvance(feature, story, 'definition-of-done', artefact, ['dodStatus=complete','acVerified=3','releaseReady=true'], root)` | exit 0; stage `definition-of-done`; `dodStatus` `complete`; `acVerified` is number 3; `releaseReady` is boolean true (fails today: stage stays `branch-complete`) |
| AC2 | T2: same story, empty field list | exit 0; stage `definition-of-done` (fails today: exit 8 with advance usage) |
| AC3 | T3: same story, fields `['stage=definition-of-done','dodStatus=complete']` | exit 0; stage `definition-of-done`; stdout lists the `stage` field once, no field is repeated (passes today; guards the new code against a duplicate) |
| AC4 | T4: same story, fields `['stage=branch-complete']`; and a second call with `['stage=definition-of-ready']` | each exit 8, stderr names that gate does not write the field; the story JSON is byte-identical to before (passes today; guard) |
| AC5 | T5a: artefact with an AC row that is not satisfied and has no deviation; T5b: story with `prStatus` `open` and a valid artefact; both with no stage field | each exit non-zero; the story JSON is byte-identical to before (T5a, T5b pass today; guard that the default is added only after both checks) |
| AC6 | T6: for `branch-complete`, `dor-signed-off` and `discovery-approved` (fixtures in the style of `check-cdg7-gate-advance.js` and `check-css-s1-gate-advance-integration.js`), call with one harmless field (such as `health=green`) and no stage; assert exit 0, that `stage` still holds the value it had before, and that the only story fields that changed are `health` and `updatedAt`. Then name the gate's own stage and assert it is written | stage unchanged for all three (passes today; guard). The other three gates are covered by reading the one-line condition at verification (scenario 6) |
| AC7 | T7: read `skills/definition-of-done/SKILL.md` (CRLF normalised); assert it contains `gate-advance`, `definition-of-done`, the phrase `dated feature slug`, `stage`, and the field names `prStatus` and `releaseReady` in its state update section | all phrases found (fails today: no `gate-advance` call in the section) |
| AC8 | No new test; the six named existing test files and `node scripts/check-pipeline-state-integrity.js` are run one by one at verification (scenario 8 of the verification script) and in the normal `npm test` run | all pass unchanged (they are kept out of the new file so it stays under 30 seconds) |

## Coverage gaps

None for the default scope. If the owner chooses a wider scope for the stage default (confirmation C1 option B or C), AC6 and T6 are rewritten before the build.

## Test Data Strategy

**Source:** Synthetic, built by the test inside a temporary folder. **PCI/sensitivity in scope:** No.

The definition-of-done artefact fixture is written by the test with an `## AC Coverage` table whose rows are marked satisfied; the failing-validation fixture changes one row to not satisfied. Paths use forward slashes so the same test passes on Windows and Linux.

## NFR Tests

- Security: T4 and T5 cover that nothing is written on a refused call. No path or field name is added, so the existing guards are unchanged; T9 runs `advance` with a prototype field name and asserts exit 8, to confirm the new code did not route around the guard.
- Performance: the whole file is timed in T10 and must finish in under 30 seconds (expected under 5).

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| The real operator command line (`node bin/skills gate-advance`) is not run in the unit file | `bin/skills` wires the journey sync outside test mode | The verification script runs it by hand on a copy of the state file |
| The skill text check in AC7 is a phrase check | A prose rewrite could pass the phrases and still mislead | The verification script has a human read of the section |
