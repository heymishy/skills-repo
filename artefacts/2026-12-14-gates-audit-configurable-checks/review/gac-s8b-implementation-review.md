# Implementation review: gac-s8b the real model call and the refresh command

**Branch:** feature/gac-s8b (builder commits 4930c0632 test and 7a5e6ca3a feat; reviewer additions in e395bf6c5 and the commit that carries this record). **Verdict:** PASS WITH FINDINGS. No HIGH finding. One MEDIUM and three LOW findings, all in the real https transport, which no test may exercise against the real endpoint (proved only by gac-s8c). The reviewer made no real model call, no network connection and used no key (the only key in any process was the made-up test string).

## Spec and quality

- Scope matches the DoR contract: `src/enforcement/eval-prompts.js`, `src/enforcement/eval-model-runner.js`, `scripts/refresh-evaluations.js`, the new test file and the plan. Nothing under `src/web-ui/`, no CI or `package.json` change, `scripts/run-model-sweep.js` untouched (checked with `git diff origin/master...HEAD --name-only`).
- Every acceptance criterion (AC1 to AC10) has an assertion that really checks it: AC1 T1 and T2; AC2 T4 and T5; AC3 T6; AC4 T7; AC5 T8; AC6 T9 (a stand-in whose judge reply follows the case, results differ, cost equals the token arithmetic); AC7 T10 and T11; AC8 T12; AC9 T13 and T14; AC10 T15.
- (a) Key handling, read and tested. The key is read only from the environment object handed to `createModelRunner` (the runner contains no `process.env`, now asserted by V3), is used only for the `x-api-key` header and is replaced by `[redacted]` in every occurrence by `redact` (`split(key).join`). `run()` wraps every failure in a new `Error` built from the redacted message only, so no `cause` and no extra property survives (V2 prints the error whole with `util.inspect` and checks its own property names). The https transport rebuilds its errors from redacted text for a bad status, bad JSON and a connection error. The command redacts again (`show`), which also covers errors raised by the engine outside the runner (V7). Nothing writes the key: the store holds only run records.
- (b) With no `--run`, `main()` returns from the `!args.run` branch after `estimateRefresh`, which only calls `classify` (file reads); `refresh()` and the runner's `call()` are not reached, so no request can be made. The wiring installs the https transport but nothing calls it on that path. Run for real with no flag and no key: exit 0, printed the estimate only.
- (c) `--run` without a key: `refresh()` calls `preflight()` first, before any run or write; the message names `ANTHROPIC_API_KEY` and the secrets store (T7 for unset and empty; V3 for the runner alone, where `call()` also refuses).
- (d) Wiring is its own file and task; the test drives `main()` with a stand-in transport that answers differently per case (T9). The stub default throws `Adapter not wired: evalTransport` (T15).
- (e) Transport: URL is the constant `API_URL` built in `call()`; `httpsTransport` takes the URL from its argument (see L2). TLS uses the library defaults (V5 asserts no `rejectUnauthorized` or custom agent). Headers: `x-api-key`, `anthropic-version`, `content-type` plus `content-length`. A socket idle timeout of 300000 ms destroys the request (V5). Any status other than 200 is an error, so a redirect is never followed and a 3xx is not treated as success. Invalid or empty JSON is an error. There are no retries, so nothing can be charged twice by this code (V2 counts one call per failure); the engine stops at the first failed run and the kept runs stay in the store, which `--resume` skips (T10, T11, V7).
- (f) Score mapping by leading letters and digits, upper-cased, matches the dimension ids from the prompt; `N/A`, a string, a missing key and a missing reply give `null`, a real 0 stays 0 (T2, T6). `pass` is kept only when boolean (V6).
- (g) Prompt helpers: CRLF to LF first (R2), every occurrence of a placeholder filled (T2 has `{CASE_ID}` twice), substitution through a function so `$&`, `$1` and `{INPUT}` inside a value are inserted literally and never re-read (R2). The drift guard N2 reads the sweep text.
- (h) Estimate: `30 runs (3 trials each), about 724314 input tokens and 144000 output tokens, about $3.3893 at the configured prices (verified 2026-05-12). 10 checks would be run; 68 are not run.` It is labelled `ESTIMATE (nothing was run or spent)` and shows the price date. The arithmetic checks: 10 case files times 3 trials is 30 runs, and 30 times (4000 + 800) assumed output tokens is 144000, with `governance/eval-refresh-config.json` giving 4000 and 800. The owner's accepted narrower first run (discovery, definition, implementation plan only) matches the command: the 10 checks planned are those skills' (review, test plan, definition of ready and definition of done have no runnable case; T16 counts 10 runnable and 24 not runnable of 34 case files). The not-run count (68) includes every uncovered check, not only the four skills; the printed text does not name the skills, which is acceptable (gac-s8c reports the covered count).

## Findings

