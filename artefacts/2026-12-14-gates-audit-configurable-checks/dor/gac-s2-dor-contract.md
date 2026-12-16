# Contract Proposal: Draw the outer and inner loop diagram from the check list

**What will be built:** a description of the picture built from the check list (`src/web-ui/modules/gates-picture.js`); a server-side SVG drawing of it with the vertical track for narrow screens (`src/web-ui/modules/gates-svg.js`); the signed-in route `GET /gates` (`src/web-ui/routes/gates.js`, mounted in `server.js`); a navigation entry in `html-shell.js`; one page-view event through the existing analytics module; a note in `.github/architecture-guardrails.md` relaxing ADR-026 (architecture decision record 26) for this feature.

**What will NOT be built:** the gate detail panel (gac-s3); the status of any piece of work; any editing.

**How each AC will be verified:** as `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s2-test-plan.md`: unit and integration tests in `tests/check-gac-s2-gates-view.js`, and browser tests with screenshot comparison in `tests/e2e/gac-s2-gates-view.spec.js`.

**Assumptions:** gac-s1 is merged first and provides the check list.

**schemaDepends:** [] (the dependency on gac-s1 is a data file, not a pipeline state field)

**Estimated touch points:** Files: src/web-ui/modules/gates-picture.js, src/web-ui/modules/gates-svg.js, src/web-ui/routes/gates.js, src/web-ui/server.js, src/web-ui/utils/html-shell.js, tests/check-gac-s2-gates-view.js, tests/e2e/gac-s2-gates-view.spec.js, .github/architecture-guardrails.md. Services: the web service. APIs: GET /gates.
