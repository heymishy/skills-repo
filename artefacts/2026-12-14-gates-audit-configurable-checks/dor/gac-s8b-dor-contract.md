# Contract Proposal: Connect the refresh to a real model through a command, tested without any model or key

**What will be built:** `src/enforcement/eval-prompts.js` (copied pure helpers), `src/enforcement/eval-model-runner.js` (the runner, injectable transport, key check, redaction), `scripts/refresh-evaluations.js` (the command and the wiring), `tests/check-gac-s8b-model-runner.js`. Default (no flag) prints the estimate; `--run` needs the key and runs; `--resume` continues.

**What will NOT be built:** Running the command with `--run` against a real model (gac-s8c); making review, test plan, definition of ready and definition of done cases runnable; retries; any web change; any edit of the sweep script, a rubric or a corpus case; any key in any file.

**How each AC will be verified:** as `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s8b-test-plan.md` (10 criteria; 16 numbered tests T1 to T16 plus 2 non-functional N1 and N2).

**Assumptions:** Contract versus test plan (B1/D1): no file is listed as out of scope that the test plan needs to change; the files the plan asserts against are listed below as edited or created or read. A real model is never called by a build or a test.

**schemaDepends:** []

**Estimated touch points:** Files: src/enforcement/eval-prompts.js (new), src/enforcement/eval-model-runner.js (new), scripts/refresh-evaluations.js (new), tests/check-gac-s8b-model-runner.js (new). Read only: scripts/run-model-sweep.js (as text, for the drift and shape checks), governance/eval-refresh-config.json, skills/*/SKILL.md, skills/*/EVAL.md, skills/*/corpus. src/web-ui/server.js is NOT edited. Services: none. APIs: the provider's model endpoint, reached only by the owner's real run, never by a test.
