# Audit: evaluation cases and rubrics against the current skills (2026-12-31)

## Method and limits

Compared each skill's changes since 2026-06-23 (the last change to every corpus and rubric) with its cases and judge prompt, checked case structure by script, and read the expected answers. Input bundles were not all read line by line, and no case was rerun. "Holds" means no conflict was found, not that the case is proven right.

## Faults that affect every score from the affected skill

| # | Skill | Fault | Evidence |
|---|-------|-------|----------|
| F1 | definition-of-ready | The judge never sees the case's expected verdict | Judge prompt has no case-context or case-id slot |
| F2 | definition-of-done | The judge has per-case pass rules but is never told which case it is scoring | Judge prompt has no `{CASE_ID}` slot |
| F3 | implementation-plan | In EXP-042 the judge got a heading in place of the reference DoR (harness fault in cgm-s1, fixed, not rerun) | Answer keys were 163 to 279 characters |
| F4 | test-plan | No case supplies the passed review report the skill's entry condition requires, so the correct behaviour is to stop. EXP-041R and EXP-042 told the model to assume it | 0 of 5 cases mention a review |
| F5 | definition-of-ready | No case supplies the AC verification script the entry condition requires | 0 of 6 cases |
| F6 | test-plan | The judge returns no pass field and states no threshold | Judge JSON schema |

## Case by case

| Skill | Case | Status | Reason |
|-------|------|--------|--------|
| discovery | T1, T3, S2-S5, S7-S13 | Holds | Skill changes since June do not touch what is scored |
| discovery | T2 | Stale | Key allows a hedged artefact for vague input; the clarification gate forbids any artefact |
| discovery | T4, T5 | Conflicts | Keys list five questions or items; the skill says ask one question and output only the question. The `claude-cli` sweep skips T2, T4 and T5, so EXP-042 has no scores for them |
| discovery | T2, T4 conversation files | Not run | The sweep is single-turn |
| definition | T1-T4 | Holds | Expected answer is in the "What to look for" section (an earlier version of this audit wrongly said there was none) |
| definition | T6 | Key partly unused | The calibration guide fell outside the answer key |
| definition | T5 | Key unused | Detailed five-constraint scoring table that the judge never receives |
| definition | S5 | Should not be scored | States it has no scoring targets, but the sweep scores it |
| definition | T3 | Check | Expects a constraint to be taken from narrative text; step 4a reads only the Constraints section (other steps not checked) |
| review | T1, T2, T3 | Leaks answer | Story headings carry "PLANTED DEFECT" markers. Stripped only on the `claude-cli` route; a manual paste includes them |
| review | T4 | Check | Markers as above, story S1.2 is missing from the numbering |
| review | T5 (clean) | Wrong | S1.2 missing, access-control scope has no story, an AC offers fields discovery restricts |
| review | T6 (clean) | Wrong | A story has two ACs (HIGH under the skill) and there are no benefit linkage, out-of-scope or complexity fields |
| review | T7 | Incomplete key | Same missing fields as T6, so correct extra findings count against the model |
| test-plan | T1-T5 | Unrunnable as written | F4. Keys also expect the model to read `package.json`, which a single-turn run cannot |
| definition-of-ready | T1, T2, T3 | Holds | The expected block still applies (F1 and F5 still apply) |
| definition-of-ready | T4 (ready) | Check | Expected ready, but no verification script |
| definition-of-ready | T5 | Incomplete key | No out-of-scope section or complexity rating; both are hard blocks, the key calls them borderline and names one block |
| definition-of-ready | T6 (ready) | Wrong | No complexity rating, which H6 blocks |
| definition-of-done | IL-S3, IL-T3, S5, T4, T5 | Stale | Expect COMPLETE on unit or integration evidence for a browser or external effect; the 2026-09-13 gate forbids that. T5 is the least clear |
| definition-of-done | T1, T2, T3, T6, IL-S12 | Holds | Expected gap or deviation is still right |
| definition-of-done | IL-S13, IL-S5, IL-T1 | Holds | Internal behaviour; model failures here look like real over-strictness |
| implementation-plan | IL-S3, IL-S5, IL-S12, IL-S13, IL-T1, IL-T3 | Holds | F3 applies to EXP-042 only |

## Rubric coverage gaps

| Skill | Not scored or not covered by any case |
|-------|----------------------------------------|
| review | Categories E to H (the skill had A to E in June and now has A to H). Judge prompt has no rules for T6 or T7. Two calibration anchors were already noted wrong in EXP-006 |
| definition-of-ready | H-E2E, H-NFR, H-NFR2, H-NFR3, H-NFR-profile, H-INF, H-MIG, H-DESIGN are absent from the judge prompt. No case for H-INF, H-MIG or H-DESIGN. Standards injection and the inner-loop artefact requirement |
| definition-of-done | Verification-strength tags, UI-evidence gate, source-issue closure, measurement-ready question |
| definition | Domain tags, data-model and architecture diagram markers. The rubric mostly scores one constraint type |
| implementation-plan | The plan must now name the story ID |
| all | Judge prompts say cases T1 to T5 (or T1 to T4) although there are more, and point at `.github/skills/` paths that do not exist |
| whole library | 7 of 52 skills have an EVAL.md |

## Experiment folders

- No manifest: EXP-002b, EXP-005-definition-rubric, EXP-009, EXP-014a, EXP-025c, EXP-025d, EXP-037-impl-plan-haiku-frontier, EXP-TEST-rms-s1.
- Status says planned or pending although results exist: EXP-002a, EXP-021, EXP-025b, EXP-036, EXP-038.
- The clarification rubric (CL1-CL4) lives only in EXP-013 and the sweep does not apply it.
- `EXP-003-pipeline-eval/corpus` and `inner-loop-corpus` are separate, longer scenario sets; they were not audited case by case.

## What EXP-042 can still be used for

Discovery and definition are the most usable. Do not use implementation-plan, definition-of-ready, test-plan, review T5 and T6, or definition-of-done IL-S3, IL-T3, S5, T4, T5 to choose models.

## Suggested order of repair

1. Judge inputs (F1, F2, F6): without these, readiness and done scores cannot be trusted.
2. Entry-condition documents in the test-plan and readiness cases (F4, F5).
3. Wrong or stale keys: review T5 to T7, readiness T5 and T6, the five done cases, discovery T2, T4, T5.
4. Rerun the affected skills with three trials.
5. New cases for the uncovered rules.

Corpus, rubric and skill changes each need their own story.
