# Contract Proposal: Run the rule checks in the web interface and record every result

**What will be built:** Per-check results from `validate()` (stable names, "not run" after a first failure, verdicts unchanged); a database-backed append-only store for the results (`gate_check_results`) with its migration; a modes file (`governance/check-modes.json`) where every web stage warns except definition of ready; the web confirm step running the validators for the discovery, benefit metric, definition, test plan and definition of ready stages and saving each result; a warning that screen readers announce; the check list and the gates view updated to say what the web now enforces.

**What will NOT be built:** Switching a check to blocking (gac-s6); the status view (gac-s5); results for stages completed before; any change to what a check tests.

**How each AC will be verified:** as `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s4-test-plan.md`.

**Assumptions:** The artefacts the web interface produces may not satisfy validators written for the command line; warns-only mode limits the effect. A new table is proposed instead of extending the gate-confirm trace, which writes a file on the server's own disk in production (decision awaited from the owner under architecture decision record 26).

**schemaDepends:** []

**Estimated touch points:** Files: src/enforcement/cli-outer-loop.js, src/web-ui/modules/gate-check-results.js, governance/check-modes.json, src/web-ui/routes/journey.js, src/web-ui/server.js, src/web-ui/adapters/fake-test-db.js, governance/check-list.json, src/web-ui/modules/gates-picture.js, src/web-ui/modules/gates-svg.js, tests/check-gac-s4-web-check-results.js, tests/check-gac-s1-check-list.js, tests/check-csgc-s1-story-extraction-and-gate-confirm.js, tests/check-css-s3-journey-correction.js, tests/check-dtra-s1-auto-start-review-after-definition.js, tests/check-ougl5-gate-confirm-feature-stages.js (one line each, so they run in test mode when the full test runner does not set it; added 2026-12-17 with the owner's approval), routes/journey.js gains the notice route and server.js routes it, src/web-ui/routes/products.js (the board Advance relay shows the result notice in its response) and src/web-ui/views/kanban-view.js (the board shows it), both added 2026-12-18 with the owner's approval, tests/check-gac-s2-gates-view.js, tests/check-gav-s1-gate-advance-validation.js only if its fixtures need the per-check shape. Services: the web service and its database. APIs: none.
