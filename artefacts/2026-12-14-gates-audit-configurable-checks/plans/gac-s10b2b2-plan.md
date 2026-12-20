# Point a refused move on at the refresh control, and bound the cost of the live read on the gates view — Implementation Plan

> **For agent execution:** single session, one pull request. The story adds no injectable adapter of the kind CLAUDE.md D37 describes: the memory module is plain state with a real default clock (a real clock is the safe default, so the stub-throws rule does not apply, as the story states), and the new seams (`deps.resolveTimeoutMs`, `deps.setTimer`, `deps.clearTimer`) default to the real timers. There is therefore no wiring task in `server.js` (the story forbids editing it); the real defaults are exercised by tests T32, T36 and T43.

**Goal:** Make every test in the gac-s10b2b2 test plan pass (16 criteria, 64 numbered tests T1 to T64 and 3 non-functional tests N1 to N3) with no scope beyond the story.
**Branch:** `feature/gac-s10b2b2`
**Worktree:** `.worktrees/gac-s10b2b2`
**Test command:** `node tests/check-gac-s10b2b2-refresh-link-and-memo.js` (with `NODE_PATH` set to the main checkout's `node_modules`). The full suite is not run in this worktree (it makes git commits). Also run `tests/check-gac-s10b1c1-confirm-refusal.js`, `tests/check-gac-s10b1c2-relay-wiring.js`, `tests/check-gac-s10c2-web-modes.js`, `tests/check-gac-s10b2b1-gates-view-notices.js`, `tests/check-gac-s2-gates-view.js`, `tests/check-gac-s3-gate-panel.js`, `node scripts/check-gate-list.js`, `node scripts/check-journey-fixture-usage.js tests/check-gac-s10b2b2-refresh-link-and-memo.js` and `node scripts/check-design-tokens.js` on each changed file (`--base origin/master` for the three files that already hold colours).

## Tasks

1. Write the failing tests first and run them (the red run is recorded below): the new file, with the nested runs of other check files (T56 to T58) switched off by default for speed and on with `GAC_S10B2B2_NESTED=1`.
2. Wording module: add `REFRESH_SENTENCE` (the one copy of the sentence).
3. New memory module `src/web-ui/modules/tenant-rules-view-memo.js` (a `Map`, an injectable clock whose default is `Date.now`, 500 entries, 10000 millisecond age limit).
4. `journey.js`: the product id check (the UUID pattern `gates.js` uses), the sentence and `refreshUrl` for the eight classes, the second paragraph of the refusal page.
5. `products.js`: the board relay carries `refreshUrl` only when it is a string that starts with `/gates?product=`.
6. `gates.js`: `readRulesForView` races the resolver against `deps.resolveTimeoutMs` (default 1700) through `deps.setTimer` and `deps.clearTimer`; the memory is read after the product is validated and has a repository and before the resolver; `handlePostRulesRefresh` clears the entry (lower-cased id) for every outcome except `not-found`, and before it redirects.
7. The listed contract changes to the two merged test files (the `expectedMessage` helpers, the key set, T46, the `refreshUrl` assertions in I4 to I8); `tests/check-gac-s10c2-web-modes.js` is not touched.
8. Update the moved `journey.js` lines in `governance/check-list.json`; run `node scripts/check-gate-list.js`.
9. Independent review with at least 15 mutation checks; fix findings; re-run the surviving mutations against any new tests.

## Red run (tests written first, source untouched)

`node tests/check-gac-s10b2b2-refresh-link-and-memo.js` before any source edit: 12 passed, 55 failed. Guards that passed red as the plan expects: T19 (a non-UUID product id has no sentence yet), T22 and T24 (the two classes have no sentence), T26 (a journey with no product), T56 to T58 (the nested runs are off by default, so they pass trivially), T59 to T62 (the check list guards and fixture usage), N2 (no canary in any output). Everything else failed: the memo module did not exist (T1 to T9, T31 to T53, T63, N1), and the refusal carried no sentence, no `refreshUrl` and no link (T10 to T18, T20 to T21, T23, T25, T27 to T30, N3), and the two merged test files and `rule-file-wording.js` did not yet carry the listed changes (T54, T55, T64).

## Decisions made while planning (not stated in the story)

- The nested runs of other check files (T56 to T58 of the test plan) are opt-in through `GAC_S10B2B2_NESTED=1`: the suite runner already runs those files, and nesting them would push the story file towards the runner's 120 second limit. T58 always checks that the web modes file holds no refresh sentence.
- One copy of `journey.js`, `products.js` and the journey store is loaded for the whole file (the merged tests reload them per test); a request that needs a different state sets it through the existing setters.
- A class that is not a known class name is stored by the memory as `fetch-failed`, so no free text can reach an entry.
- A `resolveTimeoutMs` that is not a positive finite number falls back to 1700.
