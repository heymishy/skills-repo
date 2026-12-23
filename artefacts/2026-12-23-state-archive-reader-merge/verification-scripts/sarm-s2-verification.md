# AC Verification Script: Every remaining reader and writer of the pipeline state file handles archived features correctly (sarm-s2)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2.md
**Script version:** 1

## Setup

A checkout with the change and Node, with `NODE_PATH` set to the repository's `node_modules`. Do not run the full `npm test`. For the trial-branch scenarios, make a scratch git worktree of `origin/chore/archive-completed-features-2026-12-23` in a folder outside the main checkout, copy into it every file the build changed, and run the tests there. Never check the trial branch out into the main checkout and never edit the trial branch. Scenario 7 uses a scratch copy of the repository with a hand-made archive, never the real files.

## Scenarios

1. **The new tests.** Run `node tests/check-sarm-s2-reader-merge.js`: it passes in under 30 seconds (PowerShell cases may print a stated skip). (AC1 to AC10, AC12 to AC14)
2. **The guard and the first story's tests.** Run `node tests/check-sarm-s1-reader-merge.js`: it passes and its register has no `known-pending` entry. (AC12)
3. **Unchanged files.** Run `git diff --stat origin/master -- .github/pipeline-state.json .github/pipeline-state-archive.json .github/pipeline-state.schema.json scripts/archive-completed-features.js scripts/lib/pipeline-state-loader.js src/web-ui/modules/repo-work.js`: it prints nothing. (AC13)
4. **The trial branch, before and after.** In the scratch worktree, run the converted tests (the list in AC11) without the change and note which fail; copy the change in and run them again: all exit 0. Then run the full list of failures the owner sent from the full suite and confirm none of them is a reader on the register. (AC11, AC12)
5. **An archived feature through the command line.** In the scratch worktree, pick one archived slug and run `node bin/skills advance <slug> <story> health=green`, `node bin/skills gate-advance <slug> <story> definition-of-done <any artefact path>` and `node bin/skills init <slug>`: each refuses with the archived message and the stated exit code, and `git status` in the scratch worktree shows no change to either state file. Then run `advance` on an active feature and confirm it still works (revert with `git checkout --` in the scratch worktree). (AC4)
6. **Pages and the end-to-end spec.** In the scratch worktree start the web interface locally (`COPILOT_REPO_PATH` pointing at it), open the playback page and the artefact trace page for an archived slug: both resolve; the feature picker and the kanban board do not list it. Run `tests/e2e/fpd-s1-walkthrough-capture.spec.js` with Playwright against the scratch copy. Stop only the process you started. (AC2, AC3, AC10, AC11)
7. **Trace validation.** In a scratch copy of the repository move one short-track feature from the active file to the archive file by hand and run `bash scripts/validate-trace.sh` (and `pwsh scripts/validate-trace.ps1` where available): the discovery check does not fail for its folder. Move a standard-track feature the same way and remove its `discovery.md` in the copy: the check fails. (AC6)
8. **The integrity script.** In the same scratch copy, corrupt the archive file (cut the last line) and run `node scripts/check-pipeline-state-integrity.js`: exit 1 naming the archive file. Restore it: exit 0. (AC9)
9. **The assurance gate (after owner question 8).** Read `.github/workflows/assurance-gate.yml`: the five inline reads of the state file are gone and each step calls `scripts/ci-state-lookup.js`; nothing else in the file changed (compare with `git diff origin/master -- .github/workflows/assurance-gate.yml`); on the pull request, the assurance gate check runs green. (AC7, AC8)
10. **The status report.** Run `node scripts/generate-status-report.js` in the scratch copy: the body lists active features and one line reports the number archived. (AC10)
11. **Read the code.** Open `src/enforcement/state-archive-lookup.js`: `findFeature` reads the archive only on a miss, treats a bad archive as a miss, and writes nothing. Grep `src/` for `scripts/`: no production file under `src/` requires from `scripts/`. Open three converted tests: only the lookup changed. (AC1, AC11)
12. **The inventory still matches.** Re-run the search in `reference/reader-inventory.md`, and check that every file it finds is on the guard's register. (AC12)
