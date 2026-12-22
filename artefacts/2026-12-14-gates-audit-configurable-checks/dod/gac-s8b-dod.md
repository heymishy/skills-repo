# Definition of Done: the real model call and the refresh command, tested without any model or key (gac-s8b)

**PR:** https://github.com/heymishy/skills-repo/pull/1231 | **Merged:** 2026-12-22 at 00:41 UTC (merge commit 5fdccf2ad)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s8b-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s8b-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

`releaseReady` is not set for this story: it was not asked for. The story adds the model-call engine pieces and the command `scripts/refresh-evaluations.js`. The deviations are: tests were added after the plan (28 built against 18 planned), the response size cap was added after the independent review's medium finding, and the real endpoint was never exercised, by design.

**What was never done, stated first.** No real model call was made, no network connection was opened and no key exists anywhere in the build or its tests: the only key is the made-up string `test-key-not-real-0001`, and every model call in the tests goes to a stand-in transport. The command was never run with `--run`. The real endpoint, its request shape, the model names and the real token counts and costs are proved only by the separate owner step gac-s8c (price check, estimate, written approval and one `--run`), which is not built.

---

## AC Coverage

Layer: every row is asserted by the plain Node story file `tests/check-gac-s8b-model-runner.js` (28 tests; none uses a real model, a network connection or a real key). The test numbers below are the independent review's own mapping (AC (Acceptance Criterion) to test).

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: a case with an operator input section and a judge prompt using only the four known placeholders, run through a stand-in transport, sends the skill's `SKILL.md` as system prompt, the operator input as user message and the configured model, then the filled judge prompt, and returns scores, the judge's pass and token counts. Passes (T1, T2). | `integration-real-code` (stand-in transport) | None |
| AC2 | ✅ | Criterion: a case with no operator input section, a judge prompt needing another placeholder, or a non-Markdown case is classified not runnable with a reason and the transport is not called. Passes (T4, T5). The real repository's classification is T16: 10 case files runnable, 24 not runnable, of the 34 behind the covered checks. | `integration-real-code` | None |
| AC3 | ✅ | Criterion: a judge reply with no JSON and a reply with no score for a dimension give null, and a real 0 stays 0. Passes (T6, with T2). | `integration-real-code` | None |
| AC4 | ✅ | Criterion: `--run` with the key empty or missing stops before any transport call, exits 1 and names `ANTHROPIC_API_KEY` and the secrets store; the command with no flag still prints the estimate. Passes (T7, for unset and empty; V3 for the runner alone). | `integration-real-code` | V3 added after the plan |
| AC5 | ✅ | Criterion: with no flag the command prints the estimate (runs, tokens, cost, the word estimate and the price date), exits 0 with no key, appends nothing and calls no transport. Passes (T8). Run for real by the reviewer with no flag and no key: exit 0 and estimate only. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: with a stand-in transport and `--run`, the command's `main()` appends results that differ between two cases whose stand-in judge replies differ, and the printed cost equals the token arithmetic. Passes (T9; the wiring is its own task and the test checks behaviour, not only that a setter ran). | `integration-real-code` | None |
| AC7 | ✅ | Criterion: a transport that fails on the third call with the key in its error text stops the run, prints which run failed, exits 1, leaves the key out of every output, and a second `--resume` run finishes without repeating kept runs. Passes (T10, T11, V7). | `integration-real-code` | V7 added after the plan |
| AC8 | ✅ | Criterion: after a whole stand-in refresh the made-up key is found nowhere in `governance/eval-results.jsonl`, the output files, the printed summary or the error output. Passes (T12, with V1, V2). | `integration-real-code` | V1, V2 added after the plan |
| AC9 | ✅ | Criterion: nothing under `src/web-ui/` requires the four new modules and none requires anything under `src/web-ui/`; with `https.request` replaced by a function that throws, the whole file makes zero requests. Passes (T13, T14). | `integration-real-code` | None |
| AC10 | ✅ | Criterion: the default transport with no `setTransport` call throws `Adapter not wired: evalTransport`. Passes (T15). | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Response size cap added after the independent review.** The review found one medium finding (M1): `httpsTransport` had no limit on the response size. The review first accepted it for gac-s8c; the pull request then fixed it in this story with a 2 MB cap (`MAX_RESPONSE_BYTES`; the request and response are destroyed past it, and the error is bounded and redacted), with its own test S1 written red first (27 passed, 1 failed, then 28 of 28).
2. **The timeout is an idle timeout, not a total deadline** (review finding L1, low, accepted). A server that trickles bytes could hold a run open. A total deadline would need timer control in the test and was left out.
3. **Other accepted low findings.** L2: `httpsTransport` builds its request from the URL it is given, so it is only as fixed as its one caller, which uses the constant (V4). L3: the printed estimate does not name the skills it covers; it gives the count of checks.
4. **Nine tests were added after the plan:** builder tests R1 to R3, and the reviewer's V1 to V7 (see Test Plan Coverage), plus S1.
5. **Not added to CI or `package.json`, by contract:** the check is not in CI.
6. **Estimate and coverage are narrower than all 78 checks, as accepted.** The command with no flag and no key prints 30 runs, about 724,000 input and 144,000 output tokens, about 3.39 dollars, covering 10 checks (68 not run). That matches the narrower first run the owner accepted (discovery, definition and implementation-plan cases only); of the 34 case files cited by covered rubric checks, 10 can run unattended and 24 cannot.

