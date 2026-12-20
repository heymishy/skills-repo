# Contract Proposal: A definition-of-done gate advance moves the story to the definition-of-done stage

**What will be built:** in `src/enforcement/cli-gate-advance.js`, after validation has passed and before the call to `advance()`, the definition-of-done gate adds `stage=definition-of-done` to the fields when the caller named no `stage`; a new test file `tests/check-gasb-s1-gate-advance-stage.js`; a short paragraph in the state update section of `skills/definition-of-done/SKILL.md` showing the gate advance call with the dated feature slug and saying the gate sets the stage.

**What will NOT be built:** no stage default for the other six gates; no `dorStatus` default; no change to `advance()`, its boolean list or its messages; no change to `gate-map.js`, the validators in `cli-outer-loop.js` or the journey sync; no CLAUDE.md change; no acceptance of undated feature slugs. The quirks listed in `reference/root-cause.md` (usage text with no fields at other gates, boolean fields stored as text, dated slug) are built or documented only if the owner's answers to `reference/owner-confirmations.md` (C2 to C6) say so; the default scope is the stage bug alone.

**How each AC will be verified:** as the test plan's table, then the verification script by hand.

**Assumptions:** the owner takes the recommended answer for every confirmation; tests run with `NODE_ENV=test` so the journey sync is not wired.

**schemaDepends:** []

**Estimated touch points:** Files: src/enforcement/cli-gate-advance.js, tests/check-gasb-s1-gate-advance-stage.js, skills/definition-of-done/SKILL.md. Services: none. APIs: none.
