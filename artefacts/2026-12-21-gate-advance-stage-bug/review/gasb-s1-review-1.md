# Review report: gasb-s1 (a definition-of-done gate advance moves the story to the definition-of-done stage)

**Story slug:** gasb-s1
**Review date:** 2026-12-21
**Run:** 1
**Story file:** `artefacts/2026-12-21-gate-advance-stage-bug/stories/gasb-s1.md`
**Track:** short (no epic, discovery or benefit-metric file exists by design; traceability is judged against the story's Benefit Linkage plus `reference/root-cause.md` and `reference/owner-confirmations.md`)
**Categories run:** A, B, C, D, E; F, G and H are not applicable (no journey, skills or journeys route test file is in scope)

## FINDINGS

**1-H1 to 1-H-n: none.** No HIGH findings. The central factual claims were checked against the real code and hold (see "Claims verified" below).

### MEDIUM

**1-M1 (Category A, traceability): the headline metric has no reproducible baseline or measurement method.** The Benefit Linkage line reads "Today it is one per story (nine of nine stories between 2026-12-17 and 2026-12-21); the target is none." Nothing in the artefact folder lists the nine stories or the nine corrective calls, and `root-cause.md` repeats the count ("nine times") without evidence. The metric is also invented for this story rather than taken from a benefit-metric artefact, which is acceptable for short-track, but a reader cannot re-measure it. Recommended action: add a one-line evidence pointer (the story identifiers, or the command history source) to `root-cause.md`, and state how the post-change figure will be read (for example, the next definition-of-done close shows no separate stage correction).

**1-M2 (Category B and D, scope stability): "Stable" is declared while scope depends on unanswered owner decisions.** The story says "Scope stability: Stable (the scope is fixed unless the owner answers the confirmations differently; a different answer changes AC6 and adds work)", and `owner-confirmations.md` is headed "Status: awaiting the owner's answers. Nothing here is decided." AC6, the Out of Scope bullet "Making the other six gates set their stage by default" and the AC7 skill wording all hinge on C1 and C2. Recommended action: either record the owner's answers (at least C1 and C2) before the test plan, or rate stability "Unstable until C1 and C2 are answered" and make the DoR contract block on them.

**1-M3 (Category C, AC quality): AC8 is a regression statement with no AC for the new test's own registration.** AC8 requires six existing test files and the state integrity script to "pass unchanged", but no AC says the new test file for AC1 to AC7 exists and is part of the repository's test chain, which is how earlier gate-advance changes are proven (the cdg.7 tests include a governance check that the test chain lists the file). Recommended action: add a short AC, or a DoR contract line, requiring a named new test file wired into the test chain, with one assertion per AC1 to AC7.

**1-M4 (Category C, AC quality): AC6 is expensive and partly ambiguous to test.** It asks for all six other gates to be run "with a valid artefact and no `stage` field" and to write no stage, but (a) `dor-signed-off` with no fields exits 8 with the usage text today (stage unchanged, so the AC holds, but the AC wording "exactly as today" should say exit 8 for that case); (b) `branch-complete` needs the record context and its own sequencing precondition (`dorStatus` signed-off), and the three feature-level gates need feature-level fixtures; (c) `discovery-approved` and the other journey-mapped gates call the journey sync client, which throws unless wired in a test. Recommended action: split AC6 into "the gate adds no field for any gate other than definition-of-done" tested at the unit level (the fields handed to the advance step are exactly the caller's), and name the fixtures the test plan must provide.

**1-M5 (Category E, architecture): ADR-011 is paraphrased inaccurately and no other guardrail is named.** The Architecture Constraints say "ADR-011, architecture decision record 11: a change to enforcement code has this story". ADR-011 (artefact-first) lists new SKILL.md files, new `src/` modules, new check scripts, dashboard logic, CLAUDE.md and structural state changes; a behavioural change inside an existing `src/` module is not literally listed, although the intent applies. ADR-013 (shared governance package is the contract every adapter calls) is not mentioned. I checked: `gateAdvance` is called only from `bin/skills`, and the `evaluateGateAndAdvance` named in ADR-013 does not exist in `src/`, so there is no second adapter that could diverge, but the story should say so. Recommended action: reword the ADR-011 line to "artefact-first applies by intent" and add one sentence that ADR-013 is respected because the default lives in the single gate-advance path.

### LOW

**1-L1 (Category C): the "no `stage` field" test is under-specified for odd inputs.** The ACs do not say what happens when the caller passes `stage=` (empty value), a duplicated `stage=` argument, or the dotted `feature.stage`. In the code, `checkGateFields` already refuses an empty or disallowed stage value (the value is checked against the allow-list), and a duplicate collapses in `advance()`, so the behaviour is safe, but the default should be skipped whenever any argument has the field name `stage`, and an AC or test note should say so. Recommended action: add one sentence to AC4 or the test plan.

**1-L2 (Category C): AC3 "the output names `stage=definition-of-done` once" tests a formatting detail.** The `advance()` success message is built from the keys of the merged update object, so a duplicate is impossible by construction. The AC is testable but low value; consider asserting the stored value and a single stage key instead.

**1-L3 (Category A): the benefit coverage matrix and decisions are not cross-linked.** `decisions.md` exists with two entries and is consistent with the story, but the story does not link to it. Recommended action: add a "Decisions" pointer in Dependencies.

**1-L4 (Category D): AC7 depends on a skill-file text check.** `skills/definition-of-done/SKILL.md` currently contains no `gate-advance` text at all (verified: the state update section lists fields only), so AC7 is correctly a new addition. If skill files are covered by a hash or contract check in this repository, the DoR contract should list that check. I did not find a script by that name in `scripts/`, so this is a prompt to confirm, not a defect.

### Claims verified against the code

- "No gate sets stage today": TRUE. `gateAdvance()` in `src/enforcement/cli-gate-advance.js` hands `rawFields || []` unchanged to `advance()`; no gate adds a field. `src/enforcement/gate-map.js` is a name-to-gate registry with no stage data.
- Allow-list facts: TRUE. `GATE_WRITES['definition-of-done'].stages` is `['definition-of-done']`; its fields include `dodStatus`, `releaseReady`, `acVerified`, `prStatus`, `mergeCommit`, so the AC1 call is allowed. The stage values listed in `root-cause.md` for the other six gates match the code (including `definition-of-ready` and `dor-signed-off` sharing one rule set, and `branch-complete` accepting only its own name). An off-list stage returns exit 8 with the message "gate definition-of-done does not write stage=..." plus "Nothing was written", matching AC4.
- AC2 premise: TRUE. `applyAdvance` returns exit 8 with the `advance` usage text when `rawFields` is empty, after validation has passed.
- AC5 premise: TRUE. `checkGateSequencing` returns exit 8 when `prStatus` is not `merged`, before validation; a failed validation returns before `advance()`. Adding the default after validation preserves both.
- Coercion claims: TRUE. `releaseReady` is in `BOOLEAN_FIELDS`; `acVerified` is not, so digit strings become numbers (AC1's "the number 3").
- Journey sync: the definition-of-done gate maps to no journey stage, so adding a field cannot trigger a sync or the extra `lastSyncedStage` write.
- Existing tests (AC8): `check-cdg7-gate-advance.js` only calls the definition-of-done gate with failing sequencing (`prStatus=open`); `check-ils-s1-inner-loop-record.js` passes `stage=definition-of-done` explicitly; `check-css-s4-gate-vocabulary.js` only asserts the journey mapping is null. None assert "stage unchanged" after a successful call without `stage`, so AC8 is achievable. The `gav-s1` test calls `validate()` directly and is unaffected.
- Template fields: a named persona ("platform owner"), user story, benefit linkage, out of scope, NFRs, complexity and stability are all present.

## SCORE

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 4 | PASS |
| Completeness | 4 | PASS |

- **Traceability 4:** short-track chain is complete for its type; the root cause and owner confirmations back the Benefit Linkage; the metric baseline is not independently checkable (1-M1).
- **Scope integrity 4:** out-of-scope list names six concrete exclusions and matches the owner confirmations; stability is declared stable while the owner decisions are open (1-M2).
- **AC quality 4:** eight Given/When/Then ACs, observable, using "exits/is/writes"; each is testable against the real code; AC6 is costly and the new-test registration is not an AC (1-M3, 1-M4).
- **Completeness 4:** all template fields populated with concrete content; ADR reference is loose (1-M5).
- **Category E (architecture compliance):** 4. Architecture Constraints are populated and the plan violates no named guardrail; ADR wording to tighten (1-M5).
- **Categories F, G, H:** N/A, no fixture-hygiene scope.

## VERDICT

**PASS (Run 1):** no HIGH findings and every criterion scores 4, but the five MEDIUM findings should be acknowledged in `/decisions` before `/definition-of-ready`, and 1-M2 (owner answers to C1 and C2) must be resolved or explicitly deferred in the DoR contract before sign-off.

## Resolution (author, 2026-12-21)

All five MEDIUM findings were addressed in the story, test plan and verification script on the same day, with no HIGH finding open: 1-M1 evidence pointer added to the benefit linkage; 1-M2 scope stability now states the owner confirmations are unanswered and the definition of ready carries a warning; 1-M3 AC8 now requires the new test file to exist and be run by `npm test`; 1-M4 AC6 is tested end to end for three gates and checked by code reading for the rest; 1-M5 the ADR-011 wording corrected and the single-caller fact stated. Low findings 1-L1, 1-L2 and 1-L3 were also addressed; 1-L4 is accepted (no hash check covers the skill file).

---

# Run 2

**Review date:** 2026-12-21
**Run:** 2 (re-run after the story was reworked from a one-gate scope to a seven-gate scope)
**Story file:** `artefacts/2026-12-21-gate-advance-stage-bug/stories/gasb-s1.md`
**Judged together with:** `reference/root-cause.md`, `reference/owner-confirmations.md`, `decisions.md`, `test-plans/gasb-s1-test-plan.md`, `dor/gasb-s1-dor-contract.md` (short-track: no epic, discovery or benefit-metric file exists by design)
**Categories run:** A, B, C, D, E; F, G and H are not applicable (no journey, skills or journeys route test file is in scope)

## Review diff against run 1

| Run 1 finding | Status in run 2 |
|---------------|-----------------|
| 1-M1 (metric has no reproducible baseline) | Partly resolved: the benefit linkage now points at the gates audit feature's `dod/` folder and at `root-cause.md`; the count itself is still not reproducible, carried as 2-L2 |
| 1-M2 (stability declared Stable with owner answers open) | Resolved: scope stability now says so and the definition of ready carries warning W-OWNER; C1 is answered, the rest are listed as unanswered |
| 1-M3 (no AC for the new test file's registration) | Resolved: AC9 requires the new file to exist, be run by `npm test` and pass; test T9 asserts the registration. AC9 itself is now compound, see 2-M4 |
| 1-M4 (AC6 expensive to test) | Superseded: AC6 is now "a field outside the allow-list is refused as today", which is cheap to test |
| 1-M5 (ADR wording) | Partly resolved: the single-caller fact is stated; ADR-013 is no longer named, carried as 2-L3 |
| 1-L1 (odd `stage` inputs) | Resolved by AC3 and the helper rule, but AC3 is wrong for four gates, see 2-H1 |
| 1-L2 (message-format assertion) | Resolved: AC3 no longer asserts output text |
| 1-L3 (decisions not linked) | Resolved: Dependencies links `decisions.md` and `root-cause.md` |
| 1-L4 (skill text and contract checks) | Accepted as in run 1; the skill edit is now AC10 |

New in run 2: 2-H1, 2-H2, 2-M1 to 2-M4, 2-L1 to 2-L3.

## FINDINGS

### HIGH

**2-H1 (Category C, AC quality): AC3 is false for the four story-level gates when the caller names `feature.stage`.** AC3 reads "Given each of the seven gates, When the caller names a stage, in the short spelling, the long gate-name spelling, or both, or names `feature.stage`, Then the stage is written exactly as named". In `checkGateFields` (`src/enforcement/cli-gate-advance.js`) the `feature.` prefix is stripped only when the gate has `featureLevel: true`, which is the case for `discovery-approved`, `benefit-metric-active` and `definition-complete` only. For `test-plan-complete`, `dor-signed-off`, `definition-of-ready`, `branch-complete` and `definition-of-done` a `feature.stage=...` argument is not in the gate's field list and is refused with exit 8 and the "does not write" message, nothing written. So for five of the eight gate names the behaviour AC3 asserts does not happen; the accurate behaviour is the refusal that AC4 and AC6 describe. The test plan hides this: T3 runs only the pure helper, which returns the list unchanged for any input, and T3e covers three gates, so no test would fail while the AC stays wrong. Recommended action: restate AC3 as "names `stage` in either spelling, or (feature-level gates only) `feature.stage`", add the refusal of `feature.stage` at story-level gates to AC4 or AC6, and add one end-to-end test for it.

**2-H2 (Category E and completeness, contract and AC9): the change will move line numbers that the governance check list cites, and nothing in AC9, the test plan or the contract accounts for it.** `governance/check-list.json` holds entries with `file: src/enforcement/cli-gate-advance.js` and fixed line numbers and quoted text: line 99 `function checkGateFields(...)`, 140 `function checkGateSequencing(...)`, 157 `if (!isShortTrack && story.reviewStatus !== 'passed') {`, 205 `var seqError = checkGateSequencing(...)`, 210 `var fieldError = checkGateFields(...)`, 216 `var context = gateName === 'branch-complete' ? ...`, 221 `var valResult = validate(...)`. Test T64 of `tests/check-gac-s10c1b-cli-thresholds.js` ("every check list entry citing cli-gate-advance.js points at the line it quotes") fails as soon as any line is inserted above line 221, and `tests/check-gac-s1-check-list.js` and `scripts/check-gate-list.js` (run by T63) read the same list and need confirming. The contract puts a frozen table and a helper into that file and adds words to its usage text, with `governance/check-list.json` neither in the touch points nor in the "will not change" list, and AC9 names only T59 as a test that must change. This is a certain failure if the table or helper is added above the call site, and it is avoidable. Recommended action: either state in the contract that every addition goes after line 221 of the current file (the table and helper below `gateAdvance`, the usage wording changed within its existing line, the single call replacing the `advance(...)` line without adding lines above 221), or add `governance/check-list.json` to the touch points and name T64 and the two other readers in AC9. Add a verification step that runs T64 and `scripts/check-gate-list.js`.

### MEDIUM

**2-M1 (Category C, AC quality): AC7 and test T7 cannot be built as written.** AC7 requires the resulting state to pass `node scripts/check-pipeline-state-integrity.js`, and T7 offers "run the integrity script's story and feature checks if the script exports them, otherwise run `node scripts/check-pipeline-state-integrity.js` against the temporary root". The script has no exports and fixes its root with `const ROOT = path.join(__dirname, '..')` and `STATE_PATH = path.join(ROOT, '.github', 'pipeline-state.json')`, so it can only read the repository's own state file, and it also runs its own self-tests. A minimal temporary state file would in any case fail unrelated checks (the name and track checks). Recommended action: replace the integrity run with what is checkable, namely the extracted `VALID_FEATURE_STAGES` membership test that T8 already makes plus a diff showing only `feature.stage` and `feature.updatedAt` changed, or copy the script into the temporary root's `scripts/` folder together with a complete fixture and say so; reword AC7 to match.

**2-M2 (Category C, test plan): two test descriptions would not test what the AC says.** First, T4 says the fixture "needs no valid artefact because the field check runs first", but `gateAdvance` runs the sequencing check before the field check, so for the four sequenced gates the fixture must have a story that meets the rule (or no story record at all) or the test gets "SEQUENCING FAIL" instead of "does not write". Second, T5v says "the 4 other gates through `gateAdvance` with a missing artefact path"; an undefined or empty artefact path is caught by the positional-argument check and returns the `gate-advance` usage with exit 8 before validation, so it proves nothing about the default being added after validation. Recommended action: state the T4 fixture precondition per gate, and make T5v use a path that names a file that does not exist.

**2-M3 (Category B and C, behaviour): a no-field call is now valid at every gate, and the story does not state two consequences.** With AC2 and the recommended answer to the revised C2, `gate-advance <feature> <story> dor-signed-off <artefact>` with no fields exits 0 and writes `stage=definition-of-ready` while `dorStatus` stays unset, so the story's stage is ahead of the sign-off that the next gate's sequencing rule (`dorStatus` signed off) reads; the story's own C3 reasoning says the stage default writes no sign-off, but nothing warns the caller. And with a mistyped story id at a story-level gate (where the sequencing check finds no story and returns null) a no-field call now succeeds with exit 0 and creates a new story record carrying only the stage, with a warning on stderr; today the same call exits 8. Both already happen with an explicit `stage=` argument, so this is an exposure of existing behaviour, not a new defect, but the definition of ready warning W-BEHAVIOUR mentions only the lost usage message. Recommended action: add both consequences to W-BEHAVIOUR and to the owner's C2 option text so the owner signs knowingly; no AC change is needed.

**2-M4 (Category C, AC quality): AC9 is a compound statement that mixes documents, existing tests and a build instruction.** It lists, as callers that "run and pass", the CLAUDE.md mandate, `skills/branch-complete/SKILL.md` and the delivery patterns note, which are documents, and it combines the regression guard, an instruction to edit one assertion and the requirement that a new test file exists, in one Given/When/Then. It also leaves out existing tests that do call `gateAdvance` without a stage and so are the ones the change could affect: `tests/check-pcr-s1-pipeline-state-scope.js` (U4 calls the definition-of-ready gate with `dorStatus=signed-off` only and asserts `feature.updatedAt` is unchanged; I traced it and it still passes, because the default is a story-scoped write that does not touch the feature's `updatedAt`), `tests/check-gac-s2-gates-view.js`, `tests/check-gac-s10c2-web-modes.js` and, through a child process, `tests/check-gac-s10a2-platform-floors-and-validator-settings.js`. Recommended action: split AC9 into a regression AC (the runnable test files only, now including those four, all pass unchanged except T59) and a registration AC for the new file.

### LOW

**2-L1 (Category C, test plan): the alias is not tested as its own key.** The story has seven gates but eight accepted gate names. T1 says "one test per gate; the alias counts with `dor-signed-off`", and T2, T3 and T4 are counted as seven. If the helper's table omits the `definition-of-ready` key, no listed test fails. Recommended action: loop T1 to T4 over the eight names; the test count becomes 59 (the state entry and the plan header change with it).

**2-L2 (Category A): the headline figure is still not reproducible.** "Nine of nine definition-of-done advances between 2026-12-17 and 2026-12-21" has a pointer to the gates audit feature's `dod/` folder, but a search of that folder finds `stage=definition-of-done` in seven of its definition-of-done files, not nine, and the test-plan and definition-of-ready occurrences have no pointer at all. Recommended action: list the story identifiers in `root-cause.md`.

**2-L3 (Category E): guardrail wording.** Architecture Constraints cite ADR-011 as "artefact-first: a change to enforcement code has this story"; ADR-011 lists new modules, scripts and structural changes, so this applies by intent, not literally. ADR-013 (the shared governance package as the adapter contract) is no longer mentioned; as in run 1, `evaluateGateAndAdvance` does not exist in `src/` and `gateAdvance` has no second caller in `src/` (only `bin/skills` and tests), so nothing diverges, but the story should say so. The constraint "the gate ... does not write the file a second time" is true of the default, but when the journey sync is wired the five journey-mapped gates already make a second `advance` call for `lastSyncedStage`; say "the default adds no write of its own".

## Claims verified against the code and state

- No gate sets a stage today: `gateAdvance()` hands `rawFields || []` to `advance()` unchanged; `gate-map.js` is a bare name registry. TRUE.
- Allow-list stage values per gate in `GATE_WRITES` match `root-cause.md` and the pinned table, including the shared rule set for `dor-signed-off` and `definition-of-ready`. TRUE.
- Pinned vocabulary: all seven pinned values are in `VALID_FEATURE_STAGES` in `scripts/check-pipeline-state-integrity.js` and in the `STAGES` list of `dashboards/pipeline-viz.html`; none of the five long gate-name spellings is in either list. The state file counts in the evidence table match exactly (features: discovery 22, benefit-metric 4, definition 48, test-plan 34, definition-of-ready 43, branch-complete 81, definition-of-done 164; stories: definition 16, test-plan 1, definition-of-ready 44, branch-complete 51, definition-of-done 738). The skills' state-update sections say `discovery`, `benefit-metric`, `definition` (feature), `test-plan`, `definition-of-ready` and `definition-of-done`; the branch-complete skill passes `stage=branch-complete` explicitly (line 264) and says the command sets it (line 368). TRUE.
- Feature-level gates and `feature.stage`: `applyAdvance` writes `feature.<field>` directly onto the feature, bumps `feature.updatedAt`, and creates or edits a story only when story-scoped keys exist, so a default `feature.stage` alone creates no story record and leaves a given story byte-identical. TRUE. (When the journey sync is wired, its `lastSyncedStage` write is separate and pre-existing.)
- The default placement: validation, sequencing and the allow-list all return before `advance()`, so a default added at the `advance(...)` call is written only after all three pass. TRUE.
- T59 of `check-gac-s10c1b-cli-thresholds.js`: calls `gateAdvance(..., [])` on the real repository root with a feature slug that does not exist. After the change the call carries `stage=definition-of-ready` (story-scoped) or `feature.stage=definition`; either way `advance()` answers "Feature not found" with exit 8 and writes nothing, so the named assertion needs exactly the update AC9 describes and the byte-equality check on the state file still holds. TRUE.
- Other existing callers: `check-cdg7-gate-advance.js`, `check-gav-s1-gate-advance-validation.js`, `check-css-s1-gate-advance-integration.js`, `check-css-s3-last-synced-bookkeeping.js`, `check-ils-s1-inner-loop-record.js` and the remaining `check-gac-s10c1b` tests either name `stage` (so no default is added), assert only exit codes, "does not write" or "SEQUENCING FAIL" on refused paths, or compare two runs that both carry the default; none asserts "stage unchanged" after a successful call without a stage. `check-css-s4-gate-vocabulary.js` makes no `gateAdvance` call. Apart from 2-H2 (line citations) I found no other break.
- Test count: T1 7, T1e 3, T2 7, T2e 3, T2m 1, T3 7, T3e 3, T4 7, T5v 7, T5s 4, T6 1, T7 1, T8 1, T9 1, T10 1, T10u 1 sums to 55, matching the state entry. The two layers are coherent (pure helper for all gates, end-to-end for three), apart from 2-H1, 2-M1, 2-M2 and 2-L1. `scripts/run-all-tests.js` globs `tests/check-*.js`, so T9's registration check is sound.
- Every AC is in Given/When/Then and uses present-tense wording; AC1, AC2, AC4 to AC6, AC8 and AC10 are testable as written; AC3, AC7 and AC9 are the exceptions above.

## SCORE

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 2 | FAIL |
| Completeness | 3 | PASS |

- **Traceability 4:** the short-track chain holds; the pinned table and its evidence are accurate against the repository; the headline count is not reproducible (2-L2).
- **Scope integrity 4:** out-of-scope items map to the owner confirmations; the owner's answer to C1 is recorded as the orchestrating session's reading, which the sign-off must confirm; stability is declared with the open items listed.
- **AC quality 2:** AC3 states behaviour the code refuses at four gates (2-H1, "names `feature.stage`"), AC7 requires an integrity run the script cannot perform on a temporary root (2-M1), AC9 is compound and incomplete (2-M4).
- **Completeness 3:** all template fields are populated; the contract and AC9 omit the governance check list that cites line numbers in the edited file (2-H2), and the owner-facing warning omits two consequences (2-M3).
- **Category E (architecture compliance):** 4. No guardrail is violated; wording to tighten (2-L3); the check-list dependency is recorded under 2-H2.
- **Categories F, G, H:** N/A.

## VERDICT

**FAIL (Run 2):** two HIGH findings (2-H1 AC3 is false for the story-level gates; 2-H2 the edit shifts line numbers cited by the governance check list and its tests) and AC quality scores 2; both HIGH findings are small wording and placement fixes, after which a run 3 should pass, with the four MEDIUM findings acknowledged or fixed before the definition of ready is signed.
