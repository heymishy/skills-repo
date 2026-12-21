## Test Plan: Open the status page of one piece of work and read what was checked at each stage

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s5a.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e2-see-what-was-applied.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-21
**Review status:** PASS, run 2 (`review/gac-s5a-review-2.md`; 0 HIGH, 0 MEDIUM). Run 1 findings 1-M1 to 1-M3 and 1-L1 were applied to the story.

Tests are specifications written before the code; each is expected to fail until the story is built unless marked as a regression guard. Abbreviations: AC (acceptance criterion), NFR (non-functional requirement), DoR (definition of ready), E2E (end-to-end, in a real browser).

**Proposed test files (two new):** `tests/check-gac-s5a-work-status.js` (plain Node, built-in `assert`, a local `test(name, fn)` collector, `NODE_ENV=test` set at the top and restored in a `finally`; it requires the new module `src/web-ui/modules/work-status.js` and the handler `handleGetWorkStatus` of `src/web-ui/routes/gates.js`; it builds requests with the shape of `tests/helpers/journey-fixture.js` but does not require `routes/journey`, so the review skill's journey fixture rule does not apply) and `tests/e2e/gac-s5a-work-status.spec.js` (Playwright; it renders the real `renderWorkStatus` output with made-up stage states into a fixture page through `page.route`, as `tests/e2e/gac-s2-gates-view.spec.js` does, so no server seed route is added).

**Rules that shape every test here:** (1) tests read live source and freeze no copy of a file other stories edit; (2) any text read from a source file is normalised from CRLF to LF before matching; (3) the Node file runs alone in well under 30 seconds (the suite runner stops a file after 120 seconds); (4) the journeys and rows are built at run time (no committed fixture): journeys through `journey-store.js` `createJourney` and `completeStage` with a tenant set, rows through `buildRows` and `saveResults` on `wireGateCheckResults(createFakeTestDb())`; (5) never run the full suite in a worktree.

**Existing tests that must be run alone before the pull request:** `tests/check-gac-s2-gates-view.js`, `tests/check-gac-s3-gate-panel.js` (name as in `tests/`), `tests/check-gac-s10c4a-gates-settings.js`, `tests/check-gac-s10c4b-gates-states.js`, `tests/check-gac-s4-web-check-results.js`, and `node scripts/check-design-tokens.js` on each new or edited source file.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Every stage of the picture, in order, one phrase each; Current; Still to come; none Current when complete; name of the work | 4 (T1 to T4) | 1 (T5) | - | - | - | green |
| AC2 | Newest results per check with name, result words, mode words, time, actor, rule version, rule file; per story blocks; Passed | 5 (T6 to T10) | 2 (T11, T12) | - | - | - | green |
| AC3 | Warns-only failure: `Passed with failed checks (warns only)` | 2 (T13, T14) | - | - | - | - | green |
| AC4 | Blocking failure: `Blocked`; worst of stories | 3 (T15 to T17) | - | - | - | - | green |
| AC5 | No rows: `Passed, checks not recorded` | 2 (T18, T19) | - | - | - | - | green |
| AC6 | Review and later stages | 4 (T20 to T23) | - | - | - | - | green |
| AC7 | Tenant isolation, same 404, no row read first, owner and signed out | 4 (T24 to T27) | 3 (T28 to T30) | - | - | - | green |
| AC8 | Results unreadable | - | 2 (T31, T32) | - | - | - | green |
| AC9 | Escaping and cuts | 2 (T33, T34) | - | - | - | - | green |
| AC10 | Page-view event | - | 2 (T35, T36) | - | - | - | green |
| AC11 | 390, 768, 769 and wider: no sideways scroll, no clipped phrase | - | - | 6 (E1 to E6) | script scenario 8 (owner's own 768 pixel check) | Layout dependent: automated visual test | yellow |
| NFR | Performance (T37), security (T27, T38 no write), design tokens (T39), accessibility structure (T40) | 2 | 2 | - | - | - | green |

Hygiene: T41 (the spec is listed once in `tests/e2e/capability-matrix.json` with a lane), T42 (the new module and the edited route pass `scripts/check-design-tokens.js`).

---

## The numbered tests

**Unit tests on `work-status.js` (`buildWorkStatus`, `renderWorkStatus`, with rows and a journey built in the test):**
- T1 (AC1): with the real check list picture, the list has 13 items in the picture's order and each has exactly one phrase from the exported vocabulary.
- T2 (AC1): a journey whose `activeSkill` is `test-plan` and not complete: that stage reads `Current`, earlier completed ones do not.
- T3 (AC1): a web stage neither complete nor active reads `Still to come`.
- T4 (AC1): a journey with `complete: true` has no stage reading `Current`.
- T6 (AC2): a complete stage with four newest passing rows lists four checks, each with name, `pass`, mode in words, the time, the actor and the rule version, and reads `Passed`.
- T7 (AC2): a `not-run` row is worded `not run` and the stage is not worded as having that check passed.
- T8 (AC2): a row with `rule_file_state` `file` and a 64 character hash shows the state and exactly the first 12 characters.
- T9 (AC2): a row with null rule file columns shows `recorded before rule files existed`, never `none` and never a blank.
- T10 (AC2): rows for stories `s1`, `s2` and a row with no story give three blocks, the last labelled as the whole piece of work.
- T13 (AC3): a newest `fail` with mode `warn` gives `Passed with failed checks (warns only)` and lists the failed check with `fail`.
- T14 (AC3): that stage's text never contains the bare phrase `Passed` as its state (the phrase check is exact on the state element).
- T15 (AC4): a newest `fail` with mode `block` gives `Blocked`.
- T16 (AC4): the same for `definition-of-ready` using a real failed definition of ready run saved through `runAndRecord` with the real validator on a bad artefact (not a hand-built row).
- T17 (AC4): story `s1` passing and `s2` blocked: the stage reads `Blocked`; `s1` warn and `s2` pass: the stage reads `Passed with failed checks (warns only)`.
- T18 (AC5): complete stage, no row: `Passed, checks not recorded`.
- T19 (AC5): that stage lists no check and no rule file line.
- T20 (AC6): Review complete reads `Confirmed, no code check at this stage`.
- T21 (AC6): Review never reads `Passed` in any case.
- T22 (AC6): each stage after definition of ready reads `Not part of the web journey`.
- T23 (AC6): none of those stages lists a check.
- T24 (AC7): `handleGetWorkStatus` for a journey of tenant `t2` and a session of tenant `t1` answers 404 with body `Not found`, byte-identical to the answer for an unknown id.
- T25 (AC7): a journey with `ownerId` null of another tenant answers the same 404 (the case `requireJourneyAccess` would let through).
- T26 (AC7): a session with no tenant answers the same 404.
- T27 (AC7): in T24 to T26 a spy on `readResults` is never called.
- T33 (AC9): markup (`<img src=x onerror=1>`, `"><script>`) in the feature slug, story id, actor, check name and rule file hash is escaped everywhere it appears.
- T34 (AC9): a 300 character slug and story id are cut to 200, a 150 character actor to 100, a 120 character check name to 80.

**Integration tests (the real handler with injected journey lookup and the real results store on the fake database):**
- T5 (AC1): the page title and heading name the piece of work (escaped) and the page is HTML in the shared shell with the Gates navigation entry active.
- T11 (AC2): two runs of one stage (the second fixes a failed check): only the newest result for each check shows and the stage reads `Passed`.
- T12 (AC2, wiring per CLAUDE.md D37): two journeys of two tenants with different rows through `wireGateCheckResults`: each page shows its own tenant's different rows and nothing of the other's.
- T28 (AC7): same tenant: 200; the session of the journey's owner with another tenant id: 200.
- T29 (AC7): the results are read for the journey's own tenant, never one passed in the address (an address with `?tenant=` is ignored).
- T30 (AC7): `server.js` registers `/gates/work/` behind `authGuard` (source text match on LF-normalised text); the signed-out answer itself is the existing `authGuard` behaviour tested by its own file.
- T31 (AC8): the store throws on read: HTTP 200, one `role="alert"` block, each complete stage reads `Results could not be read`, no check listed.
- T32 (AC8): the store is unwired (its stub throws): the same; the page contains no part of the thrown message; the captured log line is exactly the fixed text plus the code and holds no slug, tenant or story id.
- T35 (AC10): one capture with name `gates_work_status_opened`, the person's login as distinct id, `tenant_id` and the company group, for a 200.
- T36 (AC10): none for a 404.
- T37 (NFR): 500 rows for one piece of work render in under 1 second in process.
- T38 (NFR): the store's insert is never called by the handler (read only).
- T39 (NFR): `node scripts/check-design-tokens.js` exits 0 for `work-status.js` and for the edited `routes/gates.js` with `--base origin/master`.
- T40 (NFR, accessibility): the page has an ordered list of stages, one `h1`, and each state in a text node, not in an attribute or CSS content.

**End-to-end tests (spec `gac-s5a-work-status.spec.js`, real browser, real render function, made-up states: long slug, 10 checks, two stories):**
- E1 (AC11): 390 wide: `document.documentElement.scrollWidth <= clientWidth`.
- E2 (AC11): 767 wide: the same.
- E3 (AC11): 768 wide: the same, and the list order matches the DOM order.
- E4 (AC11): 769 wide: the same.
- E5 (AC11): 1100 wide: the same.
- E6 (AC11): at each width every state phrase element has `scrollWidth <= clientWidth` (not clipped) and a non-zero height.

**Hygiene:** T41, T42 as above.

Test count: 42 Node tests (T1 to T42, excluding the E tests) in one file, 6 browser tests. Known weak point: T30 checks the route registration by source text; the behavioural signed-out answer belongs to `authGuard`'s own tests. Tests expected to pass before any edit (regression guards): none (the module and route do not exist); the existing files listed above must keep passing.
