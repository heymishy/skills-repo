## Test Plan: Connect the refresh to a real model through a command, tested without any model or key

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8b.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e3-current-evidence.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-21

Tests are specifications written before the code; each is expected to fail until the story is built. Proposed names: `src/enforcement/eval-prompts.js`, `src/enforcement/eval-model-runner.js`, `scripts/refresh-evaluations.js`; tests in `tests/check-gac-s8b-model-runner.js` (plain Node). Run with `NODE_PATH` set to the repository's `node_modules`. Stated plainly: no test in this plan calls a real model, makes a network request or needs a real key. The transport is a made-up function; the only key is the made-up string `test-key-not-real-0001`, set in a copy of `process.env` for the command's `main()`. The file replaces `https.request`, `http.request` and `net.connect` with functions that throw, for the whole file, and asserts at the end that none was called. Under 10 seconds alone.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Requests carry the SKILL.md, input, model; judge request filled; scores and tokens returned | T1, T2, T3 | — | — | — | — | 🟢 |
| AC2 | Cases classified not runnable, with a reason, no transport call | T4, T5 | T16 | — | — | — | 🟢 |
| AC3 | A missing score is null, never 0 | T6 | — | — | — | — | 🟢 |
| AC4 | Missing key stops `--run` before any call | T7 | — | — | — | — | 🟢 |
| AC5 | No flag prints the estimate only | T8 | — | — | — | — | 🟢 |
| AC6 | The wired path gives different, correct results for different cases | — | T9 | — | — | — | 🟢 |
| AC7 | A failure stops, redacts, and resumes | T10, T11 | — | — | — | — | 🟢 |
| AC8 | The key is nowhere after a whole refresh | T12 | — | — | — | — | 🟢 |
| AC9 | Not in the web process; zero requests | T13, T14 | — | — | — | — | 🟢 |
| AC10 | Default transport throws | T15 | — | — | — | — | 🟢 |

---

## Coverage gaps

No criterion depends on browser layout. The one thing nothing here proves is that the real endpoint accepts the request: that is shown only by the real run (gac-s8c), and the test plan says so rather than implying it. The mock shape is checked by reading the sweep's own parser (T3).

---

## Test Data Strategy

**Source:** Synthetic. A temporary repository root with two skills: `alpha` (case file with an `## Operator input` section, an `EVAL.md` with a judge prompt using `{CASE_ID}`, `{CASE_CONTEXT}`, `{OUTPUT}`, `{INPUT}`), `beta` (case file without the section) and `gamma` (judge prompt with `{STORY_CONTENT}`), plus one `.json` case.
**PCI/sensitivity in scope:** No
**Availability:** Available now
**Owner:** Self-contained

The stand-in transport inspects the request body and answers `{ content: [{ type: 'text', text }], usage: { input_tokens, output_tokens } }`: a candidate call (no `EVAL`-style system prompt) returns a made-up artefact and 1,000 and 500 tokens; a judge call returns JSON with scores chosen by the case id.

---

## Unit Tests

### T1 the candidate request
- **Verifies:** AC1
- **Action:** Run the runner on case `alpha/A1` with model `m-test`
- **Expected result:** The first transport call is a POST to the messages path with header `x-api-key` equal to the made-up key and `anthropic-version`, body `model` `m-test`, `system` equal to alpha's `SKILL.md` text, one user message equal to the case's operator input
- **Edge case:** No

