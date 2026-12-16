# AC Verification Script: The design colour check fails only on colours a change adds

**Story reference:** artefacts/2026-12-17-design-token-check-fix/stories/dtc-s1.md
**Script version:** 1

## Setup

A copy of the repository with the change, and Node. Commands run from the repository root.

## Scenarios

1. **Existing colours do not fail.** Run `node scripts/check-design-tokens.js src/web-ui/utils/html-shell.js --base origin/master`. It passes and says how many existing colours it did not count.
2. **A new colour fails.** Add `#123456` to a style in that file and run it again. It fails and names the colour. Undo the change.
3. **A new file is judged in full.** Create a file containing an off-palette colour and run the check on it. It fails.
4. **Issue numbers are not colours.** Run it on `src/web-ui/server.js` with no `--base`. The issue number is not reported.
5. **A wrong base never passes.** Run it with `--base nosuchref`. It reports an error and fails.
6. **Old behaviour kept.** Run it on `html-shell.js` with no `--base`. Its off-palette colours are still listed (17 uses on 2026-12-17).
7. **The skill says so.** Read the design token block in the definition of ready skill. It names the base option and the second run.
