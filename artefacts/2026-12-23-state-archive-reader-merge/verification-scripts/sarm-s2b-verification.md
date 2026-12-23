# AC Verification Script: State-changing commands refuse on archived features, the integrity script checks the archive file, and trace validation sees archived tracks (sarm-s2b)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2b.md
**Script version:** 1

## Setup

A checkout with the change and Node, with `NODE_PATH` set to the repository's `node_modules`. Do not run the full `npm test`. Scenarios 3 to 6 use a scratch worktree of `origin/chore/archive-completed-features-2026-12-23` (a folder outside the main checkout) with the build's changed files copied in. Never check the trial branch out into the main checkout, never edit it, and never run `advance` against the real state file of the main checkout.

## Scenarios

1. **The new tests.** Run `node tests/check-sarm-s2b-reader-merge.js`: it passes in under 30 seconds (PowerShell cases may print a stated skip). (AC1 to AC5, AC7)
2. **The guard and existing tests.** Run `node tests/check-sarm-s1-reader-merge.js` and the existing tests of `advance`, `gate-advance`, `init`, the review server and the integrity script: all pass; the seven files are off `known-pending`. (AC5, AC7)
3. **An archived feature through the command line.** In the scratch worktree pick one archived slug and run `node bin/skills advance <slug> <story> health=green`, `node bin/skills gate-advance <slug> <story> definition-of-done <any artefact path>` and `node bin/skills init <slug>`: each refuses with the archived message and the stated exit code, and `git status` in the scratch worktree shows no change to either state file. Then run `advance` on an active feature and confirm it works (revert with `git checkout --` in the scratch worktree). (AC1)
4. **A partial archive.** In the scratch worktree find or make (by hand, in the scratch copy only) a feature present in both files, and run `advance` on a story id that is only in the archive: it refuses and no second copy of the story appears. (AC1)
5. **Trace validation.** In the scratch worktree run `bash scripts/validate-trace.sh` (and `pwsh scripts/validate-trace.ps1` where available): the discovery check does not fail for archived short-track folders. In a scratch copy move a standard-track feature to the archive and remove its `discovery.md`: the check fails. (AC3)
6. **The integrity script.** In the scratch worktree run `node scripts/check-pipeline-state-integrity.js`: exit 0. Corrupt the archive file in the scratch copy (cut the last line): exit 1 naming the archive file. Restore it. (AC4)
7. **Unchanged files.** Run `git diff --stat origin/master -- .github/pipeline-state.json .github/pipeline-state-archive.json .github/pipeline-state.schema.json scripts/archive-completed-features.js scripts/lib/pipeline-state-loader.js`: it prints nothing. (AC6)
8. **Read the code.** Open the three command files: the refusal comes before any write, the message is the one in the story, and nothing under `src/` requires `scripts/`. Open the integrity script and confirm no cross-story rule needs the merged view (or that it uses it). (AC1, AC4)
