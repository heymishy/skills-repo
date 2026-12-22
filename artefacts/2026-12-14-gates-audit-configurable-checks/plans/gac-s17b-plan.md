## Implementation plan: gac-s17b, list the work in a connected repository's state file and open it on the status page

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s17b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s17b-test-plan.md
**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s17b-dor-contract.md
**Worktree:** .worktrees/gac-s17b, branch feature/gac-s17b, from origin/master at ce77a9229.

Abbreviations: AC (acceptance criterion), ADR (architecture decision record), D37 (the injectable adapter rule of CLAUDE.md).

## File map

| File | Change |
|------|--------|
| src/web-ui/modules/repo-work.js | New. The time limited, size checked read through the shared `fetchPipelineState`; the shape check with bounded depth and counts; the gateChecks rules copied from rule C30; the list; the stage states from the evidence table; the page markup. Pure apart from the read. |
| src/web-ui/modules/work-status.js | Vocabulary gains `Not recorded as passed`, `Not applicable (short track)` and `No code check at this stage`, each with a shape in `MARKS`. |
| src/web-ui/modules/gates-svg.js | Three new cases in `markShape` so the three new phrases are drawn with shapes of their own (outside the contract's list: see the deviations). |
| src/web-ui/routes/gates.js | Two new exported handlers, one link on the gates view, and `chooseProduct` takes an optional list function. |
| src/web-ui/server.js | Two route lines behind `authGuard`. |
| tests/check-gac-s17b-repo-work.js | New. T1 to T39 of the plan, plus T40 to T48 added at build. |
| tests/e2e/gac-s17b-repo-work.spec.js and tests/e2e/capability-matrix.json | A browser spec of real-route cases only (the browser coverage ratchet failed gac-s11a without them), listed once in the matrix. No layout case: AC10 stays a recorded risk. |

## Tasks

1. Red: write the Node test file and the browser spec, run the Node file alone, commit failing, record the counts below.
2. Vocabulary and marks (work-status.js, gates-svg.js).
3. repo-work.js (read, shape, rules, list, stages, markup).
4. The two handlers and the link on the gates view in gates.js.
5. Wiring: the two route lines in server.js (separate from the handlers; D37 does not apply because no adapter is added, and T46 asserts the behaviour of the default path through the wired adapters and the person's own token).
6. Run the new file, the neighbours and the browser spec alone and record times.

## Decisions taken while planning

- No adapter is added. The handlers take `deps` (the product list, the product's repository, the adapters, the timer) and default to the real ones.
- A stage's state phrase comes from the evidence table only. The story's own `stage` field is shown as a separate line `Current` under the stage it names: AC3 says a stage without evidence reads `Not recorded as passed` even when it is the stage pointed at, so one phrase cannot be both.
- Stages with no code check (branch and plan, build, release, measure and learn) read `No code check at this stage`, a third new phrase (the story's table names the phrase but its text lists two new phrases).
- A gateChecks record that fails any rule of rule C30 makes every stage with evidence read `Results could not be read` (the existing phrase): the record is never partly trusted.
- A wrapper of the blob adapter parses the blob once before the shared reader does, so that a malformed file raises an error that carries no file text (the shared reader logs the message of its own parse error, which quotes the start of the file).
- Product provider is read with `getProductRepoForTenant` after the tenant's product is found (the list query does not return the provider).

## Red counts

First run of tests/check-gac-s17b-repo-work.js (50 tests written: T1 to T39 and T40 to T48 plus T47), before any source change: 0 passed, 19 failed (T1 to T18 on the missing module repo-work.js, T4 on the missing handler), then the process stopped on an unhandled rejection at T20 because the handlers do not exist. The browser spec was not run red (it needs the server); its four cases are expected to fail until the routes exist (404 or missing page).

## Green results (after the build)

tests/check-gac-s17b-repo-work.js: 48 passed, 0 failed (under 1 second). Browser spec tests/e2e/gac-s17b-repo-work.spec.js: 4 passed (10.6 s run, 22 s with server start). Neighbours run alone, all passing: check-gac-s5a-work-status 50 (2 s), check-gac-s5b-work-picture 38 (3 s), check-gac-s17a-record-checks 43 (5 s), check-gac-s22-state-integrity-gatechecks 94 (2 s), check-gac-s2-gates-view 50 (5 s), check-gac-s4-web-check-results 76 (3 s), check-gac-s11b-proposed-changes 92 (3 s), check-lpw-s2-capability-matrix 8, check-gac-s1-check-list 56 (4 s), check-pr-s2-product-rollup 37 (1 s), check-gac-s20-results-list 50 (2 s), check-gac-s10b2b1-gates-view-notices 51 (45 s), check-gac-s10c4a-gates-settings 53 (1 s), check-gac-s10c4b-gates-states 37 (1 s). scripts/check-gate-list.js OK; scripts/check-design-tokens.js --base origin/master passes on the four edited source files; scripts/check-pipeline-state-integrity.js 0 fail.
