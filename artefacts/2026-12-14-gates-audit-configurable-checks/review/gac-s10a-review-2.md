# Review Report: Hold the platform floors as data and read an organisation's rule file text against them — Run 2

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey.js, skills.js or journeys.js test file in scope)
**Outcome:** PASS (no HIGH; three MEDIUM to fix in the same edit, because two of them change what the test plan asserts)

## Review diff against run 1

| Run 1 finding | Status in run 2 |
|---|---|
| 1-H1 floors file fail open | Resolved. "Fail closed on missing platform data", AC11, AC12, AC13 cover missing, corrupt, array and out of range floors and a bad modes file; `LAST_RESORT` is the only literal left in code. Verified against `src/enforcement/cli-outer-loop.js`: the three literals are at lines 229, 643 and 660 and nothing else compares an AC count. |
| 1-M1 interface and call sites | Resolved. Pure function plus loader, `context.settings`, four call sites named. One trap remains (2-M1). |
| 1-M2 combination rule | Resolved. Formula and clarification table; the owner accepted the clarifications and changed rule 4 (decisions.md 2026-12-18). |
| 1-M3 hash input | Resolved in definition (BOM and CRLF normalised, AC8). A related size-limit disagreement between surfaces remains (2-M2). |
| 1-M4 AC7 not testable | Claimed resolved by AC14 and AC15; AC15's fixture design is flawed (2-M3). Partly resolved. |
| 1-M5 check-list touchpoints | Resolved for `cli-outer-loop.js` (AC14, "Touchpoints that change"). Not carried into gac-s10b and gac-s10c, see their run 2 reports. |
| 1-L1 to 1-L6 | Resolved. |

## HIGH findings

None.

## MEDIUM findings

- **[2-M1]** C / E — AC13 and "How validators receive settings". The story adds `context.settings` to a parameter that already means something else. In `cli-outer-loop.js`, `context` goes to `validateBranchComplete(resolved, repoRoot, context)`; `checkSkip` tests `if (context && (file.parts[0] !== 'artefacts' || file.parts[1] !== context.featureFolder))` and `checkInnerLoopArtefacts` tests `context && !context.storyIds.includes(storyId)`. `context` is used as a truthiness flag for the branch-complete gate. Failure scenario: gac-s10c builds `{ settings }` and passes it for every gate from `cli-gate-advance.js` (which today passes `undefined` except for branch-complete); for `branch-complete` the object is truthy with no `featureFolder`, so every inner-loop artefact is reported as "not in artefacts/undefined/" and an unrelated gate starts failing. Nothing in AC13 or the existing tests (which pass no context) catches it. Fix: add an AC that `context.settings` is read only by `definition-complete` and `definition-of-ready`, and that passing `{ settings }` alone to `branch-complete` gives the same result as no context; or carry the settings in a separate parameter.
- **[2-M2]** C — "Size is measured on raw bytes ... before any normalisation" disagrees between surfaces for the same commit. A 10,200-byte LF file with 200 lines is 10,400 bytes in a Windows working copy with `core.autocrlf`, so the command line refuses it as malformed while the web, reading the committed blob, accepts it. That is the web/command line divergence the hash normalisation was added to prevent. Fix: measure the limit after the two normalisations (BOM removed, CRLF to LF), keep the multi-byte test (under 10240 characters but over 10240 bytes is still rejected), and add the CRLF case to AC7.
- **[2-M3]** C — AC15's frozen fixture cannot test what it says. It records, per "stored story", the old verdict "at the definition-complete gate and at definition of ready". The definition-of-ready validator takes a DoR artefact, not a story: `checkDefinitionOfReady` looks for a story reference header in the file it is given and, when there is none, marks H2 to H9 not applicable and returns OK. Run over story files it reports pass for every story and never reaches the H2 comparison the story changes. Also "every stored story whose current text still has the recorded hash": stories are edited constantly, so coverage silently shrinks. Fix: key the fixture on `artefacts/*/dor/*-dor.md` files with the hash of the DoR file and of the story it references, record both verdicts, and make the test fail when fewer than a stated minimum of entries still match.

## LOW findings

- **[2-L1]** C — AC7 holds about nine input classes under one Then. Fine as a table test, but the story says "one reason text per case" without listing the texts, so the test plan will invent wording. Name them.
- **[2-L2]** E — Duplicate-key detection at any depth cannot use `JSON.parse` (the last duplicate wins silently; `__proto__` becomes an own property). A small tokenizer is needed and "same key" must be defined on the decoded name (`"schemaVersion"` and `"schemaVersion"`). Complexity 2 is understated; rate 3 or say how it is done.
- **[2-L3]** C — A `context.settings` value that is a valid integer below a later, raised platform floor (3 when the floor is 5) is accepted by the validator, which only guards 3 to 20. The no-weakening guarantee then lives only in `interpretTenantRules`; state that no caller may pass anything else.
- **[2-L4]** C — The last resort is the current floor (3, 3, `block`), not the floor in a corrupt file. If the platform has raised a floor to 5 and the file is then corrupted, the effective value drops to 3. Say this is accepted.
- **[2-L5]** C — The `floors-unreadable` and `modes-unreadable` notices are returned but no story shows or records them (see gac-s10c 2-M8).
- **[2-L6]** C — AC14 asserts three things (messages, `check-gate-list`, existing tests). State they are three checks of one condition or split.
- **[2-L7]** D — A string input is encoded as UTF-8 first; text the web adapter already decoded may have replaced invalid bytes with U+FFFD, so the web hash can differ from the command line hash for a file with invalid UTF-8. Treat invalid UTF-8 as malformed.

## SCORE

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 3 | PASS (AC15 fixture flawed, AC7 and AC14 dense) |
| Completeness | 4 | PASS |

Category E: ADR-012 and ADR-013 respected; MC-SEC-01 respected; product constraints 2 and 5 cited; no guardrail violated.

## VERDICT

PASS — no HIGH finding. Resolve 2-M1, 2-M2 and 2-M3 before /test-plan because they change the interface and two test designs. Readiness for /test-plan: ready after those three edits.
