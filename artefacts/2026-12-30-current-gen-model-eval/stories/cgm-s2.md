# Story cgm-s2: make the outer and inner loop evaluations score what the current skills require

**Track:** short-track (correction of existing test assets)
**Parent feature:** 2026-12-30-current-gen-model-eval
**Complexity:** 2
**Scope stability:** Stable

As the platform operator,
I want every model evaluation to give the judge the case's expected answer, and every case to agree with the current skill,
So that a low score means the model did something wrong and not that the test did.

**Benefit linkage:** routing decisions for the outer and inner loop skills rest on these scores (audit: `workspace/experiments/EXP-043-corpus-rubric-audit/audit.md`).

## Acceptance criteria

- AC1 (Acceptance Criterion 1): every judge prompt in the seven EVAL.md files has a `{CASE_ID}` and a `{CASE_CONTEXT}` slot, and no rubric tells the judge to apply a verdict for a case it cannot identify.
- AC2: the definition-of-ready judge lists every hard block in the current skill; the review judge covers categories A to H and cases T6 and T7; the test-plan judge returns a pass field.
- AC3: every definition-of-ready case supplies an AC verification script, and every test-plan case supplies a passed review.
- AC4: definition-of-ready cases expected to be ready, or to fail on one block, contain no other hard-block failure.
- AC5: definition-of-done cases expected COMPLETE for a browser or external effect cite live verification.
- AC6: review corpus files hold no defect marker; in the clean cases every story has at least three ACs and the references and fields the skill checks.
- AC7: discovery keys for vague input ask for one question and no artefact, matching the clarification gate.
- AC8: every case the sweep scores has a non-empty answer key, and a case with no scoring targets is not scored.
- AC9: `scripts/check-eval-coverage.js` still passes.

## Out of scope

Any change to a SKILL.md. New cases for uncovered rules and for loop skills with no rubric (story cgm-s3). Changing model routing. The clarification rubric (CL1-CL4) in the sweep.

## NFRs

No real personal data in corpus files; synthetic names only.