## Test Plan Coverage

**Tests from plan implemented:** 18 planned (T1 to T16, N1, N2), 28 built: the builder's 20 (T14 and N1 combined; N2 and the extra R1, R2 and R3 added), the reviewer's 7 (V1 to V7) and S1. This is the count for state `testPlan.totalTests`.
**Tests passing:** 28 / 28 alone (about 1.5 seconds). The PR body also records 34 of 34 in `tests/check-gac-s8a-eval-refresh.js`.

**Red-first:** builder file: 3 passed (all vacuous: they read text or count zero attempts) and 17 failed before any source existed. S1: 27 passed, 1 failed, then 28 of 28.
**Independent review:** PASS WITH FINDINGS. No high finding; one medium (response cap, fixed here), three low (accepted, above). The reviewer made no network call and used no key.
**Mutations:** 44 defined and all run; 15 survived the builder's 20 tests and all 44 are now killed by the 7 added tests V1 to V7. No equivalent mutants remain.
**Linux check:** WSL, node 20, branch merged with current master: gac-s8b 28, gac-s8a 34, check list 56, gate list OK.
**Full suite in a disposable clone** (this branch and gac-s18c merged with master): 970 files, 3 failed, none in this story: `check-pcr-s1-test-runner`, `check-p3.5-validate-trace` and `check-rb-s3-harness-agnostic-instructions` (known load-related timing tests).
**CI on the pull request:** all nine checks passed (Lint, typecheck, test, build; Validate traceability chain; Run assurance gate; Watermark gate; Core browser tests; Cross-tenant isolation spec; Playwright E2E smoke tests; Scenario A and Scenario B end-to-end on staging).

**Not run, and who must run it:** the real endpoint, whether the request shape, headers and model names are accepted, and the real token counts and cost. The platform owner (the engineering lead) proves these in gac-s8c, with one `--run` after a price check and written approval. The prices in `governance/eval-refresh-config.json` were last verified on 2026-05-12 and must be re-verified before that run.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Performance: test file under 10 seconds alone | ✅ | About 1.5 seconds. |
| Security: key from the environment only, redacted everywhere, no call from tests, no web-process use | ✅ | Reviewed (items a, b, c, e); T12, T13, T14, V1 to V7. The key is read only from the environment object given to the runner; the runner contains no `process.env` (V3). Real-endpoint behaviour is unproved until gac-s8c. |
| Accessibility | Not applicable | Command line, no screen. |
| Audit: failed runs reported, kept runs in the store | ✅ | T10, T11. |

## Metric Signals

No metric signal is recorded by this story. It supports Metric 1 (checks shown with a current evaluation) and Meta Metric 2 (the cost of a full refresh) only by making the estimate (about 3.39 dollars for the narrower first run) visible; the measured values come from gac-s8c.

## Follow-ups

- gac-s8c (owner step, not built): re-verify the prices (last verified 2026-05-12), review the estimate, give written approval, run `--run` once, and report how many of the covered checks got a result.
- A later story, owner decision O3: make review, test plan, definition of ready and definition of done cases runnable unattended.
