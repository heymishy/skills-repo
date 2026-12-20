# Read the rule file from the base branch for the continuous integration report — Implementation Plan

> **For agent execution:** single session, one pull request. This story introduces an injectable adapter (`readBaseBranchFile`), so the wiring is its own task (Task 4), separate from the module task (Task 1), as the injectable adapter rule (D37) requires.

**Goal:** Make every test in the gac-s10c3a test plan pass (41 numbered tests T1 to T41 and 3 non-functional tests N1 to N3) with no scope beyond the story's 9 acceptance criteria (ACs).
**Branch:** `feature/gac-s10c3a`
**Worktree:** `.worktrees/gac-s10c3a`
**Test command:** `node tests/check-gac-s10c3a-base-rules-reader.js`. The full suite is not run in this worktree (it makes git commits). Also run the suites that read what changes, each unchanged: `tests/check-gic-s1-base-flag.js`, `tests/check-gic-s1-workflows.js`, `tests/check-gac-s10c1b-cli-thresholds.js` and `node scripts/check-gate-list.js`. No `node_modules` is created in the worktree; `NODE_PATH` points at the main checkout's `node_modules`.

## File map

```
Create:
  src/enforcement/base-rules-reader.js - the only implementation of the git calls: readBaseFile(ref, path, cwd, run), the injectable readBaseBranchFile/setReadBaseBranchFile (unwired default throws), and wireBaseRulesReader(repoRoot)
  scripts/read-base-rules.js - thin command line: --ref <ref> [--file <path>], maps the outcome to exit codes 0/1/2/3/4, holds none of the git words
  tests/check-gac-s10c3a-base-rules-reader.js - the story's tests (all repositories built at test time in temporary folders; nothing written under tests/ or tests/fixtures/)
  artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s10c3a-plan.md - this plan
  artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s10c3a-implementation-review.md - the independent review record
Edit:
  bin/skills - one line inside the `validate --story <slug> --ci` branch, before checkHGates: wireBaseRulesReader(repoRoot)
Read only / run unchanged: .github/workflows/assurance-gate.yml (not edited), scripts/read-base-flag.js, tests/check-gic-s1-base-flag.js, tests/check-gic-s1-workflows.js, tests/check-gac-s10c1b-cli-thresholds.js, scripts/check-gate-list.js, governance/check-list.json (cites no line of these files).
```

## Tasks

1. Module task: write `src/enforcement/base-rules-reader.js` with `readBaseFile`. Four git calls in order (`rev-parse --verify --quiet <ref>^{commit}`, `ls-tree -z --full-tree <ref> -- <path>`, `cat-file -s <ref>:<path>`, `show <ref>:<path>`), the mode table (100644 and 100755 continue, any other mode is `not-a-file`), the 1048576 byte limit, a null process status counts as a failed call, a non-numeric or negative size is `ref-unavailable`, a ref starting with a dash is `ref-unavailable`. The default `run` wraps `spawnSync('git', ...)` with Buffer output and a buffer limit above the largest allowed file.
2. Injectable: `readBaseBranchFile(ref, path)` and `setReadBaseBranchFile(fn)`; the unwired default throws the exact message of AC7.
3. Command line task: write `scripts/read-base-rules.js`. It calls `readBaseFile` through the module object at call time (so a preload can replace it for the fault test), maps outcomes to exit codes, writes bytes with `process.stdout.write(bytes)` and sets `process.exitCode` rather than calling `process.exit` (so a large output is not cut off on a pipe), treats a missing or dash-leading `--ref` as a usage error exiting 2, and catches every fault to exit 2.
4. Wiring task (separate, D37 rule 3): `wireBaseRulesReader(repoRoot)` exported from the module, calling `setReadBaseBranchFile((ref, p) => readBaseFile(ref, p, repoRoot))`; one line in `bin/skills` inside the `--ci` branch before `checkHGates`, passing the `repoRoot` the branch already built. The wiring is proved by a child process in a copy of the install that is a real git repository with two branches (T32, T33), and by a source read (T34).
5. Run the story test file, the three regression files and `node scripts/check-gate-list.js`.
6. Independent review with mutation checks; fix findings; re-run surviving mutations against any new tests.

## Order of work (tests first)

The test file is written and run first against the missing module to record the red run (below), then the module, the command line and the wiring are written and the file is re-run to green.

## Decisions made while planning (not stated in the story)

- The tests call the real `scripts/read-base-rules.js` of the worktree from a temporary repository as the current directory (the command line uses the current directory for git, as the story says for a run by hand); only the wiring tests need an install copy, because only they depend on the install directory.
- A ref beginning with a dash is also refused inside `readBaseFile` as `ref-unavailable`, so the module cannot be handed an option by another caller; the command line refuses it first as a usage error.
- The command line sets `process.exitCode` and lets the process end, instead of `process.exit`, so a 1 MB write to a pipe is not truncated.
- `bin/skills` is edited with a single-line insert that keeps the CRLF line endings.

## Red-first evidence

Red run, 2026-12-19, before any production file existed (`node tests/check-gac-s10c3a-base-rules-reader.js`): `[gac-s10c3a] 4 passed, 40 failed`. The 4 that passed are the regression guards and the control that are meant to pass before the build (T38 the workflow and older base flag tests, T39 the check list, T40 the command line threshold tests, and N3 no proxy variables); the other 40 (T1 to T37, T41, N1, N2) failed because `src/enforcement/base-rules-reader.js`, `scripts/read-base-rules.js` and the `bin/skills` wiring line did not exist.
