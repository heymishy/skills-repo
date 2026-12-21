# Implementation plan: gac-s19 show an organisation's own rule file text inside the gates view

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s19.md. **Contract:** dor/gac-s19-dor-contract.md (binding). **Branch:** feature/gac-s19, worktree `.worktrees/gac-s19`. Signed off by the engineering lead on 2026-12-21.

No injectable adapter is added, so there is no production wiring task (D37 does not apply beyond reusing the existing reader and cache, which the REAL tests drive with reader doubles shaped as the real adapter returns, asserting what is shown and withheld).

## Tasks

1. **Red first.** Write `tests/check-gac-s19-rule-text.js` (T1 to T32, H1 to H5, N1 to N3) and `tests/e2e/gac-s19-rule-text-view.spec.js` (E1 to E5); amend the `FIELDS` list of `tests/check-gac-s10b1a-resolve-tenant-rules.js` (fourteen fields). Commit them failing and record the red counts below before touching source.
2. **Normaliser export.** `src/enforcement/tenant-rules.js` exports `normaliseRuleText(text)` returning `{ text, bytes }`: the text decoded after the one normaliser the hash uses (byte order mark removed, CRLF turned into LF) and the normalised byte length. No new rule is interpreted (ADR-013).
3. **Resolver carries `text`.** `src/web-ui/modules/tenant-rules.js` `build()` gains the fourteenth field `text`; set only for `file` and for `malformed` within 10240 normalised bytes; `null` everywhere else. No new fetch, no cache field, no log line.
4. **Render module.** New `src/web-ui/modules/gates-rule-text.js`: `renderRuleText(resolved)` and `RULE_TEXT_CSS` (tokens only, one 768 pixel rule), requiring only `escHtml`.
5. **Builder call.** `src/web-ui/modules/gates-settings.js` `buildSettingsView` calls the render function at the bottom of the settings block, above the last recorded hash line, and its `SETTINGS_CSS` includes the new styles. `routes/gates.js` and `server.js` are untouched.
6. **Capability matrix.** List the new spec once, lane extended, in `tests/e2e/capability-matrix.json`; run `tests/check-lpw-s2-capability-matrix.js`.
7. **Verify.** Run the new files, the browser spec if it can run, the neighbour files, `scripts/check-gate-list.js` and `scripts/check-design-tokens.js`.

## Red counts (recorded before any source change)

Run before any source change, with NODE_PATH set to the main node_modules:

- `tests/check-gac-s19-rule-text.js`: 13 passed, 27 failed, 40 tests (the 13 passing are controls and absence checks, for example T21 to T23, T30, T31, H3, H5, N3).
- `tests/check-gac-s10b1a-resolve-tenant-rules.js` (amended field list): 49 passed, 7 failed, 56 tests (every failure is the fourteenth field).
- `tests/e2e/gac-s19-rule-text-view.spec.js`: not run red (it fails by construction until the module exists; its first real run is after the build).

## Results

- `tests/check-gac-s19-rule-text.js`: 40 passed, 0 failed (about 0.5 seconds).
- `tests/e2e/gac-s19-rule-text-view.spec.js`: 5 passed (6.3 seconds), real Chromium via Playwright from the worktree with the main node_modules and NODE_ENV=test, on Windows only (not run on Linux or in CI).
- Neighbours all passed: gac-s10a1, s10b1a (56), s10b1b (80), s10b1c1, s10b1c2, s10b2a, s10b2b1 (about 55 seconds, as before), s10b2b2, s10c1a, s10c1b, s10c2, s10c3a, s10c3b, s10c4a, s10c4b, gac-s2, gac-s3, gac-s1, gac-s21, lpw-s2 capability matrix, scripts/check-gate-list.js.
- `scripts/check-design-tokens.js --base origin/master` on gates-rule-text.js and gates-settings.js: PASS.
- Deviations: the exported normaliser is `normaliseRuleText(text)` returning `{ text, bytes }`, and `MAX_RULE_TEXT_BYTES` is also exported from `src/enforcement/tenant-rules.js` (named in no artefact). The schema, hash and read time lines sit inside the details element above the pre.
