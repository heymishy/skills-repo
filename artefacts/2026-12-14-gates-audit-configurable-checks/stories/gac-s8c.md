## Story: Run the first real refresh, once, with the platform owner's approval of the cost

**Story ID:** gac-s8c
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e3-current-evidence.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **see the estimated cost, say yes to it, run one real refresh myself and keep its dated results and true cost**,
So that **the gates view has real evidence and Meta Metric 2 (the cost of a full refresh) has a measured figure**.

## Benefit Linkage

**Metric moved:** Metric 1 (checks shown with a current evaluation); Meta Metric 2 (the cost of a full refresh)
**How:** It is the only step that spends money and the only one that makes real results. It was criterion AC5 of the older story gac-s8; on 2026-12-21 the owner decided it stays a separate step the owner approves, with a cost estimate shown first, so that nothing built or tested ever calls a real model.

## Architecture Constraints

- **This is not a build.** No code, no test file, no test plan. The procedure is the verification script `verification-scripts/gac-s8c-verification.md`, run by the platform owner (a person with a model key in their secrets store), after gac-s8a and gac-s8b are merged. Nobody else, and no agent, runs `--run`.
- **The approval is recorded before the spend.** The estimate printed by `node scripts/refresh-evaluations.js` (gac-s8b) and the price table date are written into `decisions.md` with the owner's own words approving that figure (or a ceiling) before `--run` is typed. The prices in `governance/eval-refresh-config.json` are a copy of the sweep script's table last verified 2026-05-12: the owner or a person they name checks them against the provider's public price page first and, if they differ, a pull request corrects the file before the run.
- **Results go through a pull request.** `governance/eval-results.jsonl` and the output folder are governed paths (product constraint 5): the run's new lines and files are committed on a branch and merged by pull request; `node scripts/check-eval-results.js` must pass against `origin/master` as the base (no earlier line changed).
- **What is recorded at definition of done:** the refresh id, the date, how many of the 23 covered rubric checks got a result and how many were not run with their reasons, the true total cost and elapsed time against the estimate and against the older "about $15 to $20" figure, and any run that failed.
- Product constraint 12: the key is in the owner's environment for the one command only; it is not pasted into a chat, a file or a pull request.

## Dependencies

- **Upstream:** gac-s8a, gac-s8b (both merged); the owner's approval of the estimate
- **Downstream:** gac-s9a (shows real results when they exist), gac-s9b (needs a refresh's outputs to sample), gac-s13

## Acceptance Criteria

**AC1:** Given gac-s8a and gac-s8b are merged, When the platform owner runs the command with no flag, Then the estimate (runs, tokens, cost, price date) is shown and is recorded in `decisions.md` with the owner's approval of that figure before any real run.

**AC2:** Given the approval is recorded and the prices have been checked, When the platform owner runs the command once with `--run`, Then dated results, the total cost and the elapsed time are appended to the results store, and the summary lists every check not run with its reason.

**AC3:** Given the run has finished, When the results are committed, Then `node scripts/check-eval-results.js` passes against the master baseline, the change merges by pull request, and the figures named above are recorded at definition of done.

## Out of Scope

- Any code change, a second real run, a cost ceiling (decided after this run), widening the runnable cases.

## NFRs

- **Performance:** Elapsed time is recorded; no target until measured.
- **Security:** No key in any file, message or pull request.
- **Accessibility:** Not applicable.
- **Audit:** The approval, the estimate and the true cost are on record.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
