# Decisions: current-generation model evaluation

## 2026-12-30: call models through `claude -p`

**Context:** the operator wants model comparisons without API credits.
**Decision:** add a `claude-cli` provider to the sweep, isolated from repository and user settings.
**Rationale:** it uses the existing subscription sign-in. Results are not comparable with earlier API runs, because Claude Code adds its own context.

## 2026-12-30: tell the model the run is one-shot

**Context:** models were scored as failing for stopping to ask, as their skills require.
**Decision:** prefix a non-interactive instruction that still requires every check on the documents supplied.
**Rationale:** EXP-041R removed those failures and all three models still blocked the definition-of-ready case.

## 2026-12-30: leave out discovery cases that expect a question

**Context:** they need the clarification rubric, which the sweep does not apply.
**Decision:** skip T2, T4 and T5 on this route, and do not apply the discovery heading check to the rest.
**Rationale:** the wrong rubric gives inverted scores, and the heading check failed finished documents.

## 2026-12-31: no routing change yet

**Context:** EXP-042 has one trial per cell and a judge that is also a candidate.
**Decision:** update the judge and the refresh config's model names; leave the sweep's routing table as it is.
**Rationale:** review and definition-of-done scores point at the skill, corpus or rubric and need investigation first.

## cgm-s2: judge inputs and case corrections

- **Date:** 2026-12-31
- **Context:** EXP-043 found cases and judge prompts that disagreed with the current skills.
- **Decision:** (1) Where a definition-of-done case expects COMPLETE, add live verification evidence and keep the expected verdict, so the case still tests the trap it was written for. (2) Where a clean case was not clean, fix the artefact, not the verdict. (3) Where a verdict is a matter of judgement (review T4), accept either. (4) Add an overriding paragraph to discovery keys rather than rewrite them, because the coverage mapping quotes their lines.
- **Rationale:** each change keeps what the case was designed to detect.

## Spike skill-eval-practice: REDESIGN (proposed, awaiting the operator)

- **Date:** 2026-12-31
- **Context:** `spikes/skill-eval-practice-outcome.md`.
- **Proposed decision:** check the judge against human labels and add a without-skill baseline before using sweep scores for routing.
- **Rationale:** neither has ever been done.
