# Show the organisation's settings beside the platform's, with rejections and the file's hash, on the gates view — Implementation Plan

> **For agent execution:** single session, one pull request. The story adds no injectable adapter of the kind CLAUDE.md D37 describes. It adds three test seams on the existing `deps` argument of `handleGetGates` (`deps.resolveTenantRules`, `deps.loadPlatformFloors`, `deps.latestRuleFileHash`); each defaults to the real code and none is a stub. The production wiring already exists in `server.js` (which the story forbids editing), so there is no wiring task in `server.js`; the real default of the hash seam is pinned by the test T43 added at build.

**Goal:** Make every test in the gac-s10c4a test plan pass (19 acceptance criteria, 42 numbered tests T1 to T42, the added test T43 for the default of the hash seam, and 4 non-functional tests N1 to N4) with no scope beyond the story.
**Branch:** `feature/gac-s10c4a`
**Worktree:** `.worktrees/gac-s10c4a`
**Test command:** `node tests/check-gac-s10c4a-gates-settings.js` (with `NODE_PATH` set to the main checkout's `node_modules`; no `npm ci` in the worktree). The full suite is not run in this worktree (it makes git commits). Also run `tests/check-gac-s2-gates-view.js`, `tests/check-gac-s3-gate-panel.js`, `tests/check-gac-s10b2b1-gates-view-notices.js`, `tests/check-gac-s10b2b2-refresh-link-and-memo.js`, `node scripts/check-gate-list.js`, `node scripts/check-journey-fixture-usage.js tests/check-gac-s10c4a-gates-settings.js` and `node scripts/check-design-tokens.js <file> --base origin/master` on `src/web-ui/modules/gates-settings.js` and `src/web-ui/routes/gates.js`.

## Tasks

1. Write the four fixtures and the failing test file first (the red run is recorded below). The nested runs of other check files (T40) are opt in through `GAC_S10C4A_NESTED=1`, so the file stays fast (about one second alone); T37 calls the design token scanner in process instead of spawning it.
2. Builder module (separate task): `src/web-ui/modules/gates-settings.js` exporting `buildSettingsView({ resolved, platform, hashRow, hashError })`, `SETTINGS_CSS` and the CI note. Platform fault blocks, the table (platform-only unless the state is `file`), high minimum notices, the rejection, not recognised and note blocks, the hash line and the CI note, all inside the one element marked `data-gv="settings"`.
3. Route call with the three seams (separate task): `handleGetGates` keeps the one resolved object `buildNotices` already obtained (it now returns `{ html, rules }`), reads the platform values through `deps.loadPlatformFloors`, reads the last recorded hash through `deps.latestRuleFileHash` once with (session tenant, product id), and builds `view.settings`; `renderGatesBody` places it after the notice block and before the legend, and adds `SETTINGS_CSS` to the one style block.
4. Check of the defaults (separate task): T43 calls `handleGetGates` with no hash seam and a wired store, and asserts the stored hash appears, the no-row line, and the fallback line when the store throws.
5. Two mechanical changes to merged test files, both pinned page-structure expectations that the new block (placed by the story after the notices and before the legend) necessarily moves: `tests/check-gac-s2-gates-view.js` (the helper that takes the text above the diagram now also stops at the settings block) and `tests/check-gac-s10b2b1-gates-view-notices.js` T36 (with no pool the introductory paragraph is now followed by the settings block, then the legend). No assertion is weakened.
6. Run the design token check on both changed files, `check-gate-list`, `check-journey-fixture-usage`; independent review with at least 15 mutation checks; fix findings; re-run the surviving mutations against any new tests.

## Red run (tests written first, source untouched)

`node tests/check-gac-s10c4a-gates-settings.js` before any source edit: 3 passed, 44 failed. The three that passed red as the plan expects: T38 (the six fixtures and the platform values, a check on files that now exist), T39 (`check-gate-list` passes today, a regression guard) and T40 (the nested runs are off by default). Everything else failed: the module did not exist (T1 to T25, T41, T42), and the page carried no settings block (T26 to T36, T43, N1 to N4), and the changed files did not exist for T37. After the build: 47 passed, 0 failed.

## Decisions made while building (not stated in the story)

- A product the viewer chose that has no connected repository still gets the hash lookup (it is a product), with `resolved` null: the platform-only table and the hash line, never a changed notice. A tenant with no product that has a repository gets no resolver call and no hash call.
- The `Platform fault: ` prefix and a closing full stop are added around each platform notice's own text, giving the two exact sentences of gac-s10c4b.
- The organisation column and the high minimum notices are shown only for the resolver state `file`; every other state gets the platform-only table.
- A recorded row that is not an object, or whose hash is neither text nor null, is shown as `The last recorded hash could not be read.`
- The changed notice, both hash lines and the other hash lines are plain paragraphs (not `role="alert"`), because the story gives them no role; the platform fault and high minimum blocks are `role="alert"` as stated.
- T42 ignores comment lines that name the forbidden session field as a warning (two exist in `src/web-ui/routes/auth.js` and `github-org-bulk-add.js`).