- M1 (MEDIUM, accepted for gac-s8c, not fixed here): `httpsTransport` has no cap on the response size (`data += chunk` is unbounded). The host is fixed and trusted, so the risk is low in practice, but a large or endless reply would be held in memory. Recommend a limit (for example 4 MB, destroy the request past it) before or in gac-s8c.
- L1 (LOW, accepted): the timeout is a socket idle timeout, not a total deadline; a server that trickles bytes can hold a run open.
- L2 (LOW, accepted): `httpsTransport` builds its request from `req.url`, so it is only as fixed as its one caller (`call()`, which uses the constant, V4). A guard that refuses any URL but the constant would be safer. Nothing else imports the transport.
- L3 (LOW, accepted): the estimate text does not list the skills it covers; the count of checks is shown.
- Builder tests had gaps, fixed by added tests V1 to V7 (below): redaction of repeated occurrences, the runner's own redaction (the command redacted a second time so the first was untested), the timeout, status handling beyond 200 and 500, invalid JSON, the path guard, resume with a different clock second, and the command's own redaction of an engine error.

## Timings (seconds, wall time alone, with Node start-up, Windows)

| File | Result | Time |
|---|---|---|
| `tests/check-gac-s8b-model-runner.js` | 27 passed (20 builder, 7 added), 0 failed | 1.3 to 1.5 (file timer 1332 ms) |
| `tests/check-gac-s8a-eval-refresh.js` | 34 passed, 0 failed | 5.5 (file timer) |
| `tests/check-gac-s7-eval-coverage.js` | 37 passed, 0 failed | not timed (a few seconds) |
| `node scripts/refresh-evaluations.js` (no flag, no key) | exit 0, estimate only | 0.2 |

## Mutations (source restored with `git checkout -- <file>` and `git status --short` checked after each; run of `tests/check-gac-s8b-model-runner.js`)

44 mutations were defined; all 44 ran. 15 survived the builder's 20 tests and are marked below; every one is now killed. The first run of M22 skipped because the command file has CRLF line endings; it was re-run with the pattern adjusted.

| # | Mutation | Result | Killed by |
|---|---|---|---|
| M1 | redaction replaces the first occurrence only | survived; killed by added | V1, V2, V5 |
| M2 | redaction is a no-op | killed | T10, T12, R3 |
| M3 | run error not redacted by the runner | survived (the command redacted again); killed by added | V2 |
| M4 | transport non-200 error not redacted | killed | R3 |
| M5 | stub default returns a reply | killed | T15 |
| M6 | preflight does not throw | killed | T7 |
| M7 | missing-key guard in `call()` removed | survived; killed by added | V3 |
| M8 | API address plain http | survived; killed by added | V4 |
| M9 | timeout removed | survived; killed by added | V5 |
| M10 | non-200 treated as success | killed | R3 |
| M11 | invalid JSON resolves as empty reply | survived; killed by added | V5 |
| M12 | one retry on error | killed | T10, T11 |
| M13 | N/A scored 0 | killed | T2, T6 |
| M14 | score ids not upper-cased | killed | T2, T6, T9 |
| M15 | placeholders filled once | killed | T2, R2 |
| M16 | replacement patterns interpreted | killed | R2 |
| M17 | CRLF left in | killed | R2 |
| M18 | resume id ignored | survived (ids matched within one second); killed by added | V7 |
| M19 | `--run` not required | killed | T8 |
| M20 | stand-in transport ignored | killed | T9 to T12, T14 |
| M21 | runner not wired | killed | T7 to T12 |
| M22 | failed run exits 0 | killed | T10 |
| M23 | bad arguments exit 1 | killed | R1 |
| M24 | command output not redacted | survived (runner redacts first); killed by added | V7 |
| M25 | resume hint dropped | killed | T10, T11 |
| M26 | empty key garbles redaction | killed | T7 |
| M27 | candidate system prompt dropped | killed | T1, T2 |
| M28 | judge uses candidate model | killed | T2 |
| M29 | string scores accepted | killed | T2 |
| M30 | path guard removed | survived; killed by added | V6 |
| M31 | input and output tokens swapped | killed | T2, T9 |
| M32 | only the first content block read | survived; killed by added | V4 |
| M33 | error carries the original as cause | survived; killed by added | V2 |
| M34 | error carries the key as a property | survived; killed by added | V2 |
| M35 | skill name check removed in `run` | survived; killed by added | V6 |
| M36 | classify skips the placeholder check | killed | T4 |
| M37 | classify skips the Markdown check | killed | T4 |
| M38 | estimate loses the word estimate | killed | T8 |
| M39 | no flag also needs the key | killed | T8 |
| M40 | first JSON runs to the last brace | killed | T2, R2 |
| M41 | judge pass kept when not boolean | survived; killed by added | V6 |
| M42 | statuses below 400 accepted | survived; killed by added | V5 |
| M43 | header name changed | killed | T1 |
| M44 | key falls back to the process environment | survived; killed by added (source must not contain `process.env`) | V3 |

No equivalent mutants remain. The added tests use only the stand-in transport and the fake at the https layer; the file still makes zero real requests (T14).

## Added tests

V1 redaction of every occurrence and position; V2 runner-level redaction, no cause, no key property, no retry; V3 no key stops before any call and no `process.env` in the runner; V4 fixed address and joined content blocks; V5 the real transport timeout, statuses (201, 204, 301, 302, 400, 401, 429, 500, 529), bad and empty JSON, redacted errors; V6 non-boolean pass and the path and skill-name guards; V7 resume keeps its refresh id and the command redacts an engine error that names the key.

## What could not be run

The real endpoint: whether the request shape, headers and model names are accepted, and the real token counts and cost, are proved only by gac-s8c. No `--run` was ever used and no network connection or key was involved in this review.
