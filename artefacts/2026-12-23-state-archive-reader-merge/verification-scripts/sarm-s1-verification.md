# AC Verification Script: Every reader of the pipeline state file sees archived features and stories as well (sarm-s1)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s1.md
**Script version:** 1

## Setup

A checkout with the change and Node, with `NODE_PATH` set to the repository's `node_modules`. Do not run the full `npm test`. For the trial-branch scenarios, make a scratch git worktree of `origin/chore/archive-completed-features-2026-12-23` (a folder outside the main checkout), copy into it the changed files from the build branch (the loader, the five edited files, the new test), and run the tests there. Never check the trial branch out into the main checkout and never edit the trial branch.

## Scenarios

1. **The loader on a throwaway root.** Run `node tests/check-sarm-s1-reader-merge.js`. It passes in under 30 seconds. (AC1 to AC4, AC7 to AC10)
2. **No state file changed.** Run `git diff --stat origin/master -- .github/pipeline-state.json .github/pipeline-state-archive.json scripts/archive-completed-features.js`. It prints nothing. (AC9)
3. **Today's master.** On the build branch run, one at a time, `tests/check-kfd1-kanban-card-and-detail-page-cx.js`, `tests/check-psh-s1-schema.js`, `tests/check-sri-s1-story-registration-integrity.js`, `tests/check-cat-s6-regression-verification.js` and `tests/check-gpa-sc03-cli-validate-ci.js`. All exit 0. (AC5, AC6, AC10)
4. **The trial branch, before and after.** In the scratch worktree of the trial branch, first run the same five tests without the change: `kfd1`, `psh-s1`, `sri-s1`, `cat-s6` and `gpa-sc03` fail (this reproduces the owner's failures). Then copy the change in and run them again: all five exit 0. (AC5, AC6)
5. **An archived signed-off story.** In the scratch worktree run `node bin/skills validate --story gpa-sc-01-trace-contract --ci`: it exits 0 and prints the skip text, where before the change it failed with "story artefact not found". (AC6)
6. **The guard fails on a new reader.** On the build branch, create a scratch file under `scripts/` (not committed) that reads the active file with `fs.readFileSync` and finds a feature by `.find`. Run the guard test: it fails and names the file. Delete the scratch file you made and run the test again: it passes. (AC7, AC8)
7. **The guard fails on a stale entry.** Rename a registered file in the scratch copy and run the guard: it reports the stale entry by name. Restore it. (AC7)
8. **Read the code.** Open `scripts/lib/pipeline-state-loader.js`: it requires `mergeState`, does not copy it, contains no write call, reads the archive file only on a lookup miss, and treats a missing or malformed archive file as a miss. Open the five edited files: only the lookup changed, no assertion was removed or loosened. (AC1 to AC6)
9. **The inventory still matches.** Re-run the search in `reference/reader-inventory.md` (a `git grep` of `pipeline-state` over `tests scripts src bin dashboards .github`) and check that every new file it finds is in the guard's register. (AC7)
10. **Timing and registration.** The new test's own T16 shows the runner finds the file by its name pattern; read the file-discovery part of `scripts/run-all-tests.js` to confirm the pattern is `tests/check-*.js`. (AC10)
