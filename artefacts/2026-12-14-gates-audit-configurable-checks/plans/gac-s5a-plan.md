# Implementation plan: gac-s5a, the status page of one piece of work

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s5a.md. **Test plan:** test-plans/gac-s5a-test-plan.md. **Contract:** dor/gac-s5a-dor-contract.md. **Branch:** feature/gac-s5a (worktree .worktrees/gac-s5a). Written by the build agent; the engineering lead signed off the definition of ready on 2026-12-22.

## Tasks

1. **Red tests (Node).** Write `tests/check-gac-s5a-work-status.js` (T1 to T42 of the test plan). Commit it failing.
2. **Red tests (browser).** Write `tests/e2e/gac-s5a-work-status.spec.js` (E1 to E6) and its entry in `tests/e2e/capability-matrix.json` (lane `extended`, listed once). Commit failing. Record the red counts below before any source is touched.
3. **Pure module.** `src/web-ui/modules/work-status.js`: `VOCABULARY`, `buildWorkStatus({ picture, journey, rows, readFailed })`, `renderWorkStatus(status)`, `WORK_STATUS_CSS`. A stage is called passed only from its recorded results (ADR-002). No I/O.
4. **Handler plus injectable seams.** `handleGetWorkStatus(req, res, pool, deps)` in `src/web-ui/routes/gates.js`: `deps.getJourney` and `deps.readResults` default to the real functions looked up when the request is served (so a store wired later is seen). Tenant rule of AC7 before any result read; fixed log line on a failed read; one `gates_work_status_opened` event for a 200 only.
5. **Wiring task (separate, CLAUDE.md D37).** `src/web-ui/server.js`: one route line for `/gates/work/<id>` behind `authGuard`, and the handler import. The behavioural wiring test is T12 (two tenants read back their own different rows through the real store wired with `wireGateCheckResults`) plus T30 (route registered behind `authGuard`). No new adapter: the results store is already wired in the `DATABASE_URL` block.
6. **Green.** Run the new files and the neighbours; refresh nothing in `governance/check-list.json` unless a cited line moves (it cites neither `server.js` nor `routes/gates.js`, checked).
7. **Hygiene.** `scripts/check-design-tokens.js --base origin/master` on the new and edited source; `tests/check-lpw-s2-capability-matrix.js`; `tests/check-gac-s1-check-list.js`; `scripts/check-gate-list.js`.

## Decisions taken while building

- The tenant rule is: allow only when the session has a tenant, the journey has a tenant and they are equal. A journey with no owner, an unknown id, a person of another organisation and a session with no tenant all get the same plain `Not found`. T28 of the test plan says an owner whose session carries another tenant id gets 200; that conflicts with AC7 (a person from another organisation is refused) and with the NFR that the organisation comes from the journey. The story governs: that case is refused with 404 and the test asserts it. Reported as a deviation.
- A complete Review stage reads `Results could not be read` when the read failed, following the vocabulary table literally ("a stage that is complete reads this and nothing else").

## Red counts

Red run before any source was touched: `node tests/check-gac-s5a-work-status.js` 1 passed, 41 failed, 42 total (the one pass is T41, which only needs the spec file and the capability matrix entry, both written in the same red commit; the other 41 fail because `work-status.js` and `handleGetWorkStatus` do not exist). `tests/e2e/gac-s5a-work-status.spec.js`: 0 of 6 run (the spec cannot load, `work-status.js` is missing; Playwright reports no tests found).

## Green counts

`tests/check-gac-s5a-work-status.js` 42 passed, 0 failed (about 1.3 s). `tests/e2e/gac-s5a-work-status.spec.js` 6 of 6 passed in real Chromium (7.2 s). Two test corrections made after the red run, both in the new file: T10 matched the label case sensitively, and T16 needed the readiness header with story references for the real validator to fail it (the first version passed it); T39 now passes the file before the flags.
