# Contract Proposal: List every gate and check in one language-neutral file

**What will be built:** a data file `governance/check-list.json` with a schema `governance/check-list.schema.json`; a reader in `src/enforcement/check-list.js`; a script `scripts/check-gate-list.js` that finds gates, gated stages, rubric dimensions, review categories and hard blocks in the repository's files and fails when the list and the files disagree; tests in `tests/check-gac-s1-check-list.js`.

**What will NOT be built:** any screen or route (gac-s2); tenant CI checks or tenant settings (epic 4); any change to a gate, rubric or skill.

**How each AC will be verified:**

| AC | Test approach | Type |
|----|---------------|------|
| AC1 | Missing-entry tests on made-up files, and one run on the repository | unit, integration |
| AC2 | Schema rejection tests; stated enforcement compared with the code | unit, integration |
| AC3 | Gate outside the stage order | unit |
| AC4 | Covered and uncovered hard blocks | unit, integration |
| AC5 | Hand entry fails when its quoted line changes | unit |
| AC6 | Unaudited skill is reported and the list is not complete | unit |
| AC7 | CI entry names an existing workflow | unit |

**Assumptions:** rubric dimensions keep the "### D1" heading form used in `skills/review/EVAL.md`; the other rubrics were not checked for the same form.

**schemaDepends:** [] (no upstream story, no pipeline state field needed)

**Estimated touch points:** Files: governance/check-list.json, governance/check-list.schema.json, src/enforcement/check-list.js, scripts/check-gate-list.js, tests/check-gac-s1-check-list.js. Services: none. APIs: none.
