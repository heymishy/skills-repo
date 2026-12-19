# Review Report: gac-s10c4b (gates view without an organisation column, platform faults, and three widths) — Run 6

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c4b.md`
**Date:** 2026-12-19
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey, skills or journeys route test file in scope)
**Numbering:** run 6 for consistency with the other first-pass stories. The story's "Review findings answered" lists runs 1 to 3 only, so runs 4 and 5 did not review it. Checked against master as built; gac-s10b2b and gac-s10c4a are not built and are treated as given (a parallel reviewer covers gac-s10b2a and gac-s10b2b).
**Outcome:** FAIL (1 HIGH, 7 MEDIUM, 5 LOW)

## Review diff against run 3

| Run 3 finding | Status in run 6 |
|---|---|
| 3-M5 size, split from gac-s10c4a | Resolved, but the test seam grew in the split and is not feasible as written (6-H1). |
| 3-L4 RISK-ACCEPT category named now | Resolved in text; the criteria listed as layout-dependent are off by one (6-M1). |
| 3-M3 touchpoints | Partly: the "Playwright start script" is named as if it existed (6-H1); `renderGatesBody` is not named (6-M4). |
| 2-M4 test mode seam | Open in a new form (6-H1). |
| 2-M8 floors and modes notices | Verified: the strings in AC4 and AC5 equal `'Platform fault: ' + FLOORS_UNREADABLE/MODES_UNREADABLE + '.'` of `src/enforcement/platform-floors.js`. |

## HIGH findings — must resolve before /test-plan

- **[6-H1]** C, E — The test seam in the Architecture Constraints and AC7 and AC8 does not exist as described and, built as described, would change every other end-to-end spec. Facts verified on master: (1) there is no Playwright "server start script": `playwright.config.js` starts the one shared server with `webServer.command: 'node src/web-ui/server.js'` and `NODE_ENV: 'test'` for the whole suite (tests/e2e holds more than 80 specs); (2) in test mode `server.js` deliberately does not wire the rule file reader (`wireTenantRulesReader()` sits in the `NODE_ENV !== 'test'` block, about line 290), so every other spec runs in the resolver's `not-read-test-mode` state with the platform values; (3) wiring a reader that serves the raised fixture into that one server makes every spec that confirms a stage for a product with a connected repository judge with minimums of 4 and 4, and a spec that confirms with 3 criteria then warns or is refused; (4) a reader alone is not enough: the cache calls `checkRepositoryReadable` as well (`tenant-rules-cache.js`, `vouch`), whose unwired stub throws and makes the state `unreadable` (`reader-not-wired`); (5) the resolver reads a product's repository from the database, so the spec must seed a product with an owner and repository (the existing test route `POST /test/seed-product-repo` does that); (6) AC6 (no reader wired) and AC7 (reader wired) cannot both be observed in one running server, which is started once.
  Fix (recommended, option A; the owner decides between A and B): follow the precedent of `tests/e2e/gac-s2-gates-view.spec.js`, which renders the real page body with `renderShell` and `renderGatesBody` and serves it from a Playwright route (`page.route('**/gates-fixture', ...)`). Replace the test seam bullet with: "The visual spec renders the settings block through the same render function the route uses, with `view.settings` built from `gac-s10c-tenant-rules-raised.json` by the real `interpretTenantRules`, and serves it through `page.route`; no server or configuration change." Then AC6 and AC7 become unit tests of `handleGetGates` in test mode (`setReadTenantRulesFile` double for AC7, together with a `setCheckRepositoryReadable` double and `deps.resolveTenantRules` or a fake database product), AC8 is deleted, and the Touchpoints drop "the Playwright start script". Option B (keep a real server): the server wires a test reader that answers the fixture only for one named repository (for example owner `gac-e2e-rules`, repository `raised`) and `{ outcome: 'no-file' }` for every other, plus a `checkRepositoryReadable` double returning readable, wired in `server.js`'s `NODE_ENV === 'test'` block; the spec seeds a product with `POST /test/seed-product-repo`; add `src/web-ui/server.js` to Touchpoints and the contract, replace AC8 with "Given any spec other than this one, the suite's existing results are unchanged" (a full e2e run), and move AC6 to a unit test. Option A is smaller, has no cross-spec risk and tests what the story needs (layout).

## MEDIUM findings — resolve or acknowledge in /decisions

- **[6-M1]** C, E — B2 (layout-dependent criteria) classification is off by one. The story says "AC10 to AC13 are verified by an automated visual test". The layout criteria are AC9 (one row at 1024), AC10 (stacked at 767 and 320), AC11 (no horizontal scroll) and AC12 (no text overflow); AC13 is the check-list criterion and AC9 is left unclassified, which CLAUDE.md B2 treats as an open gap.
  Fix: replace with "AC9 to AC12 are layout-dependent and are verified by an automated visual test `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` (Playwright, widths 320, 767 and 1024); the only permitted alternative is a RISK-ACCEPT in `decisions.md` with a manual smoke script and a post-deployment smoke action item, chosen at DoR".
- **[6-M2]** C — AC11 and AC12 are not testable as worded. (a) AC12 "no text element's `scrollWidth` is greater than its `clientWidth`": inline elements (`code`, `span`, `a`) report a `clientWidth` of 0 and so pass or fail meaninglessly, and SVG text has no client box, so "text element" needs a selector. (b) AC11 asserts the whole page, which includes the existing diagrams, legend and check list. The existing gates spec asserts no sideways scrolling only at 390 and 1099 pixels (`noSidewaysScroll` in `gac-s2-gates-view.spec.js`), never at 320, so a failure at 320 could come from content this story did not touch. (c) AC9 and AC10 give no tolerance for "same row" and "same left edge". (d) `DESIGN.md` uses `max-width: 768px`; the tested widths 767 and 1024 leave 768 and 769 untested.
  Fix: AC11 "at 1024, 767 and 320 pixels `documentElement.scrollWidth` is not greater than `clientWidth`, and the same holds for the settings block's container"; AC12 "no block-level element (`p`, `li`, `td`, `th`, `div`, `h2`, `h3`) inside the settings block and the notice blocks has `scrollWidth` greater than `clientWidth`"; AC9 "the top edges of the two values differ by at most 2 pixels"; AC10 "the second value's top is at least the first's bottom and the left edges differ by at most 2 pixels"; add widths 768 (stacked) and 769 (one row) to the loop. State "320 pixels was never asserted on this page before; if the pre-existing content overflows there, that is fixed in this story or the criterion is limited to the settings block".
- **[6-M3]** C — "labelled as the platform's own and not as in force" (the paragraph on states with no organisation column, AC2, AC3) has no exact words, so it cannot be asserted. The paragraph says the label applies to `unreadable` and `malformed` only (not to `no-file` and `no-repository`), but AC1 and AC2 do not mirror that. AC2 and AC3 are identical apart from the state name. Also, in `unreadable` and `malformed` the resolved `settings` is `null` (`tenant-rules.js` `build`), so the platform values come from `loadPlatformFloors()` (floors and modes), which this story does not name.
  Fix: add "The platform values come from `loadPlatformFloors()`. The table has one value column headed `Platform`; for `unreadable` and `malformed` a line above it reads `These are the platform's own values. Your organisation's file is not in force.`; for `no-file` and `no-repository` the line reads `These are the platform's own values.`" Merge AC2 and AC3 into one criterion with two rows (`unreadable`, `malformed`) quoting the first line, and make AC1 quote the second.
