# Contract Proposal: Let a person label a sample of judged outputs, and keep how often the judge agrees

**What will be built:** `src/enforcement/judge-labels.js` (sampling, labelling, agreement, validation), `scripts/judge-labels.js` (the command with `sample`, `label`, `agreement`), an extension of `scripts/check-eval-results.js` to check `governance/judge-labels.jsonl`, and `tests/check-gac-s9b-judge-labels.js`. No screen.

**What will NOT be built:** A labelling screen; sign-in based identity; changing the sample size or the 90% target; showing agreement on the gates view (gac-s9a); changing the judge; re-labelling.

**How each AC will be verified:** as `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s9b-test-plan.md` (8 criteria; 15 numbered tests (T1 to T15) plus 2 non-functional N1 and N2).

**Assumptions:** Contract versus test plan (B1/D1): no file is listed as out of scope that the test plan needs to change; the files the plan asserts against are listed below as edited or created or read. A real model is never called by a build or a test.

**schemaDepends:** []

**Estimated touch points:** Files: src/enforcement/judge-labels.js (new), scripts/judge-labels.js (new), scripts/check-eval-results.js (edit: gac-s8a's file, the labels check is added), tests/check-gac-s9b-judge-labels.js (new). Read only: governance/eval-results.jsonl format and src/enforcement/eval-store.js. Nothing under src/web-ui. Services: none. APIs: none.
