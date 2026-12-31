# Story cgm-s4: one master for each financial services scenario

**Track:** short-track
**Parent feature:** 2026-12-30-current-gen-model-eval
**Complexity:** 3 (several diverged versions to reconcile)
**Scope stability:** Unstable until the comparison in AC1 (Acceptance Criterion 1) is done

As the platform operator,
I want each financial services scenario mastered in one place, with every stage's evaluation case built from it,
So that scenarios stop drifting and a constraint can be followed from discovery to definition of done.

**Benefit linkage:** shows at which stage of the loop a regulatory or architecture constraint gets dropped, which separate per-skill cases cannot show.

## Scenarios in scope

S2 lending origination, S3 real-time payments, S4 card services API, S5 call transcription and CRM, S8 regulatory reporting, S9 KiwiSaver switching, S10 core banking loan migration, S11 consumer data consent API, S12 AI credit model, S13 trans-Tasman payments.

## Current state

Fullest versions in `workspace/experiments/EXP-003-pipeline-eval/corpus/` (with `context-injection/` extracts); shorter or derived copies in `skills/*/corpus/` and `workspace/experiments/inner-loop-corpus/`. None of the ten has a review, test-plan or definition-of-ready case.

## Acceptance criteria

- AC1: Given the copies of a scenario, when they are compared, then a written record lists every difference and which version wins, before any file changes.
- AC2: Given a scenario, when its folder under `corpus/scenarios/<id>/` is opened, then it holds the operator brief, follow-up answers, supporting extracts and a list of constraints with stable ids.
- AC3: Given a stage case for a scenario, when a test runs, then it fails if the case's shared text or constraint ids differ from the master.
- AC4: Given a stage case, when its expected answer is read, then it names the constraint ids that stage must keep.
- AC5: Given a model-facing input, when it is built, then it contains nothing from the evaluator-only constraint list.
- AC6: Given the sweep, when results are reported, then they can be grouped by scenario as well as by skill.
- AC7: Given the ten scenarios, when the story is done, then each has a case for discovery, definition, review, test-plan, definition-of-ready, implementation-plan and definition-of-done, or a recorded reason why not.
- AC8: `scripts/check-eval-coverage.js` still passes, and no experiment folder is altered (they are history).

## Out of scope

New scenarios, new rubrics, skill changes, S1, S6 and S7.

## NFRs

Synthetic data and fictional organisations only; this repository is public.

## Note

AC7 is up to 70 cases, many of them new. If AC1 to AC6 prove large, split AC7 into its own story.
