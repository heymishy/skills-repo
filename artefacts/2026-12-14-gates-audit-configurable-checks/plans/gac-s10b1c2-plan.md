# Deliver the refusal to the board and the journey page without a database pool, and wire the real reader for two tenants — Implementation Plan

> **For agent execution:** single session, test first, in one pull request. The wiring is its own task, separate from the relay and the page (the injectable adapter rule, D37).

**Goal:** Make every test in the gac-s10b1c2 test plan pass with no scope beyond the story's 9 ACs (Acceptance Criteria).
**Branch:** `feature/gac-s10b1c2`
**Worktree:** `.worktrees/gac-s10b1c2`
**Test command:** `node tests/check-gac-s10b1c2-relay-wiring.js`. The full suite is not run in this worktree (it runs `git pull` and `git commit`). Also run the suites that read what changes: `tests/check-gac-s10b1c1-confirm-refusal.js`, `tests/check-gac-s4-web-check-results.js`, `tests/check-gac-s1-check-list.js`, `tests/check-gac-s10b1a-resolve-tenant-rules.js`, `tests/check-gac-s10b1b-rule-cache.js`, the board advance tests (`check-lpw-s3-*`, `check-s1.1-board-advance-action.js`, `check-s3.3-advisory-wip-limits.js`), `check-vrne-s1-server-wiring.js`, `node scripts/check-gate-list.js`, `node scripts/check-journey-fixture-usage.js tests/check-gac-s10b1c2-relay-wiring.js` and `node scripts/check-design-tokens.js <file> --base origin/master` on every changed source file.

## File map

```
Create:
  tests/check-gac-s10b1c2-relay-wiring.js - the story's tests (requests built with tests/helpers/journey-fixture.js); also the child process of the wiring test and two manual aids (--write-samples, --serve-fake-github)
  src/web-ui/modules/tenant-rules-wiring.js - wireTenantRulesReader()
  artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s10b1c2-plan.md - this plan
Edit:
  src/web-ui/routes/products.js - the board Advance relay passes a rule-file refusal through with its own status and reason set to the message
  src/web-ui/routes/journey.js - the refusal sender answers a browser with a titled page (escaped message, a back link, the refusal's status)
  src/web-ui/server.js - requires the wiring module and calls wireTenantRulesReader() under the NODE_ENV !== 'test' branch
  governance/check-list.json - the 14 entries citing journey.js line 2879 move to 2896 (17 lines added above them)
Read only: kanban-view.js (run with vm, not edited), tenant-rules-reader.js, artefact-fetcher.js, export-data-source.js, tenant-rules.js.
```

## Interfaces

```js
// tenant-rules-wiring.js
function wireTenantRulesReader()   // setReadTenantRulesFile(realReadTenantRulesFile); setCheckRepositoryReadable(realCheckRepositoryReadable)

// journey.js (module private)
async function _sendRuleFileRefusal(req, res, refusal, pool)   // JSON unless Accept has text/html
```

Model class for every task: balanced.

## Decisions made while planning (not stated in the story)

- The relay passes a body through only when its `error` is `rule-file-unreadable` or `rule-file-malformed` and it carries a non-empty string `message`; the body sent is `{ error, reason, message, detail }`, status unchanged. A body of those errors without a message falls through to the existing branches (test I9).
- The page sender serves the gate confirm and the stories route (both already refuse through the same function); the stories route has no pool so its page uses the plain shell.
- The page copies the existing definition of ready page: titled, a heading, one paragraph holding the escaped message, a back link to `/journey`, `X-Content-Type-Options: nosniff`.
- The manual aids (`--write-samples`, `--serve-fake-github`) live inside the test file only, as the definition of ready allows; they are not tests and the plain run never starts them.
- The test count differs from the plan's 33 in its split (33 tests in all: 6 unit, 24 integration including the I9 over-broad pass-through guard, 1 hygiene, 2 non-functional); the `tenant-mismatch` row is not present (the story drops it).

## Tasks

1. Write the test file first and run it RED (17 of 33 fail or pass trivially as guards; the rest fail).
2. Relay task: pass the two rule-file bodies through in `products.js`. Page task: the titled page in `journey.js`. GREEN for AC1 to AC5.
3. Wiring task (separate, D37): create `tenant-rules-wiring.js`, call it from `server.js` under the non-test branch. GREEN for AC6 to AC8 (the behaviour proved by the child process, not a reference check).
4. Re-point the 14 check list entries (AC9) and run the related suites and the gate list check.
5. Independent review including mutation checks; fix findings; record the review.
