# Decisions: cross-model adversarial review spike

## ARCH (proposed, awaiting operator): review independence is a tool-neutral contract
**Date:** 2026-12-30
**Context:** The spike asked whether to use T3 Code for cross-model adversarial review in the skills.
**Decision:** Proposed: define the review contract in the skills, treat T3 Code as an optional runner, and measure cross-model benefit before mandating it.
**Rationale:** The benefit comes from independent reviewers, the evidence for a second vendor is weak and pairing-dependent, and forks should not need a particular tool.

## SCOPE: multi-model use includes routing and comparison, not only review
**Date:** 2026-12-30
**Context:** The operator said T3 Code was always an optional harness, wanted for running stages on different models or the same skill and context on two or more models and comparing.
**Decision:** The spike covers four modes (route, review, compare, union) across all skills.
**Rationale:** Operator's request.
