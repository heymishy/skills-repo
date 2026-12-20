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
