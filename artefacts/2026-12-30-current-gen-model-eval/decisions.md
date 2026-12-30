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
