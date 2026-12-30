# Keep user-typed names from running as script: implementation plan (ihsi-s1)

**Goal:** Make every test in the ihsi-s1 test plan pass without adding anything beyond the contract.
**Branch:** `feature/ihsi-s1`
**Worktree:** `.worktrees/ihsi-s1`
**Test command:** `node tests/check-ihsi-s1-escape-names-in-page-script.js`, then `npm test`

## File map

Modify `src/web-ui/utils/html-shell.js` (shared helper), `src/web-ui/routes/products.js` (two buttons), `src/web-ui/routes/features.js` (delete script), `src/web-ui/routes/journeys.js` (three embedded data values). The test file already exists and fails (10 of 15).

## Task 1: shared encoder and the two buttons (acceptance criteria 1, 2)

Add to `html-shell.js` and export:

```js
function jsonForScript(value) { return String(JSON.stringify(value)).replace(/</g, '\\u003c'); }
```

In `products.js` build each argument as `_escapeHtml(JSON.stringify(value))` inside the existing double-quoted `onclick`. Expected: the ten AC1 and AC2 tests pass. Commit: `fix: pass row names to Rename and Assign pods as data`.

## Task 2: feature page delete script (acceptance criterion 3)

In `features.js` replace each `JSON.stringify(` inside the delete script's page text (not the request body expression) with `jsonForScript(`. Expected: the AC3 test passes. Commit: `fix: encode feature name in the delete script`.

## Task 3: journey canvas data (acceptance criterion 4)

In `journeys.js` use `jsonForScript` for `featureMetricKeysJson`, `stageDataJson` and `fieldSuggestionsJson`. Expected: all 15 tests pass. Commit: `fix: encode journey canvas data placed in script`.

## Task 4: verify (acceptance criterion 5)

Run the full suite, any matching browser specs, and a real-browser check. Expected: only the accepted `check-p4-enf-second-line` failure.
