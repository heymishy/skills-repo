# Definition of Done: Apply an organisation's stricter stage modes on the web (gac-s10c2)

**PR:** https://github.com/heymishy/skills-repo/pull/1213 | **Merged:** 2026-12-19 (merge commit 69e680524ae464c7cb90eb08ac0c3814979a68a9)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c2.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c2-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10c2-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md` (every section of that template is present below)
**Date:** 2026-12-19

**Outcome:** COMPLETE WITH DEVIATIONS

**RELEASE RULE (read first): `releaseReady` is recorded as `false` for this story, deliberately, held with the pair gac-s10b1c1 and gac-s10b1c2.** The story changes how the web acts on an organisation's `settings.modes` (the stricter-of rule in `effectiveModeFor` in `src/web-ui/modules/gate-check-results.js`, the `mode: 'block'` field on the definition-of-ready refusal body, and every stage blocking when the platform modes file is unreadable). An organisation's modes only reach this code once an organisation's rule file is read, and that read and its refusal are delivered by gac-s10b1c1 and gac-s10b1c2, which are held and are the owner's decision. This is the same reasoning as gac-s10c1a, recorded `false` for the same reason; the one visible change with no organisation file (an unreadable platform modes file now yields the problem sentence through the same path) is covered by the tests but is not a reason to release ahead of the pair. The owner may overrule. The `releaseReady` value of every other story was not changed by this record. Rule from the pair's own records: gac-s10b1c1 must not reach production without gac-s10b1c2.

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. I re-ran on merged master (with `NODE_PATH` pointing at the main checkout's `node_modules`): `tests/check-gac-s10c2-web-modes.js` 53 passed, 0 failed; `tests/check-gac-s4-web-check-results.js` 76 passed, 0 failed; `tests/check-gac-s1-check-list.js` 56 passed, 0 failed; `tests/check-gac-s10c1a-web-thresholds.js` 58 passed, 0 failed; `tests/check-gac-s10b1c1-confirm-refusal.js` 69 passed, 0 failed; `tests/check-gac-s10b1c2-relay-wiring.js` 33 passed, 0 failed; `node scripts/check-gate-list.js` OK, 124 entries match the sources. The tests drive the real route handlers, the real `runAndRecord`, the real loader and the real board script (under a script sandbox). No criterion is tagged `production-observed`; AC1 and AC13 also have a `live-verified` browser check against a fake GitHub (limits below). Test names are those printed by the test file.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: organisation `block`, failing discovery: 422 `validation-failed` with mode `block`. T1 passes. In the driven browser check a failing discovery confirm from the real form returned 422 `{"error":"validation-failed","mode":"block",...}` against a fake GitHub serving a rule file that set discovery to `block`. | `integration-real-code`, and a browser check against a fake server | None |
| AC2 | ✅ | Criterion: the stage is recorded complete. T2 passes (stage recorded complete, rows exist); T30 shows a passing discovery under organisation `block` records rows with mode `block` and continues. The 422 detail in the browser check says the stage is already recorded as complete. | `integration-real-code` | None |
| AC3 | ✅ | Criterion: two organisations, only one blocks. T3 (first organisation blocks, second still warns) and T4 (the other order) pass; N2 asserts isolation. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: definition of ready still refused when the file says `warn`. T6 and T7 pass: the refusal comes from the second validator call, regardless of the outcome mode, and the other body fields are unchanged. | `integration-real-code` | None |
| AC5 | ✅ | Criterion: platform block with organisation warn gives block; warn and warn gives warn; warn and block gives block. Pure function T11, T12, T13 and the confirm surface T8, T9, T10 pass, one table row each. | `unit` and `integration-real-code` | None |
| AC6 | ✅ | Criterion: modes file missing or one invalid value: every stage 422, recorded `block`, body `mode: 'block'`, problem sentence first for the four first-branch stages. Ten rows, T14 to T23, one per stage and per state (missing, invalid); T38 shows no dependence on test order. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: `readCheckModes` keeps `{ modes, failedClosed, problem }`. T24 (valid file), T25 (four bad files), T26 (the file argument still overrides `setModesPath`), T27 (the existing tests for it pass); T48 shows the loader and `readCheckModes` agree for four files. | `unit` and `integration-real-code` | None |
| AC8 | ✅ | Criterion: recorded mode equals `outcome.mode`. T28 (organisation `block`), T29 (no file, `warn`) and T30 pass: every saved row carries the outcome mode. | `integration-real-code` | None |
| AC9 | ✅ for tests; not driven in a browser | Criterion: board Advance shows the 422 refusal in the same `Advance failed: ` shape. T31 and T32 pass: the board relay plus the real board script under a script sandbox show the new refusal in the existing shape. The board's Advance press was not driven in a real browser. | `integration-real-code` (script sandbox) | See Gaps |
| AC10 | ✅ | Criterion: command line identical with organisation `warn` and `block`. T33 (`dor-signed-off`) and T34 (`definition-complete`) pass: exit code and state file identical. This is a guard and passes today by design. | `integration-real-code` | None |
| AC11 | ✅ | Criterion: no organisation file: each stage's mode equals `governance/check-modes.json` through `setModesPath`. T35 (shipped file read from the path itself), T36 (a different file is the one acted on), T37 (result follows the file after it changes), T38 (order independence). | `integration-real-code` | None |
| AC12 | ✅ | Criterion: `check-gate-list.js` and the tests that run it pass with `check-list.json` updated. T39 to T43 pass, with negative control T41; I re-ran the script on merged master: OK, 124 entries match. | `integration-real-code` | None |
| AC13 | ✅ | Criterion: the 422 detail contains the recovery sentence. T5 passes; the browser check's body detail begins `The stage is already recorded as complete; this refusal stops the move on to the next stage.` | `integration-real-code`, and a browser check against a fake server | None |
| AC14 | ✅ | Criterion: body `mode` equals the recorded mode. T44, T45 pass; N3 shows that for all five stages the recorded mode, the body mode and the status agree. | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

No scope was added or dropped. One edit sits outside the DoR contract: `tests/check-gac-s4-web-check-results.js` had an expression `/check-modes/` changed to `/modes file could not be read/`, because the unreadable-modes text now arrives through the `modes-unreadable` notice. It is a mechanical change to an existing test's matching expression, accepted under the owner's standing delegation for mechanical contract additions; it weakens nothing (that test still passes, 76 of 76).

Files touched: `src/web-ui/modules/gate-check-results.js`, `src/web-ui/routes/journey.js` (one line), `governance/check-list.json`, the story test file, the one existing test expression above, the implementation plan and the implementation review record. Not done, as the story's out of scope says: thresholds (gac-s10c1a and gac-s10c1b), CI (gac-s10c3), the view (gac-s10c4a, gac-s10c4b), switching the platform's own modes (gac-s6).

---

## Test Plan Coverage

**Tests from plan implemented:** the test file prints 53 assertions; I recorded 53 of 53 in the pipeline state.
**Tests passing:** 53 / 53 re-run on merged master. The merged pull request's checks passed. The independent review's run of the full suite in a disposable clone: 953 files, 1 failed: `check-pcr-s1-test-runner` at 799.6 ms against a 749.8 ms limit, and master's own code fails identically in the same clone, so this is machine speed and not the change. I did not re-run the full suite after the merge.

| Test group | Implemented | Passing | Notes |
|------------|-------------|---------|-------|
| T1 to T4, T5 (AC1 to AC3, AC13) | ✅ | ✅ | Both orders for two organisations |
| T6, T7 (AC4) | ✅ | ✅ | Refusal from the second call |
| T8 to T13 (AC5) | ✅ | ✅ | Pure function and confirm surface |
| T14 to T23, T38 (AC6) | ✅ | ✅ | Ten rows |
| T24 to T27, T46 to T48 (AC7 and modes source) | ✅ | ✅ | One modes source |
| T28 to T30, T44, T45 (AC8, AC14) | ✅ | ✅ | |
| T31, T32 (AC9) | ✅ | ✅ | Board relay and board script under a script sandbox |
| T33, T34 (AC10) | ✅ | ✅ | Guard |
| T35 to T37 (AC11) | ✅ | ✅ | |
| T39 to T43 (AC12) | ✅ | ✅ | Negative control T41 |
| T49, T50, N1 to N3 | ✅ | ✅ | Warn page never shown for `block`, no hand-rolled request, performance, isolation, audit |

**Red-first:** the tests were run before the code: 27 passed, 26 failed (the 26 are the new behaviour). The implementation then turned them green.

**Mutation checks:** the independent review ran 15 mutations and all counted ones were caught; M5 was a no-op edit and is not counted. Findings: independent review PASS, no high or medium findings.

**Driven browser check (by the orchestrator, real app against a fake GitHub serving `{"schemaVersion":1,"modes":{"discovery":"block"}}`):** a failing discovery confirm from the real form returned 422 `{"error":"validation-failed","mode":"block","detail":"The stage is already recorded as complete; this refusal stops the move on to the next stage. DISCOVERY FAIL: ..."}`.

**Gaps and limits (stated plainly):**
- The control (no rule file: a warning and a 303 to the next stage) was proven only with curl by the build agent, not in the browser.
- The board's Advance refusal (AC9) was covered only by tests T31 and T32 (the relay plus the board script under a script sandbox), not driven in a browser.
- The first browser attempt failed because of the orchestrator's own seeding mistakes (a missed click, and a stray journey under the product id `new` that shadowed the real one), not a fault in the story; the check was repeated after correcting the setup.
- This is browser evidence against a fake server, not real GitHub; the manual smoke step against real GitHub remains open.
- I did not re-run the full suite after the merge.

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Performance: no measurable addition | ✅ | N1 (the confirm reads no modes file and calls no fallback once the loader is warm); T46 |
| Security: tenant isolation; a file never lowers a mode | ✅ | N2; T3, T4; T11 |
| Accessibility | Not applicable beyond the existing refusal response | |
| Audit: the recorded mode is the mode acted on | ✅ | N3, T28, T44 |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Metric 2 (the diagram matches what actually runs) | ✅ | Once an organisation's rule file is read and a stage mode of `block` is set | The web now acts on the organisation's mode, recorded the same as the body |
| Metric 5 (tenants use the configurability) | ✅ | When a tenant commits a rule file that sets a stage to `block` and the web refuses a move on | Depends on the held pair |
| Tier 3 metric (no edit takes effect below a platform floor) | ✅ | An organisation `warn` over a platform `block` stays `block` (T8, T11) | |

---

## Outcome

**COMPLETE WITH DEVIATIONS** (all 14 ACs satisfied; "with deviations" for the one mechanical edit outside the contract, the control and board Advance not driven in a browser, and no real GitHub run).

**Follow-up actions:**
- The owner decides `releaseReady` for gac-s10b1c1, gac-s10b1c2, gac-s10c1a and this story (all recorded `false`, held with the pair); this record changes no other story's value. Release rule: gac-s10b1c1 must not reach production without gac-s10b1c2.
- The manual smoke step against real GitHub is still open.
- Optionally drive the board's Advance refusal and the no-file control in a browser.

---

## DoD Observations

1. `check-pcr-s1-test-runner` fails on this machine at about 800 ms against a 749.8 ms limit, on master's own code identically; the limit is tighter than this machine currently allows.
2. The entries in `governance/check-list.json` that cite `journey.js` and `gate-check-results.js` by line move whenever lines are added above the cited call; the gate-list check catches this, as designed.

---

## Operator Verification Prompt

```
Review this Definition of Done artefact for gac-s10c2.
Check:
1. Does every AC row have a concrete evidence reference (test name, observable behaviour, or CI run)?
2. Are any ACs marked satisfied with no evidence, or deferred without a recorded trigger?
3. Does the metric signal row name a real measurement event, or just say "TBD"?
4. Are any scope deviations or follow-up actions that should block release not flagged?
5. Is the outcome verdict (COMPLETE / COMPLETE WITH DEVIATIONS / INCOMPLETE) consistent with the AC and deviation rows?
Report findings as HIGH / MEDIUM / LOW.
```
