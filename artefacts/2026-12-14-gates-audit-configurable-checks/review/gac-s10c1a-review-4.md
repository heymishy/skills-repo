# Review Report: Apply an organisation's raised thresholds to the definition checks on the web — Run 4

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c1a.md`
**Date:** 2026-12-18
**Categories run:** A, B, C, D, E / F — applies at /test-plan (journey.js) / G, H — N/A
**Outcome:** PASS (no HIGH; six MEDIUM)

## Review diff against runs 1 to 3

| Earlier finding | Status in run 4 |
|---|---|
| 3-H1 impossible Given/When/Then scenario | Resolved. Verified H2 order (lines 643 to 666): story A fails the count first, story B reaches the Given/When/Then message; the fixture raises both minimums. Note the Given/When/Then count tests each AC block for the words given, when, then anywhere in it, and the last AC block runs to the end of the file, so story B's non-Given/When/Then AC must not be last or the file's later text must avoid those words (4-L2). |
| 3-M2 resolved object | Resolved in the object; the parameter name is not (4-M2). |
| 3-M3 gate names | Resolved. |
| 3-M4 store in test mode | Partly: store named, validator not (4-M5). |
| 3-M5 nothing outside the web enforces definition-complete | Stated, and recorded in decisions.md. A second, unrecorded weakness at the web definition stage (4-M3). |
| 3-L2 only AC9 needed b2 | NOT resolved: AC9 still depends on gac-s10b2a (4-M1). |
| 3-L4 exact failure string | Partly (4-M4). |

## HIGH findings

None.

## MEDIUM findings

- **[4-M1]** C — AC9 depends on a later story. "the rows saved with gac-s10b2a carry `appliedToVerdict: true`" cannot be tested here: gac-s10b2a builds after this story and adds the columns. Delete the clause; keep `resolvedRules.appliedToVerdict` only.
- **[4-M2]** C — The way settings reach the validators is not named. `runAndRecord` today calls `args.validate(absPath, gate, repoRoot)` (line 187) and the second site calls `_validate(absPath, 'definition-of-ready', repoRoot)`. gac-s10c2 says `runAndRecord` reads `args.rules`; gac-s10b1c AC1 does not name it. State here: `runAndRecord({ ..., rules })` and both sites call `validate(path, gate, repoRoot, undefined, rules.settings)`.
- **[4-M3]** B — AC6 and AC7 record that at the web definition stage the criteria count is the total across the consolidated `definition.md` (verified: `computeArtefactSavePath` gives `artefacts/<slug>/definition.md`; only test-plan and definition-of-ready are story-scoped). An organisation minimum of 4 per story is satisfied by two stories of 3. That removes most of the feature's value at the definition stage and is not in decisions.md as a risk. Either record it for the owner, with the command line risk, or count per story section.
- **[4-M4]** C — AC8's sentence (`Set by your organisation's rule file; the platform minimum is 3.`) has no trigger. When is a failure "caused by a raised value": count at or above the platform floor but below the organisation's? The sentence hard-codes 3 although the floor is data. Also at definition of ready the failure surfaces as the 422 page or JSON (site 2), not the warning notice; say which surface carries it. As written it cannot be tested.
- **[4-M5]** C — Test seams. In `NODE_ENV=test` `server.js` wires `setValidate(function() { return { exitCode: 0 }; })` (line 1884) and `runAndRecord` returns `{ ran: false }` with no store; the story names only the store. The test plan must wire the real validator. AC10 replays about 570 entries through "sites 1 and 2"; site 2 is inline in the handler, so each replay is a full confirm. Replay site 1 over all and site 2 over a sample.
- **[4-M6]** E — Check H2 does not run when the DoR artefact has no story reference header (`checkDefinitionOfReady` skips H2 to H9). Verified: 217 of the 786 DoR files skip H2. A DoR artefact without the header passes under any threshold, so an organisation's raised minimum silently does not apply. Say so, and add one AC (a header-less DoR under the raised file: pass, with the reason recorded, or refuse).

## LOW findings

- **[4-L1]** C — AC1 names no check; the recorded name is `ac-count`.
- **[4-L2]** C — Fixture shapes: see the diff row on the Given/When/Then word test.
- **[4-L3]** C — `appliedToVerdict` is true only when the stage passes thresholds, yet modes (gac-s10c2) apply at all five stages; define the flag as "settings were passed to a validator".
- **[4-L4]** D — AC10 duplicates gac-s10a2 AC13 at the surface; keep one site-1 run and one site-2 run.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 3 | PASS at the threshold (4-M1, 4-M4) |
| Completeness | 3 | PASS at the threshold |

## Feasibility, sizing, isolation

Both call sites exist as stated (gate-check-results 187; journey 2788 and 2807). 11 ACs, one pass. Product constraint 2 holds: settings come only from `interpretTenantRules`.

## Readiness for /test-plan

Ready after named edits: 4-M1, 4-M2, 4-M4, 4-M5, with 4-M3 and 4-M6 put to the owner.

## Summary

0 HIGH, 6 MEDIUM, 4 LOW. **Outcome:** PASS.
