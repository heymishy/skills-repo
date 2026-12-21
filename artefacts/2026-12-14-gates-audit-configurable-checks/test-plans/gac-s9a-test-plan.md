## Test Plan: Show each AI check's reliability on the gate panel, and whether people have checked the judge

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s9a.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e3-current-evidence.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-21

Tests are specifications written before the code; each is expected to fail until the story is built. Proposed names: `src/web-ui/modules/gates-evidence.js` (new), edits to `src/web-ui/modules/gates-panel.js` and `src/web-ui/routes/gates.js`; unit tests in `tests/check-gac-s9a-gate-reliability.js` (plain Node) and a browser spec `tests/e2e/gac-s9a-gate-reliability.spec.js` (Playwright, the pattern of `tests/e2e/gac-s2-gates-view.spec.js`). Run unit tests with `NODE_PATH` set. Test data: a temporary `governance` folder holding made-up `eval-results.jsonl`, `judge-labels.jsonl`, `eval-refresh-config.json` and made-up case and `EVAL.md` files, passed through `opts`, with an injected clock; the real check list is used for the gate structure. No model, no key, no network. Unit file under 10 seconds alone; Playwright could not be run at planning time.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Current result figures shown | T1, T2 | T15 | — | — | — | 🟢 |
| AC2 | Not checked against people, or the agreement record | T3, T4 | — | — | — | — | 🟢 |
| AC3 | Old, current, and the gate headline | T5, T6, T7 | — | — | — | — | 🟢 |
| AC4 | No-result words; `Not measured` unchanged; gac-s3 tests pass | T8, T9 | T16 | — | — | — | 🟢 |
| AC5 | Missing store, bad lines, markup | T10, T11, T12 | — | — | — | — | 🟢 |
| AC6 | Nothing computed, nothing run, fast | T13, T14 | — | — | — | — | 🟢 |
| AC7 | Table at 1024, stacked at 768 and below | — | — | E1, E2, E3 | M1 | Layout (B2) | 🟡 |
| AC8 | No overflow at four widths | — | — | E4, E5 | M1 | Layout (B2) | 🟡 |
| AC9 | Rule gates and old experiments unchanged | T17 | T16 | — | — | — | 🟢 |
| AC10 | Table markup and status words | T18 | — | E6 | — | — | 🟢 |

---

## Coverage gaps

AC7 and AC8 depend on CSS layout and are CLASSIFIED as an AUTOMATED VISUAL REGRESSION TEST: the Playwright spec `tests/e2e/gac-s9a-gate-reliability.spec.js` (E1 to E5) at widths 320, 767, 768 and 1024 pixels with a 2 pixel tolerance, geometry assertions on block level elements. RISK-ACCEPT is not chosen. M1, a manual look in a phone sized window, is a cross check that supplements the spec and never replaces it. Playwright could not be run at planning time, so E1 to E6 are specifications that have never run against a built page.

---

## Test Data Strategy

**Source:** Synthetic files in a temporary folder, plus the real check list for the gate structure.
**PCI/sensitivity in scope:** No
**Availability:** Available now
**Owner:** Self-contained

Gate used: the `definition` AI gate, whose evaluations in the real list include `rubric:definition:D1` and `rubric:definition:D2`. Stored results are made up: D1 current (date 10 days before the injected clock, model equal to the configured model, hashes equal to the live ones of the temporary files), D2 old (date 100 days before). A third made-up criterion has no result. Agreement record: 0.8, 30 outputs, 5 skills, labeller `Ada L.`, a date.

---

## Unit Tests

### T1 the figures of a current result
- **Verifies:** AC1
- **Action:** `buildPanel` with the evidence, then `renderPanel`
- **Expected result:** The D1 row shows the stored detection rate with counts (`83% (5 of 6 runs)` for 5 of 6), the share wrongly failed, pass mark, run count, model, judge model and date, each as stored
- **Edge case:** No

### T2 the stored figure is shown, not a recomputed one
- **Verifies:** AC1, AC6
- **Precondition:** A result whose `detectionRate` says 0.9 while its counts say 5 of 6
- **Expected result:** 0.9 is shown as stored (percentage 90%), together with its counts; nothing recomputes it
- **Edge case:** Yes

### T3 no agreement record
- **Verifies:** AC2
- **Expected result:** Each judge figure row contains `not checked against people`; the words `This is the judge's own score` are present
- **Edge case:** No

### T4 an agreement record
- **Verifies:** AC2
- **Precondition:** An `agreement` line for the result's refresh, and one for another refresh
- **Expected result:** The row shows agreement 80%, 30 outputs, 5 skills, the labeller and the date from the matching record only; `not checked against people` is absent; the judge-score words remain
- **Edge case:** Yes

### T5 a result older than 90 days
- **Verifies:** AC3
- **Expected result:** D2 reads `Old result, not current` with its figures; exactly 90 days old is current, 91 is old
- **Edge case:** Yes

### T6 each change makes a result old
- **Verifies:** AC3
- **Action:** Four variants of the current result: the configured model changed; a cited case file edited; the skill's `EVAL.md` edited; none changed
- **Expected result:** The first three read old (each alone); the last is current
- **Edge case:** Yes

### T7 the gate headline
- **Verifies:** AC3
- **Expected result:** Some criterion current gives `Measured`; results present but none current gives `Uncovered`; the status word is text
- **Edge case:** No

### T8 criteria without a result
- **Verifies:** AC4
- **Expected result:** One criterion reads `Not run yet`; one listed in the latest `refresh` line's `notRun` reads `Not run: ` plus its reason; one the mapping marks uncovered reads `Uncovered: no test case with a failing input`
- **Edge case:** No

