# Apply an organisation's raised thresholds on the command line, advisory for its own rules — Implementation Plan

> **For agent execution:** single session, in one pull request. No injectable adapter is introduced (the command line makes no network call and reads one local file), so there is no wiring task in this story.

**Goal:** Make every test in the gac-s10c1b test plan pass with no scope beyond the story's 14 ACs (Acceptance Criteria).
**Branch:** `feature/gac-s10c1b`
**Worktree:** `.worktrees/gac-s10c1b`
**Test command:** `node tests/check-gac-s10c1b-cli-thresholds.js`. The full suite is not run in this worktree (it makes git commits). Also run the suites that read what changes: `tests/check-gac-s1-check-list.js`, `tests/check-gav-s1-gate-advance-validation.js`, `tests/check-cli-outer-loop.js`, `tests/check-gac-s10a2-platform-floors-and-validator-settings.js`, `tests/check-gac-s10c1a-web-thresholds.js`, `tests/check-gac-s4-web-check-results.js` and `node scripts/check-gate-list.js`.

## File map

```
Create:
  src/enforcement/working-copy-rules.js - loadWorkingCopyRules(repoRoot) and thresholdRules(gateName, repoRoot): reads the working copy file as bytes, calls interpretTenantRules, returns the settings, a refusal result (fail closed) and a decorate function that prepends the informational lines to the returned stderr string
  tests/check-gac-s10c1b-cli-thresholds.js - the story's tests (fixture root built at test time in temporary folders)
  tests/fixtures/gac-s10c1b/rules/lf-form.json, note-canary.json - the two committed rule file fixtures (the raised file is gac-s10c1a's)
  artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s10c1b-plan.md - this plan
Edit:
  src/enforcement/cli-gate-advance.js - the validate call passes settings as the fifth parameter; the returned result is decorated (all edits sit at or after the old line 216 so no earlier cited line moves)
  bin/skills - the validate subcommand does the same
  governance/check-list.json - the two entries citing the old line 217, the definition note and the definition of ready note
Read only: cli-outer-loop.js (validate with settings), platform-floors.js, tenant-rules.js, the frozen verdict fixture.
```

## Tasks

1. Write the loader module `working-copy-rules.js`. `readRuleBytes` makes the one `fs.readFileSync` of the rule path and classifies a failure (`ENOENT` is no file; a directory is `not-a-file`; anything else is `read-failed`). `thresholdRules` returns an inert result for the five non-threshold gates, so they never read the file.
2. `cli-gate-advance.js`: after `recordContext` (unchanged, so `branch-complete` keeps its `context`), call `thresholdRules`; return its refusal before `validate` runs (so the state file is never touched); pass `rules.settings` as the fifth parameter; decorate the failing result and the final advance result.
3. `bin/skills validate`: the same loader, so the command line agrees with `gate-advance`; the lines reach the process stderr because the script prints `result.stderr`.
4. Write the fixtures and the test file (76 tests: the 70 plan tests, the loader, the three non-functional tests and a few extra rows); run them.
5. Re-point the two check list citations of the validate call and update the two notes; run `node scripts/check-gate-list.js` and the sibling suites.
6. Independent review with mutation checks.

## Decisions made while planning (not stated in the story)

- The loader is a new module `src/enforcement/working-copy-rules.js`, as the definition of ready judgement call decided, so `platform-floors.js` stays the only code that reads the platform's own files.
- Fail closed uses the validator's existing system exit code 8. The returned `stderr` on a refusal is the advisory sentence, then the message line; the AC9 message is exact as a line, and the advisory sentence precedes it because AC11 requires the sentence in the fail-closed states too.
- The malformed message is `Rule file governance/tenant-rules.json is malformed and was not applied: <gac-s10a1 reason>.`
- Informational lines are ordered: the no-file or judged line, then the advisory sentence, then the validator's own text.
- The fixture root is built at test time in temporary folders instead of being committed as a tree; only the two rule file fixtures are committed. The CRLF form is built at test time and its bytes asserted.
- `require('./working-copy-rules')` sits inside `gateAdvance` rather than at the top of `cli-gate-advance.js`, so no cited line above the edit moves.