- **[6-M4]** E — Touchpoints name the wrong module and omit the seams. The page body is composed in `renderGatesBody` in `src/web-ui/routes/gates.js`; `gates-panel.js` is the per-gate detail panel (see gac-s10c4a 6-M2). The platform fault notices need no new data path (the resolver already puts `platform.notices` into `notices` for every state) but a test must make a platform file corrupt: `setPlatformDir(dir)` for the floors file and `setModesPath(file)` for the modes file, and `resetPlatformCache()` between criteria because `loadPlatformFloors` caches per process. "Corrupt" is also not defined: the built floors reader accepts only two whole numbers from 3 to 20 and otherwise falls back to the last resort values.
  Fix: replace Touchpoints with "`renderGatesBody` and `handleGetGates` in `src/web-ui/routes/gates.js`, the render function added by gac-s10c4a, `tests/e2e/gac-s10c4b-gates-settings-view.spec.js`" (plus the seam files chosen in 6-H1); define AC4 as "`governance/platform-floors.json` that is not valid JSON or holds a value below 3" (set with `setPlatformDir`) and AC5 as "`governance/check-modes.json` that is not valid JSON or lacks a mode for a stage" (set with `setModesPath`).
- **[6-M5]** C, E — The view in the `unreadable` state must hide a colleague's note and settings (the reachability rule of gac-s10b1b), but AC2 does not say so. See gac-s10c4a 6-M6 for the matching criterion; add here "and does not show the note, the rejections or any organisation value".
- **[6-M6]** C — States the criteria never reach. (a) A tenant with no product, or a product with no connected repository when selected through the `product` parameter, is the `no-repository` state; AC1's "no connected repository" covers it, but the zero-product tenant (gac-s10b2b: "a tenant with no product that has a connected repository sees the `no-repository` notice") has no resolver call at all, so its page needs a stated result. (b) The resolver's `no-product` and `tenant-mismatch` states cannot occur through this route and need one sentence saying so. (c) Whether the hash line of gac-s10c4a appears in these states is unspecified (see its 6-L4).
  Fix: add AC1b "Given a tenant with no product that has a connected repository, When the view is opened, Then it shows the platform values only and the `No repository:` notice of gac-s10b2b, and no resolver call is made"; add "`no-product` and `tenant-mismatch` are not reachable from `/gates` and have no display".
