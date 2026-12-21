## Story: Show each AI check's reliability on the gate panel, and whether people have checked the judge

**Story ID:** gac-s9a
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e3-current-evidence.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **open a gate's panel and see, for each of its AI-judged criteria, the detection rate, pass mark, number of runs, model and date, whether the result is still current, and whether the judge has been compared with people**,
So that **I can weigh the number instead of taking it on trust**.

## Benefit Linkage

**Metric moved:** Metric 3 (a person who did not build it can understand the view); Meta Metric 1 (the judge's scores can be cited)
**How:** It supplies the evidence from the store and labels its limits: old results are called old, and a judge nobody has checked is called unchecked.

## Architecture Constraints

- **Re-read against what is built (2026-12-21).** The gate panel is built (gac-s3): `buildPanel` in `src/web-ui/modules/gates-panel.js` returns `reliability: { status: 'Not measured', text }` for every gate and `renderPanel` draws it in the third column under "Measured reliability", above a list of old experiment results labelled `Old result, not current`. For an AI gate the panel's `evaluations` are the stage's rubric dimension entries of the check list (ids `rubric:<skill>:<key>`), which are exactly what the refresh produces results for (gac-s8a). The route `handleGetGates` in `src/web-ui/routes/gates.js` calls `buildPanel` and `renderPanel`; it has the seam `deps` for doubles. The existing tests `tests/check-gac-s3-gate-panel.js` and `tests/e2e/gac-s3-gate-panel.spec.js` assert `Not measured` for a gate with no evaluation, so that exact text and structure must stay when the store holds no result for any criterion of the gate. The older story gac-s9 is superseded by this story and gac-s9b.
- **Where the figures come from.** A new module `src/web-ui/modules/gates-evidence.js` reads `governance/eval-results.jsonl` and `governance/judge-labels.jsonl` through the read-only `src/enforcement/eval-store.js` (gac-s8a) and `buildPanel` takes its result as an option (`opts.evidence`, with a real default so no stub is involved). Figures are read from the files and never recomputed on page open: rates, counts and dates are shown as stored. Only the currency test (below) is worked out at read time, from the two stored hashes, and the live hashes of the case files and the skill's `EVAL.md` are computed once per process and kept (the deployed files do not change while the process runs; a test resets the cache). The files are in the deployed image (`governance/` and `skills/` are copied by the Dockerfile). Results are platform-wide evidence about the platform's own checks, not tenant data, so nothing here is scoped by tenant.
- **One row per criterion, with a status in words.** For each criterion of an AI gate the panel shows one of: `Current result` with the figures; `Old result, not current` with the figures (the gate reads uncovered because of it); `Not run yet` (the mapping covers it and no result exists); `Not run: <reason>` when the latest `refresh` line lists it in `notRun`; `Uncovered: no test case with a failing input` when `eval-coverage.json` says so (gac-s7); `Not scored: not a judge dimension` for the covered checks that are not rubric dimensions (they appear in the panel's check list, not its criteria). The figures of a result row, as stored: detection rate (as a percentage with the counts, for example `83% (5 of 6 runs)`), the share of good inputs wrongly failed, pass mark, number of runs, model, judge model, date, and the words `This is the judge's own score`. A rate that is `null` reads `no runs`.
- **Currency rule (decided 2026-12-17, decisions.md "When a test result stops counting").** After release a result counts until the model, the test cases or the rule changes, and for at most 90 days. In code: a result is current when its date is no more than 90 days before now, its `model` equals the model now configured for its skill in `governance/eval-refresh-config.json`, and its `casesHash` and `ruleHash` equal the live hashes. Anything else is `Old result, not current`. The release-day measure (results no more than 30 days old, for Metric 1) is a measure the owner takes, not a rule of the view. Only the latest result per check counts; earlier results stay in the store.
- **The gate's headline.** The panel's reliability status becomes `Measured` when at least one criterion of the gate has a current result; `Uncovered` when the gate has results but none is current; and stays exactly `Not measured` with the existing text when no criterion of the gate has any result. The status word is always text.
- **Human comparison.** When no `agreement` record in `judge-labels.jsonl` covers the refresh a result came from, every judge figure carries the words `not checked against people`. When one does, the row shows `Checked against people: agreement 80% on 30 outputs from 5 skills, labelled by <names> on <date>` and still says the figure is the judge's own score. The agreement belongs to a refresh, not a check, so the same line shows on each row of that refresh.
- **Untrusted text (MC-SEC-01, mandatory security constraint).** Every stored value shown (check names, models, labeller names, reasons, dates) is escaped with `escHtml`, is cut at 200 characters with a visible `...` and wraps inside its box; a line of a store file that is not valid JSON or has an unknown kind is skipped and counted, and the panel then shows one line `N lines of the evaluation store could not be read`. If a store file is missing or unreadable the panel shows `The evaluation results could not be read` and the gate reads `Not measured` (it never shows a figure it could not read). No prompt, output text or tenant data is read or shown (the output files are not opened).
- **Design system and layout.** Follows `artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md` including its 768px rule; `hasDesignSystemTrack: true`; server rendered through the existing `renderShellWithNav` path of the route (not changed); new CSS uses design tokens only and `node scripts/check-design-tokens.js <file> --base origin/master` is run on each changed file. The criteria are drawn as a real table (`<table>` with a `<caption>`, `<th scope="col">` and `<th scope="row">`) at widths above 768px and as stacked blocks at 768px and below (the table cells become blocks carrying their heading as text), inside the existing third column, which already becomes one column at 1099px and below. Structural compliance with the 768px rule is the owner's manual review.
- **Layout-dependent criteria are classified now (CLAUDE.md B2).** AC7 and AC8 can be verified only by a browser rendering the CSS. They are classified AUTOMATED VISUAL REGRESSION TEST: the Playwright spec `tests/e2e/gac-s9a-gate-reliability.spec.js` at widths 320, 767, 768 and 1024 pixels, geometry assertions with a 2 pixel tolerance (the approach the owner approved for gac-s10c4b, decisions 2026-12-19), following the exemplar `tests/e2e/gac-s2-gates-view.spec.js`: it renders the page body with `renderShell` and the real render functions and serves it through `page.route('**/gates-fixture', ...)`, with no server change. RISK-ACCEPT is not chosen.
- **Accessibility (MC-A11Y-01 and MC-A11Y-02).** No new interactive element; the existing panel is reached and closed as before; every status is a word; the table has a caption and header cells so a screen reader announces the criterion, the value and its label.
- **Touchpoints.** `src/web-ui/modules/gates-panel.js` (edit: `buildPanel` and `renderPanel`, the CSS), `src/web-ui/modules/gates-evidence.js` (new), `src/web-ui/routes/gates.js` (edit: pass the evidence through `deps` to `buildPanel`), `tests/check-gac-s9a-gate-reliability.js` (new), `tests/e2e/gac-s9a-gate-reliability.spec.js` (new). `server.js` and `playwright.config.js` are not changed, and `governance/check-list.json` cites no line of the edited files at the time of writing (so `node scripts/check-gate-list.js` is a DoR check).

## Dependencies

- **Upstream:** gac-s8a (store, fingerprints, config), gac-s3 (merged); the label record shape of gac-s9b (shown from a made-up file in tests, so gac-s9b need not be merged first)
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given a gate whose criterion has a current result in the store, When its panel is opened, Then the row shows detection rate with its counts, the share of good inputs wrongly failed, pass mark, run count, model, judge model and date, as stored.

**AC2:** Given no agreement record covers the result's refresh, When the judge figure is shown, Then it carries the words `not checked against people`; and given an agreement record, Then the row shows the agreement, sample size, number of skills, labeller names and date and still says the figure is the judge's own score.

**AC3:** Given a result older than 90 days, or one whose model, case hash or rubric hash differs from now, When the panel is opened, Then the row reads `Old result, not current` with its figures and the gate's status reads `Uncovered` when no criterion of the gate has a current result; and a result that is current on all four tests reads `Current result` and the gate reads `Measured`.

**AC4:** Given criteria with no result, Then each reads exactly one of `Not run yet`, `Not run: <reason>` (from the latest refresh line) or `Uncovered: no test case with a failing input`; and given a gate with no result for any criterion, or an empty store, Then its reliability still reads `Not measured` with the existing text and the existing gac-s3 tests pass unchanged.

**AC5:** Given a missing store, a store with lines that are not valid or have an unknown kind, and a store whose lines hold markup in a model name, a check name or a labeller name, When the panel is opened, Then the status is 200, a missing store reads `The evaluation results could not be read` with the gate `Not measured`, bad lines are skipped and counted in one line, and the markup appears as escaped text with long values cut and wrapped.

**AC6:** Given the page is opened, When it is rendered, Then no model is called, no refresh is run, no output file is opened, the rates shown equal the stored ones (a store with a rate that disagrees with its own counts shows the stored rate), and opening the panel adds under 200 milliseconds in a test with 2,000 stored lines.

**AC7:** Given the panel with a result row at 1024 pixels, When it is rendered, Then the evaluation table is a table with its caption and the criterion name, the value and its label sit in one row; at 768, 767 and 320 pixels each criterion is a stacked block whose parts are one above the other with equal left edges within 2 pixels.

**AC8:** Given the panel at 320, 767, 768 and 1024 pixels with a 200 character unbroken model name, When it is rendered, Then neither `documentElement.scrollWidth` nor `body.scrollWidth` exceeds the width at 1024, 768 and 767, the panel's own container does not at 320, and no block level element (`p`, `li`, `td`, `th`, `div`, `h3`) inside the panel has `scrollWidth` greater than `clientWidth`.

**AC9:** Given a gate that is a rule gate, When its panel is opened, Then it is unchanged from before (no evaluation table, the existing `Not measured` text), and the old experiment list is unchanged for AI gates and still labelled `Old result, not current`.

**AC10:** Given the table markup, When it is read, Then it has a caption, column headers with `scope="col"`, a row header for each criterion, every status is a word, and no status is shown by colour alone.

## Out of Scope

- A labelling screen or any way to enter labels (gac-s9b is a command; a screen is owner question O1).
- Choosing how to show run-to-run variation beyond run counts; changing the judge model.
- Running or scheduling a refresh from the page; showing output text.
- Showing results anywhere other than the gate panel (the diagram, the list, gac-s5's status view).
- The release-day 30 day measure.

## NFRs

- **Performance:** Figures are read from the store, never computed on page open (only the stored-hash comparison is); under 200 milliseconds added with 2,000 lines.
- **Security:** Escaped text, bounded lengths, no tenant data, no output text, no network, no model call.
- **Accessibility:** Table with caption and headers; status words, never colour alone; readable by a screen reader.
- **Audit:** Display only; what is shown is what is stored, with its date and model.

## Complexity Rating

**Rating:** 2
**Scope stability:** Unstable (the wording of the statuses may change once real results exist)

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
