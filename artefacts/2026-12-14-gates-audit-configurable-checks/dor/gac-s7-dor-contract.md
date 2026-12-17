# Contract Proposal: Map every AI-judged check to a test case set or mark it uncovered

**What will be built:** A hand-entered mapping `governance/eval-coverage.json` from every model-judged entry in the check list to its test cases (corpus files under `skills/<skill>/corpus/` and cited anchor lines) or "uncovered", a reader, and `scripts/check-eval-coverage.js` that fails on a missing file or anchor line and reports covered, uncovered and neither.

**What will NOT be built:** Writing new test cases; running anything against a model (gac-s8); editing a rubric; judging the cases.

**How each AC will be verified:** as `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s7-test-plan.md`.

**Assumptions:** Experiment cases (EXP-004, EXP-006) are in manifests and not corpus folders; the mapping may cite a manifest heading. A person decides which cases count as inputs a check must fail.

**schemaDepends:** []

**Estimated touch points:** Files: governance/eval-coverage.json, src/enforcement/eval-coverage.js, scripts/check-eval-coverage.js, tests/check-gac-s7-eval-coverage.js. Services: none. APIs: none.
