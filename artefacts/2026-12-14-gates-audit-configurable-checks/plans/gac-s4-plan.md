# Implementation plan: gac-s4, run the rule checks in the web interface and record every result

**Story:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s4.md`
**Test plan:** `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s4-test-plan.md`
**Contract:** `artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s4-dor-contract.md`
**Branch:** `feature/gac-s4` (worktree `.worktrees/gac-s4`)

## File map

| File | Change | Responsibility |
|------|--------|----------------|
| `src/enforcement/cli-outer-loop.js` | edit | `validate()` also returns `checks`: a list of `{ id, name, result, detail }` per gate, `result` is `pass`, `fail` or `not-run`. A `withChecks` wrapper and `mark()` calls name the check in progress; no pass or fail logic and no message text changes |
| `governance/check-modes.json` | new | Mode of each web stage: `warn` for discovery, benefit-metric, definition and test-plan; `block` for definition-of-ready |
| `src/web-ui/modules/gate-check-results.js` | new | Mode reader (fail closed), rule version, migration, injectable store (`setStore`, unwired stub throws), `saveResults`, `readResults` (tenant scoped), `wireGateCheckResults(pool)` |
| `src/web-ui/routes/journey.js` | edit | In `handlePostGateConfirm`, one new block before the existing definition of ready validation: run the validator for the five stages, save each result, announce warnings or a save failure on a page that holds the redirect. The existing 422 branch is not touched |
| `src/web-ui/server.js` | edit | Wire `wireGateCheckResults(_userRolesPool)` inside the `DATABASE_URL` block (separate task), the fake database in test mode, and pass the pool to `handlePostGateConfirm` |
| `src/web-ui/adapters/fake-test-db.js` | edit | Insert and select branches for `gate_check_results` |
| `governance/check-list.json` | edit | Notes say what the web now does for each of the five stages; line citations moved to match the edited files |
| `src/web-ui/modules/gates-picture.js`, `gates-svg.js` | only if the view text needs it | The view shows list notes already |
| `tests/check-gac-s4-web-check-results.js` | new | All tests of the plan |
| `tests/check-gac-s1-check-list.js`, `tests/check-gac-s2-gates-view.js` | edit only if they assert text or lines this story changes | |

## Decisions made while planning

- A check's name is its stable id. Definition of ready: `H1` to `H9` and `H8-ext`. The other gates use short names (for example `problem-statement`, `ac-count`).
- A check that does not apply (for example `H2` to `H9` when the readiness file has no story reference line, or `H7` for a short-track file) is `not-run`, never `pass`.
- Rule version is a short hash of the validator source file, so it changes when the validator changes.
- The web runs the checks only when the results store is wired. The store is wired in `server.js` whenever the database exists, so this skips only the database-less development server and the existing tests that never wire it. A wired store that fails is reported to the person (AC4).
- Mode `block` on a non-DoR stage (only when `governance/check-modes.json` is missing or malformed, which fails closed) refuses the confirm with 422 and the same body shape as the definition of ready refusal. Definition of ready keeps its existing refusal code untouched; the new block only saves its results first.
- A warning or a save failure replaces the redirect with a page (role alert, plain text) that holds the original redirect behind a Continue link.

## Tasks (each: failing test, run, minimal code, run)

1. **Per-check results from validators (AC1, AC6, AC7).** Tests: per stage a passing and a failing fixture list stable names; checks after the first failure are `not-run`; not-applicable checks are `not-run`; every `exitCode`, `stdout`, `stderr` equals the earlier value. Code: `withChecks`, `mark`, check lists in `cli-outer-loop.js`. Run the existing validator tests unedited.
2. **Modes file and reader (AC2, AC3).** Tests: file content; reader gives warn or block; missing, malformed or incomplete file gives block for every stage and says so. Code: `governance/check-modes.json`, `readCheckModes`.
3. **Results store, handler side (AC1, AC6, constraint 5).** Tests: unwired `saveResults` and `readResults` throw "Adapter not wired"; rows carry name, result, mode, rule version, actor, time, tenant, feature, story, stage; two runs add rows only (no update or delete statement is issued); a read for tenant A returns only A's rows; rule version changes with the validator source. Code: `gate-check-results.js` and the fake database branches.
4. **Web confirm runs and records (AC1, AC2, AC3, AC4, AC5).** Tests: failing warns-only check advances, lists the warning with a role and text, and saves; passing stage redirects as before and saves; definition of ready failure still answers 422 with the same body and still saves; a store that throws gives a "not recorded" page that lists no check as passed; the web and `validate()` give the same per-check list; confirm adds under 2 seconds. Code: the block in `handlePostGateConfirm`.
5. **Wiring in the server (AC8), a separate task from task 4.** Tests: `server.js` calls `wireGateCheckResults` inside the `DATABASE_URL` block and the fake-database block; with the module wired by that same function against a fake pool, two journeys confirm different stages and each reads back only its own, differing results; a module with no store throws. Code: `server.js` edits and `wireGateCheckResults`.
6. **The list and the view stay true (constraint).** Tests: `scripts/check-gate-list.js` passes; the gates view test and the check list test pass; the notes name warn-only running in the web. Code: `check-list.json` notes and moved line citations.
7. **Whole check.** Run every existing test that reads what changed (cdg4, cdg5, cdg7, gav-s1, ougl5, ougl6, ougl7, gac-s1, gac-s2, DoR hard block and journey tests), the state integrity check, lint and the design token check on each touched source file.

## Allowed files

Only the contract's estimated touch points plus this plan, `server.js` passing the pool to the handler (inside the already named file), and the two named existing tests if they need edits.

## Changes after independent review

- An unwired store is skipped only when NODE_ENV is test. Anywhere else the checks still run and the person is told the result was not recorded; the log names "Adapter not wired: gateCheckResultsStore". A validator that returns no per-check list (a stub) still records nothing.
- Post-redirect-get: the confirm keeps its 303. A warning or a recording problem is kept in the session and the redirect points at `GET /journey/:journeyId/gate-notice`, which shows it and links Continue to the redirect the confirm would have sent (only a path on this site is ever linked). Refreshing the page saves nothing.
- Block mode on the four warn-only stages (only when the modes file cannot be read) refuses after the stage is already recorded as complete, because the web records completion in the chat turn before gate confirm. The refusal text and the check list notes say so; the check was not moved because moving it before completion would not change what has already been recorded.
- The pool parameter of handlePostGateConfirm is named `pool`, as gac-s3 named it.
- The rule version hashes the whole validator file, so any edit to it changes the version of every later result.

## Second review changes

- The board Advance relay (products.js) sets `req.gateNoticeInline`; the confirm then hands the notice back on `req.gateConfirmResult` and leaves the redirect untouched, so the relay still sees the original destination (including `/complete`). The relay returns `notice: { kind: "warning" or "not-recorded", recorded, failed }` in its JSON, and `kanban-view.js` shows it as text with role alert ("Warning:" or "Not recorded:") before the board reloads.
- A notice is stamped with its journey and time and expires after 5 minutes; an expired one is cleared and the page redirects to the journey. A refresh within the window shows it again.
- Only a 303 with a Location is held; other statuses pass through and store nothing.
- Limit: the notice lives only in the in-memory session, so after a restart or on another instance it is gone and the redirect page simply redirects. The result itself is already saved or the failure already logged. `persistSession` was not used: it can wait up to 8 seconds on a hung Redis, which is not safe to add to the confirm path.

## Third change: only a browser page request is sent to the notice page

A caller whose Accept header does not contain `text/html` (an API client, a Playwright request context, curl, a script) keeps the original redirect Location, because such callers read it to find the next skill (the b1 end-to-end spec does). Its results are still saved, and the 303 carries one extra header, `X-Gate-Check-Notice: warning` or `not-recorded`; no notice is stored in the session for it. The board relay is unchanged (inline flag). Other callers found: the in-chat gate-confirm form and the approval modal are browser form posts and see the notice page; end-to-end specs that post with no Accept read the original Location.
