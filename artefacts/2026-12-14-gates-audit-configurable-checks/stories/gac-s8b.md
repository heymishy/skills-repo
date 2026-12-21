## Story: Connect the refresh to a real model through a command, tested without any model or key

**Story ID:** gac-s8b
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e3-current-evidence.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **run one command that shows what a refresh would cost, and, only when I say so, runs it on the real models with a key taken from my secrets store**,
So that **I can approve the spend knowing the figure, and no key is ever in a file, a log or the web process**.

## Benefit Linkage

**Metric moved:** Metric 1 (checks shown with a current evaluation); Meta Metric 2 (the cost of a full refresh)
**How:** It is the piece that turns the engine of gac-s8a into a refresh that can be run for real. Building and testing it spends nothing: every model call in its tests goes to a stand-in transport.

## Architecture Constraints

- **Re-read against what is built (2026-12-21).** The existing `scripts/run-model-sweep.js` (1,934 lines) cannot be required: it runs its `main()` on load and exports nothing. It also skips every corpus case that has no `## Operator input` section, and it fills only `{CASE_ID}`, `{CASE_CONTEXT}` and `{OUTPUT}` in a judge prompt. Checked on the 34 case files behind the 23 covered rubric checks: definition (3 files), discovery (5 of 7), implementation plan (2) and definition of done (5) have an operator input section; review (4 case files) has a `## Bundle` block instead; test plan (5) and definition of ready (6) have neither; two discovery cases are `.json` conversations. The judge prompts of review, definition of ready and definition of done also need `{STORY_CONTENT}`, `{PLANTED_DEFECT}`, `{REVIEW_REPORT}`, `{TEST_PLAN_SUMMARY}` or `{PR_DESCRIPTION}`, which no code fills from a corpus case. So this story does not claim every covered check can be refreshed. Its runner runs a case only when the case file has a `## Operator input` section and every placeholder of the skill's judge prompt is one of `{CASE_ID}`, `{CASE_CONTEXT}`, `{OUTPUT}` and `{INPUT}`; every other case is classified `{ runnable: false, reason }` with the reason in words (for example `no Operator input section` or `the judge prompt needs {STORY_CONTENT}, which no code fills`). By the placeholder test alone the skills run are discovery, definition and implementation plan; closing the rest is a later story the owner decides (question O3 in the readiness report). The real first run (gac-s8c) therefore reports how many of the 23 checks got a result; fewer than 23 is the expected outcome, not a failure.
- **Prompt assembly is copied, not shared.** The helpers that cut the operator input, the case context and the judge prompt out of the files are small and are copied from `scripts/run-model-sweep.js` into `src/enforcement/eval-prompts.js` (pure functions, no network). Copying is chosen over editing the sweep script (a governed, widely used 1,934-line file) so this story cannot break the sweeps. A drift guard test reads the sweep script as text and fails if the three lines that fill the judge prompt (`.replace('{CASE_ID}'`, `.replace('{CASE_CONTEXT}'`, `.replace('{OUTPUT}'`) change. Exporting the helpers from the sweep is a possible later clean-up.
- **The model call.** `src/enforcement/eval-model-runner.js` builds the runner of gac-s8a. It sends the Anthropic Messages request (`POST https://api.anthropic.com/v1/messages`, headers `x-api-key`, `anthropic-version: 2023-06-01`, `content-type: application/json`; body `model`, `max_tokens`, optional `system`, `messages`) through an injectable transport `setTransport(fn)`, whose default stub THROWS `Adapter not wired: evalTransport. Call setTransport() with a real implementation before use.` (CLAUDE.md D37, the injectable adapter rule). The candidate call uses the skill's `skills/<skill>/SKILL.md` as the system prompt and the case's operator input as the user message; the judge call uses the skill's `EVAL.md` judge prompt, filled, with the rubric as the system prompt, as the sweep does. The judge reply is read for its first balanced JSON object; the numbers under `scores` are the dimension scores, `pass` is `judgePass`. A reply with no JSON gives `scores` all null (counted `notScored` by the engine), never a 0. **Mock shape (CLAUDE.md mock-shape rule):** the transport stub in the tests returns exactly the shape the real endpoint returns and the sweep's own parser reads: `{ content: [{ type: 'text', text }], usage: { input_tokens, output_tokens } }`; a test reads that parser's three lines from the sweep source as text to confirm the field names have not moved.
- **Production wiring is its own task (D37 rule 3).** `scripts/refresh-evaluations.js` is the wiring module: it calls `setEvalRunner(createModelRunner(...))` and `setTransport(httpsTransport)`. The wiring test runs the script's `main()` with a stand-in transport that answers differently for two different cases and asserts that two different, individually correct results come out of the wired path (not just that a setter was called).
- **The key (product constraint 12).** The one setting is the environment variable `ANTHROPIC_API_KEY`, which the platform owner fills from their secrets store when they run the command (the command reads it at run time and never from a tracked file or from `context.yml`). `preflight()` throws `ANTHROPIC_API_KEY is not set: put the model key in that environment variable from your secrets store, then run again` when it is empty. The key is used only to build the `x-api-key` header. Every error message and log line is passed through a redaction that replaces the key value; the key is never written to the store, an output file, stdout or stderr.
- **The command.** `node scripts/refresh-evaluations.js` with no flag prints the estimate (gac-s8a) and exits 0, needing no key and calling no transport. `--run` runs the refresh and prints the summary. `--run --resume <refreshId>` continues an earlier refresh. The run stops at the first failed run (no retry), prints which run failed with its message (redacted) and exits 1; a new run with `--resume` carries on (gac-s8a AC3). Exit codes: 0 ok, 1 a failed run or a missing key or price, 2 bad arguments.
- **Not in the web process.** No file under `src/web-ui/` requires `eval-refresh.js` (the read-only `eval-store.js` is allowed), `eval-prompts.js`, `eval-model-runner.js` or `scripts/refresh-evaluations.js`, and none of them requires anything under `src/web-ui/`. `server.js` is not edited.
- **No real call in any test.** The test file replaces `https.request` with a function that throws for the whole file and asserts it was never called; the only key in it is a made-up string.
- **New files.** `src/enforcement/eval-prompts.js`, `src/enforcement/eval-model-runner.js`, `scripts/refresh-evaluations.js`, `tests/check-gac-s8b-model-runner.js`. `governance/eval-refresh-config.json` is gac-s8a's and is read here, not edited.

