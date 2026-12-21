# Contract Proposal: List the work in a connected repository's state file and open it on the status page

**What will be built:** `src/web-ui/modules/repo-work.js` (new: safe read through the shared `fetchPipelineState` with a wrapper of the wired fetch adapter that checks the reported size, the failure classes, the list, and the mapping of one story to the stage states by the evidence table); `src/web-ui/modules/work-status.js`: two new phrases (`Not recorded as passed`, `Not applicable (short track)`); `src/web-ui/routes/gates.js`: two new exported handlers and one link on the gates view; `src/web-ui/server.js`: two route lines behind `authGuard`; new `tests/check-gac-s17b-repo-work.js`.

**What will NOT be built:** Any change to `modules/product-rollup.js`, `adapters/pipeline-state-fetch-adapter.js` or the wiring of those adapters in `server.js`; a cache; reading any other repository file; non-GitHub products; recording anything; any change to the results table; a browser spec (AC10 is a recorded risk); any change to the gates view other than its one link.

**How each AC will be verified:** as `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s17b-test-plan.md` (10 criteria; 39 Node tests in one file (T1 to T39); each criterion's tests are in that plan's AC Coverage table). The criterion that depends on a browser's layout is classified below.

**Assumptions:** `fetchPipelineState(adapterModule, opts)` exists and both adapters are wired outside test mode (checked in `server.js` lines 271 to 277); a failed adapter call throws an error whose text ends in `HTTP <status>`; GitHub answers 404 for a missing file and for a repository the sign-in cannot see; the platform's own state file figures quoted in the story were read from `.github/pipeline-state.json` on 2026-12-21.

**schemaDepends:** []

**Estimated touch points:** Files: src/web-ui/modules/repo-work.js (new), src/web-ui/modules/work-status.js (edit: two phrases), src/web-ui/routes/gates.js (edit), src/web-ui/server.js (edit: two route lines and the import), tests/check-gac-s17b-repo-work.js (new). Read and run unchanged: tests/check-gac-s2-gates-view.js, tests/check-gac-s10b2b1-gates-view-notices.js, tests/check-gac-s10c4a-gates-settings.js, tests/check-gac-s10c4b-gates-states.js, tests/check-gac-s5a-work-status.js, tests/check-gac-s5b-work-picture.js, the product rollup tests.

**Contract check against the test plan (B1 rule):** every file in the exclusion list above was checked against the plan's tests; none has a test assertion that requires editing it (files read through their exports, or run unchanged, are not edited). Every file a test asserts against that the story edits is in the edit list.

**Layout classification (B2 rule):** AC10 depends on a browser's layout and has no automated test. Classified as **RISK-ACCEPT plus a manual script** (proposed, awaiting the owner, confirmation C6): a RISK-ACCEPT entry in `decisions.md` at sign-off, verification scenario 8 (390 and 768 pixels on staging), and a post-deployment smoke action item in `workspace/state.json` pendingActions (the orchestrator adds it; this work does not edit the file). The alternative is one more automated spec.
