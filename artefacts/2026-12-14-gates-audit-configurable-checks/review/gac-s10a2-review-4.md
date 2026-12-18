# Review Report: Hold the platform floors as data and let the definition validators take organisation settings, with unchanged verdicts proven — Run 4

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a2.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey.js, skills.js or journeys.js test file in scope)
**Outcome:** PASS (no HIGH; three MEDIUM)

## Review diff against runs 1 to 3 (checked against the real code)

| Earlier finding | Status in run 4 |
|---|---|
| 1-H1 floors file fails open | Resolved in design: `LAST_RESORT`, AC1 to AC3. The location the loader reads from is still open (4-M2). |
| 1-M1 interface and call sites | Resolved. Verified call sites: `gate-check-results.js` 187, `journey.js` 2807, `cli-gate-advance.js` 217, `bin/skills` 36, `governance-package.js` 293 (CI, gac-s10c3). No other non-test caller of `validate`. |
| 1-M4 old verdicts testable | Resolved in intent: AC13. Verified by running the unchanged validator: 786 DoR files, 569 reach check H2, 52 fail H2, so the floors 40 and 5 are reachable. The fixture hash is not portable (4-M1). |
| 1-M5 check-list and test touchpoints | Resolved. Verified: `governance/check-list.json` quotes the H2 text at lines 1146 and 1189 only; it does not quote `DEFINITION_COMPLETE FAIL`; 35 entries cite `cli-outer-loop.js`. |
| 2-M1 `context` truthiness | Resolved (separate fifth parameter, AC10). Verified `validate(artefactPath, gateName, repoRoot, context)` at line 534. |
| 2-M3 fixture cannot reach H2 | Resolved (DoR-file keyed). |
| 3-M1 impossible two-message AC | Resolved: AC5 to AC7 each have a story shape that exists. |
| 3-M2 alias | Resolved: AC8, and `dor-signed-off` falls through to the same code (verified lines 560 to 569). |
| 3-M3 partly bad modes file | Resolved: one rule, every stage `block`, AC3; it matches `readCheckModes` (verified lines 39 to 60). |
| 3-L1, 3-L3, 3-L4 | Resolved. |

Claimed but not resolved: none outright; the fixture claim holds only on one operating system (4-M1) and 1-H1's "platform data cannot be tampered with" depends on 4-M2.

## HIGH findings — must resolve before /test-plan

None.

## MEDIUM findings — resolve or acknowledge in /decisions

