# Implementation plan: gac-s8b the real model call and the refresh command (tested without any model or key)

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s8b-test-plan.md
**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s8b-dor-contract.md (four new files: three source files and one test file)

## Absolute rules for this build

No test and no run of mine makes a real model call or any network connection, or needs or reads a key. The command is never run with `--run` against the real transport. `ANTHROPIC_API_KEY` is never set in any process started here. The only key in any test is the made-up string `test-key-not-real-0001`.

## Tasks

1. Red first: write `tests/check-gac-s8b-model-runner.js` (T1 to T16, N1, N2), commit it failing, and record the failing counts below before any source file exists.
2. Task: `src/enforcement/eval-prompts.js`, pure helpers copied from `scripts/run-model-sweep.js` (operator input, case context, judge prompt, rubric, first balanced JSON object) plus a placeholder finder and a single-pass filler. No network, no environment.
3. Task: `src/enforcement/eval-model-runner.js`, the runner and the injectable transport only. `setTransport(fn)`; the default stub THROWS `Adapter not wired: evalTransport. Call setTransport() with a real implementation before use.` (CLAUDE.md D37 rule 1). `createModelRunner({ root, env })` returns the `preflight`, `classify` and `run` of gac-s8a's runner adapter. The key is read only from the `env` object given to it, used only for the `x-api-key` header, and redacted from every error message. `httpsTransport` (the real one, built on `https.request`) is exported here but never called by a test except through a stand-in at the `https.request` layer that opens no connection.
4. Wiring task (D37 rules 2 and 3, named separately from tasks 2 and 3): `scripts/refresh-evaluations.js`. `main(argv, env, deps)` calls `setEvalRunner(createModelRunner(...))` and `setTransport(deps.transport || httpsTransport)`; no flag prints the estimate; `--run` refreshes; `--resume <id>` continues. The wiring test (T9) runs `main()` with a stand-in transport that answers differently for two cases and asserts differing, individually correct results and a hand-worked cost; it does not just assert that a setter was called.
5. Run the new file and the neighbour tests named in the brief, alone, one at a time. No full suite.

## Design decisions made while planning (no contract conflict)

- The transport is `fn({ method, url, headers, body }) -> Promise<parsed JSON response object>`. The request `body` is an object, not a string. The stand-in returns exactly `{ content: [{ type: 'text', text }], usage: { input_tokens, output_tokens } }`, the shape the sweep's own parser reads (T3).
- The runner maps the judge's score keys (for example `d1_problem_framing`, `ip2_constraint_adherence`) to the check list's dimension ids (`D1`, `IP2`) by the leading letters and digits, upper-cased, because the engine looks scores up by that id. The expected dimensions are read from the judge prompt's own JSON schema block; a dimension that the reply omits, or gives as a non-number (for example `"N/A"`), is `null`, never 0 (AC3). If the prompt names no dimension, the reply's own keys are used.
- Prompt placeholders are filled in one pass with a function replacement (so `$` in the text is not special) and every occurrence is filled, not only the first; the sweep fills only the first occurrence of each. Line endings are turned into LF before the sections are cut, so a case file with CRLF endings works. These are the only differences from the copied sweep helpers.
- The run's error message carries the run identity: `run failed (skill <s>, case <c>, trial <n>): <message>`, redacted. The engine does not catch it, so the command prints it and the refresh id to resume.
- Candidate and judge calls use `max_tokens` 4096, as the sweep does. The system prompt is a plain string.
- `main` makes the refresh id itself (same format as the engine) so it can print the resume command when a run fails.
- Exit codes: 0 ok, 1 a failed run, a missing key or a missing price, 2 bad arguments.
- The real `httpsTransport` is exercised once, with `https.request` swapped for a fake that emits a response without opening a connection, to check its request options and its error text. The thrower is restored before the end-of-file counters are read.
- Not added to CI or `package.json` (outside the contract).

## Red record

First run of tests/check-gac-s8b-model-runner.js before any source file existed (committed as the red commit): 20 tests in the file (T1 to T16 except that T14 is combined with N1, plus N2, R1, R2 and R3 added by the builder), 3 passed and 17 failed. The 3 that pass hold with nothing built (T3 and N2 read the sweep script as text; T14 and N1 count zero network attempts and the elapsed time). The 17 failed because the modules and the script did not exist. The run made no model call and no network connection.

## Green record

tests/check-gac-s8b-model-runner.js: 20 passed, 0 failed, about 1 second alone (file timer 1019 ms). Neighbours run alone: check-gac-s8a-eval-refresh (34 passed, 4.8 s), check-gac-s7-eval-coverage (37 passed), check-gac-s1-check-list (56 passed), check-gate-list (OK, 124 entries), check-eval-results (OK), check-eval-coverage (OK), check-p4-enf-second-line (21 passed, 1 skipped), check-vdp-s2-delete-product-session-turns (12 passed). The command with no flag, run on the real repository with no key set, prints an estimate of 30 runs and about 3.39 dollars for 10 checks (68 not run): the narrower first run the owner accepted as O3. The command was never run with --run, no key was set and no network connection was made. What no test can show: that the real endpoint accepts the request (gac-s8c).

## Response size cap (reviewer MEDIUM point)

Red: after adding test S1 (an oversize response streamed through the https-layer fake must fail with a bounded, redacted error and stop reading; a body under the cap must still work), tests/check-gac-s8b-model-runner.js gave 27 passed, 1 failed of 28 (S1 failed because no cap existed). Green record is below once built. The timeout stays an idle timeout only; a total deadline would need timer control in the test and was left out.

Green: after the cap (MAX_RESPONSE_BYTES, 2 MB, request and response destroyed when exceeded, error bounded and redacted) tests/check-gac-s8b-model-runner.js gave 28 passed, 0 failed in about 1.5 s; check-gac-s8a-eval-refresh 34 passed in 5.3 s; check-gac-s1-check-list 56 passed; check-gate-list OK.
