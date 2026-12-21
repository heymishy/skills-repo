# Contract Proposal: Judge an added check with one of four fixed check types

**What will be built:** a new pure module `src/enforcement/added-checks.js` exporting `evaluateAddedChecks(artefactText, stage, addedChecks)` (one result per entry of that stage, in order, `{ id, name, result, mode, detail }` with `id` and `name` both `org-check:<name>`, `result` `pass`, `fail` or `not-run`), `buildOrgCheckId(name)`, `ORG_CHECK_PREFIX` (`org-check:`) and `ADDED_CHECK_TYPES` (`heading-present`, `text-present`, `text-absent`, `field-filled`), with the rules of AC2 to AC7 and AC9; the module calls `require` for nothing, builds no pattern from text and has no clock, environment or network use. `checkList` in `src/enforcement/check-list.js` refuses an entry whose `id` begins `org-check:` with a message containing the word `reserved` (the schema `check-list.schema.json` may be amended for the same rule if simpler; either satisfies AC10). New test file `tests/check-gac-s18b-added-checks.js` (T1 to T62).

**What will NOT be built:** reading the file (gac-s18a); calling the module from the web, the command line or CI (gac-s18c, gac-s18e); any view; patterns, extra types or other artefacts; any edit to `src/enforcement/cli-outer-loop.js` (its hash is the rule version recorded with every result, and 35 entries of the check list cite it), to `governance/check-list.json` itself, or to `scripts/check-gate-list.js`.

**How each AC will be verified:** `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18b-test-plan.md` (11 criteria; 62 numbered tests). No criterion depends on CSS layout, so no B2 classification is needed.

**Assumptions:** (1) The accepted spike is the authority; the three author details of review 1-M3 (field label compare, fenced heading, over 1 MB) are asserted as written and are open owner questions. (2) `src/enforcement/check-list.js` is not cited in the check list (verified: zero citations). (3) gac-s18a defines the entry shape; this story is testable without it.

**schemaDepends:** []

**Estimated touch points:** Files: `src/enforcement/added-checks.js` (new), `src/enforcement/check-list.js` (edit: one refusal in `checkList`), `tests/check-gac-s18b-added-checks.js` (new), optionally `governance/check-list.schema.json` (the same rule). Read, not edited: `governance/check-list.json`, `scripts/check-gate-list.js`, `src/enforcement/cli-outer-loop.js`. Re-run unchanged: `tests/check-gac-s1-check-list.js`, `node scripts/check-gate-list.js`. Services: none. No adapter, no migration.