- **[4-M1]** C / E — The frozen fixture cannot match on every machine. AC13 stores "the DoR file's path and SHA-256" and "the referenced story's path and SHA-256" with no line-ending rule, and the test fails when fewer than 40 entries match. Verified here: `core.autocrlf` is `true` and `git ls-files --eol` shows `i/lf w/crlf` for the DoR files, so the same committed file hashes differently on a Windows working copy and on the Linux CI runner. Scenario: the fixture is generated on this Windows machine (hashes of CRLF bytes), CI on Linux hashes LF bytes, zero entries match, and AC13 fails (it fails rather than skips by design). Fix: state that both hashes are SHA-256 of the text after removing a byte order mark and turning CRLF into LF (the same normalisation as gac-s10a1's hash), and use that function.
- **[4-M2]** E — Where the platform's own floors and modes are read from is not stated, and the signature invites the wrong place. `loadPlatformFloors(repoRoot)` takes a repository root, and validators "use the platform values from the loader" when no `settings` is given, so each `validate(path, gate, repoRoot)` call would read `<repoRoot>/governance/platform-floors.json` and `check-modes.json` from the checkout being judged. Today `readCheckModes` anchors at `__dirname` (the platform install: `DEFAULT_MODES_FILE`), and the web's `getRepoRoot(req)` can be a per-tenant directory (`WUCE_TENANT_ROOT_BASE`, `adapters/repo-root.js` line 14). Scenarios: (a) on a deployment that sets a tenant root, the tenant directory has no `governance/` files, so the loader returns the last resort with `mode: 'block'` and every stage of every tenant blocks; (b) a tenant checkout that carries its own `governance/check-modes.json` with `warn` for definition of ready lowers the platform's mode (the Tier 3 control). Fix: say the loader reads from the platform install directory (path derived from the module, with a setter for tests, as `setModesPath` does), never from the repository root being judged; the command line, whose working copy is the platform checkout, passes that same directory. Also say the result is read once per process or cached (the 5 millisecond NFR is per call, and `validate` is called 570 times by the fixture test).
- **[4-M3]** C — `readModesFile(path)` has no stage list. The five stages live in `STAGE_GATES` in `src/web-ui/modules/gate-check-results.js`; `src/enforcement/platform-floors.js` cannot import a web module (ADR-013 direction) and AC3 ("valid for four stages and invalid for the fifth") needs the list. Scenario: the builder hard-codes the five names a second time, or `readCheckModes` passes its own list; the two drift when a stage is added. Fix: `readModesFile(path, stageNames)` with the caller supplying the names, or the stage list moves to the modes file itself.

## LOW findings — note for retrospective

- **[4-L1]** C — AC4 ("the minimums are the platform values (3)") has no observable outcome. Say: a story with 3 criteria passes `definition-complete` and H2 with no `settings`.
- **[4-L2]** C — AC12 holds two outcomes (the check-list script passes; T8c and T9c pass) and AC14 is a source scan for a literal 3 in comparisons, which breaks on harmless refactors. Merge AC12's two halves into one named command (`npm test` slice) or split; keep AC14 as a reviewer point or scan for the exact three patterns.
- **[4-L3]** D — The touchpoint list names T8c and T9c but not the other tests that assert the same strings: `tests/check-gac-s4-web-check-results.js` and `tests/check-gav-s1-gate-advance-validation.js` also contain `minimum 3 ACs` or `DEFINITION_COMPLETE FAIL` (verified by search). They pass if the default text is unchanged, so AC11 is their guard; name them.
- **[4-L4]** C — AC2 says "a corrupt floors file and an organisation file" run through "the loader and `interpretTenantRules`" but the platform modes also come from the loader; say which fixture modes the run uses.
- **[4-L5]** D — 217 of the 786 DoR files have no story reference header, so check H2 is `not-run` and passes for them whatever the threshold (verified). The fixture is keyed on files that reach H2, which is right; the consequence for the feature is raised in gac-s10c1a (4-M3).

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 3 | PASS at the threshold (4-L1, 4-L2) |
| Completeness | 3 | PASS at the threshold (4-M1, 4-M2, 4-M3) |

Category E: ADR-013 respected; product constraint 2 (floors cannot be weakened) is at risk through 4-M2 until the read location is fixed. Category F, G, H: N/A.

## Feasibility, sizing, isolation

- Feasibility: the three comparison lines (229, 643, 660), the message texts, the `dor-signed-off` fall through, the check-list quote lines 1146 and 1189 and the `readCheckModes` shape all match the story. `ruleVersion()` hashes the whole validator file (verified), so the rule version of recorded rows changes once.
- Sizing: 14 ACs on the code that decides pass or fail for every existing story, plus a one-off fixture generator and the check-list edit. One pass is feasible but it is the heaviest of the first group per line changed; keep the generator and the first fixture commit before any source edit, as the story says.
- Security: a corrupt platform file can only make rules stricter (last resort 3, 3, `block`); see 4-M2 for the reverse direction.

## Readiness for /test-plan

Ready after named edits: 4-M1 (normalised hashes), 4-M2 (platform install location), 4-M3 (stage list parameter).

## Summary

0 HIGH, 3 MEDIUM, 5 LOW.
**Outcome:** PASS — no criterion below 3 and no HIGH finding; resolve 4-M1 and 4-M2 before the test plan because the fixture test and the Tier 3 control depend on them.
