# Contract Proposal: Re-run the evaluations with a stand-in model and keep every result

**What will be built:** The module `src/enforcement/eval-store.js` (read-only parsing, fingerprints, the currency rule) and `src/enforcement/eval-refresh.js` (the engine: plan, runs, appends, estimate, summary, injectable runner whose default stub throws), `governance/eval-refresh-config.json`, an empty `governance/eval-results.jsonl`, and `scripts/check-eval-results.js` (store validation and the earlier-lines-unchanged check). Tested with a stand-in runner only.

**What will NOT be built:** The real model call, the command, any key handling (gac-s8b); the first real run (gac-s8c); any web route or screen; scoring checks that are not rubric dimensions; retries; editing any rubric, corpus case, the mapping or `scripts/run-model-sweep.js`.

**How each AC will be verified:** as `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s8a-test-plan.md` (10 criteria; 22 numbered tests T1 to T22 plus 3 non-functional N1 to N3).

**Assumptions:** Contract versus test plan (B1/D1): no file is listed as out of scope that the test plan needs to change; the files the plan asserts against are listed below as edited or created or read. A real model is never called by a build or a test.

**schemaDepends:** []

**Estimated touch points:** Files: src/enforcement/eval-store.js (new), src/enforcement/eval-refresh.js (new), governance/eval-refresh-config.json (new), governance/eval-results.jsonl (new, empty), scripts/check-eval-results.js (new), tests/check-gac-s8a-eval-refresh.js (new). Read only: governance/check-list.json, governance/eval-coverage.json, skills/*/EVAL.md, src/enforcement/eval-coverage.js. Services: none. APIs: none.