### T2 the judge request and the answer
- **Verifies:** AC1
- **Action:** Same run
- **Expected result:** The second call carries the filled judge prompt (no `{` placeholder left; the case id, case context and the candidate's output are inside; the operator input fills `{INPUT}` where used) and the rubric as `system`; the runner returns `scores`, `judgePass` and a `usage` list with both calls' tokens and models
- **Edge case:** No

### T3 the mock shape equals the real shape
- **Verifies:** AC1 (CLAUDE.md mock-shape rule)
- **Action:** Read `scripts/run-model-sweep.js` as text
- **Expected result:** Its Anthropic `parseResponse` still reads `parsed.content` with `.text` and `parsed.usage?.input_tokens` and `output_tokens`; the stand-in's reply uses exactly those names
- **Edge case:** No

### T4 a case with no operator input, a non-Markdown case, a judge prompt with another placeholder
- **Verifies:** AC2
- **Action:** `classify` each of `beta`, the `.json` case and `gamma`
- **Expected result:** Each is `{ runnable: false, reason }` with the reason naming what is missing (`no Operator input section`, `not a Markdown case`, `{STORY_CONTENT}`); `alpha` is runnable; the transport was not called
- **Edge case:** Yes

### T5 classification is by content, not by skill name
- **Verifies:** AC2
- **Action:** Add an `## Operator input` section to `beta`'s case and rerun `classify`
- **Expected result:** It becomes runnable; no skill name is written in the module (a search for the seven skill names in `eval-model-runner.js` and `eval-prompts.js` finds none)
- **Edge case:** Yes

### T6 missing scores
- **Verifies:** AC3
- **Action:** Judge replies: prose with no JSON; JSON whose `scores` lacks `D2`; JSON with `D1` of 0
- **Expected result:** The first gives every score null; the second gives `D2` null and the others as given; the third gives `D1` 0 (not null)
- **Edge case:** Yes

### T7 a missing key stops `--run`
- **Verifies:** AC4
- **Action:** `main(['--run'], envWithoutKey)` and with an empty string
- **Expected result:** Exit 1, the message names `ANTHROPIC_API_KEY` and says it comes from the secrets store, the transport was not called, the store is unchanged
- **Edge case:** Yes

### T8 no flag prints the estimate
- **Verifies:** AC5
- **Action:** `main([], envWithoutKey)`
- **Expected result:** Exit 0; output contains the number of runs, tokens, cost, the word estimate and the price date; transport not called; store unchanged
- **Edge case:** No

### T10 a failing call stops with a redacted message
- **Verifies:** AC7
- **Precondition:** Transport that throws an error whose text contains the made-up key on its third call
- **Action:** `main(['--run'], env)`
- **Expected result:** Exit 1; stdout and stderr name the failed run (skill, case, trial) and not the key (the key is replaced by `[redacted]`); kept run lines are in the store
- **Edge case:** Yes

### T11 resume finishes without repeating
- **Verifies:** AC7
- **Action:** `main(['--run', '--resume', id], env)` with a working transport
- **Expected result:** The transport sees only the calls not yet made (call log); the store ends with each run once and the results written
- **Edge case:** No

### T12 the key is nowhere
- **Verifies:** AC8
- **Action:** A whole stand-in refresh, then search the store, every output file, captured stdout and stderr for the made-up key
- **Expected result:** Not found anywhere; the module sources contain no key-shaped literal (a search for `sk-` followed by 10 characters finds none)
- **Edge case:** No

### T13 not in the web process
- **Verifies:** AC9
- **Action:** Search `src/web-ui/` for requires of the four new modules; search the four for requires of anything under `src/web-ui/`
- **Expected result:** None (`eval-store` is allowed in `src/web-ui/`); `src/web-ui/server.js` is byte-identical to `origin/master` (test reads `git diff` only if git is available, otherwise skips with a printed note)
- **Edge case:** No

### T14 zero requests
- **Verifies:** AC9
- **Action:** After all tests, read the counters on the replaced `https.request`, `http.request` and `net.connect`
- **Expected result:** All zero
- **Edge case:** No

### T15 the default transport throws
- **Verifies:** AC10
- **Action:** Call the runner with no `setTransport`
- **Expected result:** Throws `Adapter not wired: evalTransport`
- **Edge case:** No

## Integration Tests

### T9 the wired command gives differing, correct results
- **Verifies:** AC6
- **Action:** `main(['--run'], env)` on the temporary root with the stand-in transport answering a judge score of 0.2 for case A1 and 0.9 for case A2 (both must-fail cases of one check, three trials)
- **Expected result:** One result with detection 0.5 (3 of 6), the printed total cost equals the sum of the two models' tokens times the configured prices (worked by hand in the test), the elapsed time is printed, and a second command run with A1 and A2 swapped in the table gives the swapped figures (so the answer follows the case, not a fixed reply)
- **Edge case:** Yes

### T16 the real repository's classification
- **Verifies:** AC2
- **Action:** `classify` every case file cited by a covered rubric check in the real mapping
- **Expected result:** Runnable and not-runnable counts are printed and each not-runnable one has a reason; every reason is non-empty; no call is made. The test prints the counts but asserts only invariants (every case is classified exactly once, runnable ones have an Operator input section), so it does not fix a number the owner may change (question O3)
- **Edge case:** No

## NFR Tests

### N1 performance
- **NFR addressed:** Performance
- **Measurement method:** Time the file
- **Pass threshold:** Under 10 seconds alone
- **Tool:** Node

### N2 drift guard
- **NFR addressed:** Maintainability
- **Measurement method:** Read the sweep script as text
- **Pass threshold:** The three lines that fill the judge prompt (`.replace('{CASE_ID}'`, `.replace('{CASE_CONTEXT}'`, `.replace('{OUTPUT}'`) are still there; otherwise the test fails and says the copied helpers need a look
- **Tool:** Node

---

## Out of Scope for This Test Plan

- Anything that needs a real endpoint or key; the first real run (gac-s8c).
- Retries and rate limits.

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| The real endpoint's acceptance of the request is unproved by any test | Tests must not call a model | gac-s8c's real run; the request shape follows the sweep's working one (T3) |
| Prompt helpers are copied from the sweep | Editing the sweep was rejected | N2 drift guard |
| Which cases are runnable may change (question O3) | Owner decision | T16 asserts invariants only |
