# Implementation plan: gac-s2, draw the outer and inner loop diagram from the check list

**Story:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s2.md`
**Test plan:** `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s2-test-plan.md`
**Branch:** `feature/gac-s2`

## File map

| File | Change | Responsibility |
|------|--------|----------------|
| `src/web-ui/modules/gates-picture.js` | new | Renderer-neutral description: stages, gates, checks, links, built from `governance/check-list.json` |
| `src/web-ui/modules/gates-svg.js` | new | Server-side SVG: wide loop view and narrow vertical track |
| `src/web-ui/routes/gates.js` | new | `GET /gates`: load list, render page and ordered list, capture one page-view event |
| `src/web-ui/server.js` | edit | Mount `/gates` behind `authGuard` |
| `src/web-ui/utils/html-shell.js` | edit | Navigation entry |
| `tests/check-gac-s2-gates-view.js` | new | Unit and integration tests |
| `tests/e2e/gac-s2-gates-view.spec.js` | new | Browser tests and screenshots |
| `.github/architecture-guardrails.md` | edit | Note relaxing ADR-026 (architecture decision record 26) for this feature |

## Honesty rules (the list wins over the mock-up)

- A rule gate is drawn only when the list has a code-rule gate or gated-stage entry for the stage that some surface or CI (continuous integration) enforces. An AI verdict gate is drawn only when the list has a model-judged gate, hard block or review category for the stage. Rubric dimensions are evaluation criteria, listed apart from checks and never drawn as a gate.
- A link is `required` only when the named list entry exists and its enforcement is not `none` (for the command line gate order check, its note must also name the guarded gate). Candidate required links: review to test plan, review to definition of ready, test plan to definition of ready, definition of ready to branch complete. Everything else is `usual`. Verify to branch complete is dashed: its check reads a file the caller supplies, so a hand-written file passes it (independent review). Each solid line carries its own words on where it holds and on what condition, and the page states that `gate-advance` writes any field after checking only the gate named. Definition of done needs a recorded merged pull request, which is not a drawn stage, so no solid line is drawn for it.
- Each required link is also proved against the real command line code in the tests.
- No evaluation or reliability labels are shown: the list holds none.
- All list text is escaped.

## Tasks (each: failing test, run, minimal code, run, commit)

1. **Picture description (AC1, AC2, AC7).** Tests: fixture list gives gate kinds `rule` or `ai`; a link is required only when the list proves it; step stages have no gate and a "no code gate" or "no enforced gate" mark; checks and evaluation dimensions are grouped by stage; nothing in the list is dropped (stages without a box go to "across stages"; gates without a box go to "off loop"); the real list gives required links that `gateAdvance` really refuses. Code: `buildPicture(list)` returning `{ stages, links, acrossChecks, offLoopGates, scopeNote }`. Run `node tests/check-gac-s2-gates-view.js`. Commit "Add the gates picture description built from the check list".
2. **Drawing (AC1, AC2, AC7).** Tests: rule gates are `<rect>` labelled "Rule", AI gates are hexagon `<path>` labelled "AI verdict"; only required links carry the requirement class; step boxes carry no gate shape and no link; gates appear in pipeline order; text is escaped. Code: `drawWide(picture)`, `drawNarrow(picture)`, `DIAGRAM_CSS` using only shell colour variables. Commit "Draw the gates picture as SVG with a vertical track".
3. **Route, navigation and event (AC1, AC4, AC5, AC8, NFRs).** Tests: signed out redirects; signed in gets 200 with a navigation link to `/gates`; ordered list holds every stage in order with gates and kinds; more than 8 checks collapse to `<details>`; one `gates_view_opened` event per request with the person's login, two people give two identifiers; `server.js` mounts the route behind `authGuard`; render under 2 seconds with 100 checks; missing list file gives a plain message. Code: `handleGetGates(req, res, pool)`, `renderGatesBody(picture)`, the `server.js` branch and the `NAV_ITEMS` row. Commit "Serve the gates view and add it to the navigation".
4. **Browser tests (AC1, AC3, AC4, AC6).** Spec: real server for navigation, overlap, widths 390, 1099 and 1100, keyboard order; a fixture list rendered through the real render functions and served by `page.route` for nine against eight checks and for screenshots. Screenshot baselines are per operating system, and the comparison is skipped where no baseline for the platform is committed. Run `npx playwright test tests/e2e/gac-s2-gates-view.spec.js`. Commit "Add browser tests for the gates view".
5. **Guardrails note.** Add the ADR-026 relaxation note. Commit "Record the ADR-026 relaxation for the gates view".

## Known items outside the allowed files

- `Dockerfile` does not copy `governance/` into the production image, so the deployed page would have no list. It needs `COPY --chown=node:node governance/ ./governance/`.
- `tests/e2e/capability-matrix.json` must list the new spec, or `tests/check-lpw-s2-capability-matrix.js` fails.