### T9 no results at all
- **Verifies:** AC4
- **Action:** Empty store file; no store file configured
- **Expected result:** `data.reliability.status` is exactly `Not measured` and the text is the existing text of gac-s3 (the same strings as today), and no evaluation table is drawn
- **Edge case:** Yes

### T10 a missing store
- **Verifies:** AC5
- **Expected result:** Status 200 through `handleGetGates`; the panel says `The evaluation results could not be read`; the gate reads `Not measured`; no figure
- **Edge case:** Yes

### T11 bad lines
- **Verifies:** AC5
- **Precondition:** A store with bad JSON, an unknown kind and a result missing fields, among good lines
- **Expected result:** Good lines shown; one line `3 lines of the evaluation store could not be read`
- **Edge case:** Yes

### T12 markup and long values
- **Verifies:** AC5
- **Precondition:** A model name `<img src=x onerror=alert(1)>`, a labeller name with markup, a 5,000 character reason
- **Expected result:** Escaped text only (no raw `<img` in the output), values cut at 200 characters with `...`
- **Edge case:** Yes

### T13 nothing is run and no output file is opened
- **Verifies:** AC6
- **Action:** Open the panel with `https.request` and `net.connect` replaced by throwers and `fs.readFileSync` and `fs.openSync` wrapped to record paths
- **Expected result:** No network call; no path under `workspace/experiments/` is read; only the two store files, the configuration, the check list, the mapping, the case files and the `EVAL.md` files are read
- **Edge case:** No

### T14 speed
- **Verifies:** AC6
- **Precondition:** A store with 2,000 lines
- **Expected result:** Building the panel data takes under 200 milliseconds after the first (hash) call (the first call may take longer); a second panel for another gate is also under 200 milliseconds
- **Edge case:** No

### T17 rule gates and old experiments
- **Verifies:** AC9
- **Expected result:** A rule gate's panel is byte-identical to its panel built with no evidence; an AI gate still lists `Old result, not current` experiments exactly as before
- **Edge case:** No

### T18 the table markup
- **Verifies:** AC10
- **Expected result:** The result HTML has a `<table>` with a `<caption>`, `<th scope="col">` headers and `<th scope="row">` for each criterion; every status is words; no status class carries colour as its only text (no row whose text is only a symbol)
- **Edge case:** No

## Integration Tests

### T15 the real route and the real reader
- **Verifies:** AC1
- **Action:** `handleGetGates` with a fake pool and `?gate=definition-ai`, with `deps` pointing at the temporary governance folder
- **Expected result:** Status 200, the panel contains the planted figures; with `NODE_ENV` unset the real default reader is used (not a stub) and it throws nothing
- **Edge case:** No

### T16 the existing gac-s3 and gac-s2 tests
- **Verifies:** AC4, AC9
- **Action:** Run `tests/check-gac-s3-gate-panel.js`, `tests/check-gac-s2-gates-view.js` and `node scripts/check-gate-list.js` unchanged
- **Expected result:** All pass
- **Edge case:** No

## End-to-end tests (Playwright, `tests/e2e/gac-s9a-gate-reliability.spec.js`)

Widths `[320, 767, 768, 1024]`, tolerance 2, one page built with `renderShell` and the real panel functions and served through `page.route('**/gates-fixture', ...)` with web fonts aborted (the pattern of `gac-s2-gates-view.spec.js`); elements located by `#gate-panel`, `table`, `tr`, `th`, `td` and block tag names. A made-up 200 character unbroken model name is in one row.

- **E1** (AC7, 1024): the criterion header cell and the value cells of one row have top edges within 2 pixels; the caption is above the table
- **E2** (AC7, 768 and 767): each criterion's parts are stacked, each part's top at or below the previous one's bottom, left edges within 2 pixels
- **E3** (AC7, 320): same stacking as E2
- **E4** (AC8, 1024, 768, 767): `documentElement.scrollWidth` and `body.scrollWidth` not greater than `clientWidth`
- **E5** (AC8, all four widths): at 320 only the panel container is asserted not to overflow (the existing diagrams were never asserted at 320); no `p`, `li`, `td`, `th`, `div`, `h3` inside the panel has `scrollWidth` greater than `clientWidth`
- **E6** (AC10): the panel is reachable by keyboard as before (Tab order unchanged: the number of focusable elements in the panel equals that of the gac-s3 panel) and the table has a caption

Manual **M1** is scenario 7 of the verification script.

## NFR Tests

### N1 performance
- **NFR addressed:** Performance
- **Measurement method:** T14; the unit file under 10 seconds alone
- **Pass threshold:** 200 milliseconds added with 2,000 lines
- **Tool:** Node

### N2 design tokens
- **NFR addressed:** Design system (`hasDesignSystemTrack: true`)
- **Measurement method:** `node scripts/check-design-tokens.js <file> --base origin/master` on `gates-panel.js`, `gates-evidence.js` and `gates.js`
- **Pass threshold:** Exit 0 on each; a file that does not exist is a failure, not a skip
- **Tool:** Node

---

## Out of Scope for This Test Plan

- Labelling, refreshing, the real model; the structural 768 pixel compliance (the owner's manual review).

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| The browser spec has never been run | Playwright was not run at planning time | The builder and CI run it; the first run may need small changes within its stated scope |
| Geometry depends on fonts | Layout varies by machine | Web fonts aborted; 2 pixel tolerance |
| Real results do not exist until gac-s8c | The real run is a separate step | Tests use made-up results; the page shows `Not measured` until real ones are committed |