## Dependencies

- **Upstream:** gac-s8a
- **Downstream:** gac-s8c, gac-s9b

## Acceptance Criteria

**AC1:** Given a skill case with an operator input section and a judge prompt using only the four known placeholders, When the runner runs it through a stand-in transport, Then the candidate request carries the skill's `SKILL.md` as system prompt, the operator input as the user message and the configured model, the judge request carries the filled judge prompt, and the dimension scores, the judge's pass and each call's token counts come back as the engine expects.

**AC2:** Given a case with no operator input section, or a judge prompt that needs a placeholder other than the four, or a case file that is not Markdown, When the runner is asked about it, Then it is classified not runnable with a reason in words and the transport is not called for it.

**AC3:** Given a judge reply with no JSON, a reply with JSON but no score for a dimension, and a reply with a score of 0, When the runner returns, Then the first two give a null score for the dimension and the third gives 0 (a missing score is never turned into a 0).

**AC4:** Given `ANTHROPIC_API_KEY` is empty or missing, When the command is run with `--run`, Then it stops before any transport call, exits 1 and prints the setting name and where it should come from; and the same command with no flag still prints the estimate.

**AC5:** Given the command with no flag, When it runs, Then it prints the estimate (runs, tokens, cost, labelled an estimate and with the price date), exits 0 with no key set, appends nothing and calls no transport.

**AC6:** Given a stand-in transport and `--run`, When the command's `main()` is run, Then the wired path appends results that differ between two cases whose stand-in judge replies differ, prints the total cost and elapsed time, and the figures equal those worked out from the replies' token counts and the price table.

**AC7:** Given a transport that fails on the third call with an error text that contains the key, When the command runs, Then it stops, prints which run failed, exits 1, the key does not appear in stdout, stderr, the store or any output file, and a second `--resume` run finishes the refresh without repeating the kept runs.

**AC8:** Given the made-up key used in the tests, When a whole stand-in refresh has run, Then the key value is found nowhere in `governance/eval-results.jsonl`, in the output files, in the printed summary or in the error output.

**AC9:** Given the source files, When they are scanned, Then nothing under `src/web-ui/` requires the four new modules and none of them requires anything under `src/web-ui/`; and with `https.request` replaced by a function that throws, the whole test file makes zero requests.

**AC10:** Given the default transport with no `setTransport` call, When a model call is attempted, Then it throws `Adapter not wired: evalTransport`.

## Out of Scope

- Running the first real refresh, the cost approval and checking the price table (gac-s8c).
- Making review, test plan, definition of ready and definition of done cases runnable unattended (a later story, question O3).
- Retries, back-off, parallel calls, rate-limit handling, batch mode.
- A web screen or route; writing the key anywhere.
- Editing `scripts/run-model-sweep.js`, any rubric or any corpus case.

## NFRs

- **Performance:** The test file finishes in under 10 seconds alone (stand-in transport, no waits).
- **Security:** Key from the environment only, redacted everywhere, never stored; no call from tests; no web-process use. The repository is public: no real key, host name beyond the public API address, or tenant data in any file.
- **Accessibility:** Not applicable: command line, no screen.
- **Audit:** Failed runs are reported with their message; kept runs are in the store (gac-s8a).

## Complexity Rating

**Rating:** 2
**Scope stability:** Unstable (the runnable set may change once the owner answers O3)

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
