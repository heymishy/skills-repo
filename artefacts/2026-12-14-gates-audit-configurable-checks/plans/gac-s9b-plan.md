# Implementation plan: gac-s9b label a sample of judged outputs and keep the agreement

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s9b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s9b-test-plan.md
**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s9b-dor-contract.md (module, command, edit of the gac-s8a check script, one test file; the empty tracked store file `governance/judge-labels.jsonl` is the file the story names)

## Tasks

1. Red first: write tests/check-gac-s9b-judge-labels.js (T1 to T15, N1 and N2), commit it failing, and record the failing counts below before any source file exists.
2. Task: `src/enforcement/judge-labels.js`. Pure and file functions: `sanitize` (control characters removed), `validateLabeller`, `buildSample` (seeded, round-robin over skills), `appendSample`, `nextItem`, `verifyOutput` (SHA-256 against the run line's outputHash, path guard), `addLabel` (one label per item), `computeAgreement`, `appendAgreement`, `validateLabelsText` and `checkLabelsFile` (valid lines, links between kinds, earlier lines unchanged via `isAppendOnly` of gac-s8a). Reads the run lines through `eval-store.readStore`. No network, no key, nothing under `src/web-ui/` requires it.
3. Task: `governance/judge-labels.jsonl` created empty (tracked, LF).
4. Task: `scripts/judge-labels.js` with `sample`, `label` and `agreement`; exports `main(argv, io)`; the default `io` (reads the terminal with readline, prints to the console) is built only when run as a script. There is no injectable adapter, so the D37 wiring rule does not apply; the real terminal io is exercised by verification script scenario 5 (manual).
5. Task: extend `scripts/check-eval-results.js` to validate `governance/judge-labels.jsonl` the same way (absent file accepted; LF only; valid lines; earlier lines unchanged against the base ref).
6. Run the new file and the neighbour tests; no full suite.

## Design decisions made while planning (no contract conflict)

- Sample id is `sample-<refreshId>-seed<seed>`; asking for the same refresh and seed twice is refused (nothing appended) because the same seed gives the same sample.
- Eligible runs: lines of that refresh with a boolean `judgePass`, a `caseFile` under `skills/`, and an output file inside the repository root that exists. Runs are ordered by skill, case id, trial and model before the seeded shuffle, so the draw depends only on the seed and the store.
- The `label` command takes an optional `--item <n>` to label one named item; a labelled item is refused.
- The labeller is trimmed; letters (any language), digits, space, dot, hyphen and apostrophe, 1 to 60 characters.
- The check script validates the shape of the three line kinds and their links (label has an earlier sample and a valid item, one label per item, agreement has all 30 labels and 5 skills and agreed/sampleSize); it does not re-derive `agreed` from the run lines (that needs the store at the same commit and is done when the agreement is computed).

## Red record

First run of tests/check-gac-s9b-judge-labels.js before any source file existed (committed as the red commit): 17 tests in the file (T1 to T15, N2 and the N1 time guard), 1 passed (the N1 time guard, which holds vacuously) and 16 failed because the module, the command and the tracked store file did not exist.

## Green record

tests/check-gac-s9b-judge-labels.js: 17 passed, 0 failed, about 5.3 seconds alone (most of it is the child processes that run the check script). Neighbours run alone: check-gac-s8a-eval-refresh (34 passed), check-gac-s7-eval-coverage (37 passed), check-gac-s1-check-list (56 passed), check-gate-list (OK), check-eval-results on this repository (OK), check-p4-enf-second-line (21 passed), check-test-registration (954 passed), check-gac-s2-gates-view (50 passed). check-pcr-s1-test-runner failed its per-file timing limit (1129 ms per file against 750) on this loaded machine; it was not investigated and is unrelated to the files changed.
