# AC Verification Script: The assurance gate and the remaining tests find archived features, and the guard register is empty (sarm-s2c)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2c.md
**Script version:** 1

## Setup

A checkout with the change (and sarm-s2a and sarm-s2b merged) and Node, with `NODE_PATH` set to the repository's `node_modules`. Do not run the full `npm test`. Scenario 4 uses a scratch worktree of `origin/chore/archive-completed-features-2026-12-23` outside the main checkout with the build's changed files copied in. Never check the trial branch out into the main checkout and never edit it.

## Scenarios

1. **The new tests.** Run `node tests/check-sarm-s2c-reader-merge.js`: it passes in under 30 seconds. (AC1, AC2, AC4 to AC6)
2. **The guard.** Run `node tests/check-sarm-s1-reader-merge.js`: it passes and its register and unscanned list hold no `known-pending` entry. (AC4)
3. **Unchanged files.** Run `git diff --stat origin/master -- .github/pipeline-state.json .github/pipeline-state-archive.json .github/pipeline-state.schema.json scripts/archive-completed-features.js scripts/lib/pipeline-state-loader.js src/web-ui/modules/repo-work.js`: it prints nothing; `git diff --name-only origin/master -- .github/workflows` lists `assurance-gate.yml` only. (AC5)
4. **The trial branch, before and after.** In the scratch worktree run the converted tests of AC3 without the change and note which fail; copy the change in and run again: all exit 0. Run the browser spec `tests/e2e/fpd-s1-walkthrough-capture.spec.js` with Playwright against the scratch copy. Confirm every failure in the owner's full-suite list is now covered by a converted test, a register entry or a named reader. (AC3, AC4)
5. **The assurance gate on the pull request.** Read `git diff origin/master -- .github/workflows/assurance-gate.yml`: only the five state-reading steps changed and each calls `scripts/ci-state-lookup.js`. Open the pull request: the assurance gate check runs and is green, and its comment names the right feature. (AC2)
6. **The script by hand.** In a scratch copy with one archived feature, run `node scripts/ci-state-lookup.js` for the lookups of the workflow for an active slug and for the archived slug; run it for an unknown slug and with the archive file removed: empty results, exit 0, and `git status` shows no change to either state file. (AC1)
7. **Read the code.** Open `scripts/ci-state-lookup.js`: it requires the shared loader, has no write call, reads the archive only on a miss, and takes pull request values only as arguments or environment variables. Open three converted tests: only the lookup changed. (AC1, AC3)
8. **The inventory still matches.** Re-run the search in `reference/reader-inventory.md` and check every file it finds is on the guard's register or unscanned list with a class. (AC4)
