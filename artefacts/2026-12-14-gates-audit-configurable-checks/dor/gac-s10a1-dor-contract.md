# Contract Proposal: Read an organisation's rule file text against the platform floors with one pure function

**What will be built:** A new pure module `src/enforcement/tenant-rules.js` exporting `interpretTenantRules(text, floors, platformModes)` and `hashRuleText(text)`: size measured in bytes after normalisation, a small tokenizer for duplicate and forbidden keys, the combination rule (larger threshold, stricter mode), the exact rejection reasons, the result object, and the one SHA-256 normaliser (byte order mark removed, CRLF to LF). One test file and one small fixture file.

**What will NOT be built:** Reading the floors or modes files, the `settings` parameter of the validators, templated messages, the frozen fixture and the check list (gac-s10a2); fetching the file, caching, recording, screens (later stories); organisation-added checks, the file's text in the view, switching platform modes, a version 2 format. No other file in the repository changes.

**How each AC will be verified:** as `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10a1-test-plan.md` (16 criteria, about 66 tests; each criterion's test type is in that plan's AC Coverage table).

**Assumptions:** The platform modes are read from the shipped `governance/check-modes.json` only as a test input (all `warn` except `definition-of-ready` `block`). The function receives floors and modes as plain objects; nothing in it reads a file. A Buffer or a string may be passed. `Date` is never used.

**schemaDepends:** []

**Estimated touch points:** Files: src/enforcement/tenant-rules.js (new), tests/check-gac-s10a1-tenant-rules-function.js (new), tests/fixtures/gac-s10a1-gwt-above-criteria.json (new, exact content in the plan: criteria minimum 4, Given/When/Then minimum 5, one line feed at the end), governance/check-modes.json (read only by the test, verified present), scripts/run-all-tests.js (discovers the new test automatically, not edited). No existing test reads a changed file (the module is new); governance/check-list.json is not affected (no cited line moves). Services: none. APIs: none.
