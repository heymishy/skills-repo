## Implementation plan: gac-s17a, record each check's result when the command line passes a stage

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s17a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s17a-test-plan.md
**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s17a-dor-contract.md
**Worktree:** .worktrees/gac-s17a, branch feature/gac-s17a, from origin/master at 4091218e1.

Abbreviations: AC (acceptance criterion), ADR (architecture decision record), CRLF (carriage return and line feed line endings).

## File map

| File | Change |
|------|--------|
| .github/pipeline-state.schema.json | Add `gateChecks` to both story shapes first (ADR-003). The file has CRLF line endings, so it is edited by a script that keeps them. |
| src/enforcement/cli-advance.js | New exported `recordGateChecks(featureSlug, storyId, gateName, entry, repoRoot)`: reads the state file, finds the story with `findStory`, refuses forbidden names, replaces `story.gateChecks[gate]`, writes through a temporary file then a rename. Returns `{ ok }` or `{ ok: false, reason: 'read' or 'write' }`. It never changes `updatedAt` of the story or the feature. |
| src/enforcement/working-copy-rules.js | `thresholdRules` also returns `ruleFile` (`{ source: 'working-copy', hash }`, hash `none` when no file) for the three threshold gates. Printed lines unchanged. |
| src/enforcement/cli-gate-advance.js | One call after a successful advance. The require line is edited in place and new helpers go at the end of the file, so every line cited by governance/check-list.json (up to line 221) stays where it is. |
| src/web-ui/routes/gates.js | One Limits sentence. |
| governance/check-list.json | One note on the entry `A gate writes only its own fields`. |
| tests/check-gac-s2-gates-view.js | The quoted sentence. |
| tests/check-gac-s17a-record-checks.js | New, the 35 tests of the plan. |

## Tasks

1. Red: write tests/check-gac-s17a-record-checks.js, run it alone, commit failing, record the red counts.
2. Schema first: add `gateChecks` to both story shapes.
3. `recordGateChecks` in cli-advance.js (the handler and its function).
4. `ruleFile` from `thresholdRules`.
5. Call in `gateAdvance` and the two fixed failure lines (separate from task 3: this is the wiring into the command).
6. The Limits sentence, the check list note and the quoting test.
7. Run the new file and the neighbours alone, record times.

## Decisions taken while planning

- The repository's own `src/enforcement/schema-validator.js` checks only types, required and minimum; it does not read `enum` or `additionalProperties`. So T1 to T4 walk the real schema's `gateChecks` subschema with a small strict walker written in the test (type, enum, required, additionalProperties, date-time format, items, maxLength). `scripts/check-pipeline-state-integrity.js` is run unchanged (contract) and accepts the record; it does not itself reject `passed`.
- The rule version is computed in the enforcement package the same way as `ruleVersionOf` in the web module (first 12 hex characters of SHA-256 of cli-outer-loop.js, byte order mark removed, CRLF turned into LF). T17 and T18 compare the two.
- A feature level gate called for a story that does not exist leaves nothing to record on: nothing is recorded and no line is printed (the advance wrote nothing for a story either).