- **[6-M7]** A, D — `Upstream` omits what the seam needs: the resolver (gac-s10b1a, merged) and the platform loader (gac-s10a2); and AC6's `Rule files are not read in test mode` is a new notice for the resolver state `not-read-test-mode`, which gac-s10b2b does not define. Say so in Architecture Constraints ("this story defines the notice for the state `not-read-test-mode`; it can appear only when `NODE_ENV` is `test`").

## LOW findings — note for retrospective

- **[6-L1]** C — AC13 is a process step and the check list cites no line of any file this story edits (verified; see gac-s10c4a 6-L6); keep it as a DoR check.
- **[6-L2]** D — Complexity: rated 2. If option B in 6-H1 is chosen (a change to the shared server and its seeds), rate it 3; under option A, 2 is right.
- **[6-L3]** C — AC5 asserts both the notice and "every stage mode is shown as `block`"; two outcomes in one criterion. Split into AC5 and AC5b.
- **[6-L4]** D — The platform fault notices are `role="alert"` (NFR) and appear in every state, including the usable ones of gac-s10c4a; say that explicitly so a test of a usable state with a corrupt floors file is written.
- **[6-L5]** D — Audit NFR "Not applicable: display only" is right; Security NFR could add "no token and no file text in the page".

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 3 | PASS |
| AC quality | 2 | FAIL (6-H1 infeasible seam criteria AC6 to AC8; 6-M2 untestable AC11 and AC12; 6-M3) |
| Completeness | 3 | PASS (6-M1, 6-M4, 6-M7) |

Category E: ADR-013 respected (the view displays what the shared package returned). Design system: `hasDesignSystemTrack: true` is correct; structural compliance is manual reviewer judgment at DoR, and new CSS uses tokens only (see gac-s10c4a 6-M8). B2: see 6-M1. Categories F, G, H: N/A.

## Sizing

Thirteen criteria, rating 2; small if option A is taken. With option B the seam work (server wiring, a seed, a suite-wide regression run) is the largest part and would justify its own story.

## Readiness for /test-plan

Not ready: 6-H1 needs an owner choice between options A and B first.

## Summary

1 HIGH, 7 MEDIUM, 5 LOW. **Outcome:** FAIL (AC quality scores 2).
