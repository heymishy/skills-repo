# AC Verification Script: Web pages, adapters and approval lookups find archived features by slug, and lists keep hiding them (sarm-s2a)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2a.md
**Script version:** 1

## Setup

A checkout with the change and Node, with `NODE_PATH` set to the repository's `node_modules`. Do not run the full `npm test`. For the trial-branch scenarios, make a scratch git worktree of `origin/chore/archive-completed-features-2026-12-23` in a folder outside the main checkout, copy into it every file the build changed, and run there. Never check the trial branch out into the main checkout and never edit the trial branch.

## Scenarios

1. **The new tests.** Run `node tests/check-sarm-s2a-reader-merge.js`: it passes in under 30 seconds. (AC1 to AC5, AC7)
2. **The guard.** Run `node tests/check-sarm-s1-reader-merge.js`: it passes; the eight converted files are gone from `known-pending` and the eight hidden-list readers are `tolerant`. (AC5)
3. **Unchanged files.** Run `git diff --stat origin/master -- .github/pipeline-state.json .github/pipeline-state-archive.json .github/pipeline-state.schema.json scripts/archive-completed-features.js scripts/lib/pipeline-state-loader.js src/web-ui/modules/repo-work.js`: it prints nothing. (AC6)
4. **Pages on the trial branch.** In the scratch worktree start the web interface locally (`COPILOT_REPO_PATH` pointing at it), open the playback page and the artefact trace page for one archived slug: both resolve; the feature picker and the kanban board do not list it. Stop only the process you started. (AC2, AC3, AC4)
5. **The status report.** Run `node scripts/generate-status-report.js` in the scratch worktree: the body lists active features and one line reports the number archived. (AC4)
6. **Read the code.** Open `src/enforcement/state-archive-lookup.js`: `findFeature` reads the archive only on a miss, treats a bad archive as a miss, and writes nothing. Grep `src/` for `scripts/`: no production file requires from it. (AC1)
7. **The inventory still matches.** Re-run the search in `reference/reader-inventory.md` and check every file it finds is on the guard's register or unscanned list. (AC5)
