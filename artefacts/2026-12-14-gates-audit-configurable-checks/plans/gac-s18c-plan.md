# Implementation plan: gac-s18c run an organisation's added checks on the web, record each result, and refuse the move on when a blocking one fails

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18c.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18c-test-plan.md
**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s18c-dor-contract.md
**Branch:** feature/gac-s18c, worktree `.worktrees/gac-s18c`

## Decisions taken while planning (carry-forward points of the independent reviews of gac-s18a and gac-s18b)

- The judge `evaluateAddedChecks` is called once per stage with all the entries of that stage, never once per entry.
- A `not-run` added check never blocks, whatever its mode (AC7 of the story: "never blocks or fails"). It is saved as `not-run` and shown as `not judged`. The reader of gac-s18a already rejects an entry with an unknown type or an invalid name, so a block entry reaches the judge only in a shape it can judge.
- `buildOrgCheckId` throws `TypeError` for an invalid name. Names are checked one by one before the judge is called; an entry with an invalid name is left out and counted in `orgSkipped`. If the judge itself throws, every entry of the stage is saved as `not-run` with a fixed detail.
- Everything from the file that is shown (name, message) is escaped; nothing from the file is logged. An empty-string message or description is treated like null.
- Over 1 MB: the size is read with `statSync` first, and the file is not read; each entry is `not-run` with the judge's own sentence.

## Tasks (commit in this order)

1. **Red tests.** Write `tests/check-gac-s18c-web-added-checks.js` (the plan's T1 to T57, grouped) and amend the `FIELDS` list of `tests/check-gac-s10b1a-resolve-tenant-rules.js`. Commit failing; record red counts.
2. **Resolver fields.** `src/web-ui/modules/tenant-rules.js`: `build` gains `addedChecks` and `ciChecks` (`[]` unless given); state `file` passes the interpreted arrays.
3. **Row building and the runner.** `src/web-ui/modules/gate-check-results.js`: read the artefact once, call the judge once, append the added results after the platform checks, `buildRows` lets an added row carry its own mode, `appliedSettingsText` stores `null` for the given value of a rejection whose setting ends `.message` or `.description`, the outcome gains `orgFailed`, `orgNotJudged`, `orgBlocking`; notice data and rendering gain the added lines; `orgRefuses` and `sendOrgRefusal` build the refusal.
4. **Production wiring (separate task, CLAUDE.md D37).** `src/web-ui/routes/journey.js`: one refusal block after `runAndRecord` that calls `orgRefuses` and `sendOrgRefusal` (no new adapter; the existing store adapter and its unwired throw are unchanged). The wiring test is T48 (two organisations record different rows through the real resolver and the real `runAndRecord`, with only the reader and the store doubled) together with T29 to T33 (the real handler refuses at all five stages). In the same commit refresh the cited line numbers of `governance/check-list.json`; `node scripts/check-gate-list.js` and `tests/check-gac-s1-check-list.js` must pass.
5. **Run and record.** Run the new file and each neighbour test alone, one node process at a time; record counts and times.
