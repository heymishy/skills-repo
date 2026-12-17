# Contract Proposal: Select a gate to see what it tests and where its rule lives

**What will be built:** a panel for a selected gate on `/gates` (what it tests, the platform default, reliability status with date or "not measured", old results labelled old, and the rule file), opened by a link naming the gate (`/gates?gate=<id>`); a reader that returns the text of a platform rule file only if the check list cites it, never an arbitrary path; a link from the definition of ready failure message to the gate; browser tests.

**What will NOT be built:** editing; new evaluation runs; organisation rule files and their isolation (moved to gac-s10); read-only access for outsiders; any change to what a gate checks.

**How each AC will be verified:** as `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s3-test-plan.md`: unit and integration tests in `tests/check-gac-s3-gate-panel.js` and browser tests in `tests/e2e/gac-s3-gate-panel.spec.js`.

**Assumptions:** the rule files the panel can show (skills, enforcement code, workflows, the gate file) must be in the deployed image; the implementation plan checks the Dockerfile and adds what is missing. The only gate result found in the web interface is the definition of ready validation failure; the plan lists every place before the link is added.

**schemaDepends:** [] (the dependency on gac-s2 is the page and the check list, not a pipeline state field)

**Estimated touch points:** Files: src/web-ui/modules/gates-panel.js, src/web-ui/modules/rule-file-reader.js, src/web-ui/routes/gates.js, src/web-ui/routes/journey.js (the link on a failed readiness result), src/web-ui/server.js, Dockerfile, tests/e2e/capability-matrix.json, tests/check-gac-s3-gate-panel.js, tests/e2e/gac-s3-gate-panel.spec.js. Services: the web service. APIs: GET /gates with a gate parameter and a rule file route.
