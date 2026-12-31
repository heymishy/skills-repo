# Definition of Done: Classify and route failed payments (retry.1)

**Verdict: COMPLETE WITH DEVIATIONS**

**Feature:** 2026-06-13-payment-retry-processor
**PR:** #142, merged 2026-06-13
**DoD date:** 2026-12-31
**Mode:** Inline evaluation. The Step 1 confirmation was skipped, and no artefacts or pipeline state were written.

The classification logic is evidenced for every AC. However, two AC clauses have no supporting evidence: `retryCount` being set to 0 (AC1) and the manual review queue staying unchanged (AC2). The PR's "All ACs verified" claim is therefore broader than the evidence supplied.

This check used the PR description and test plan summary. I did not inspect the merged code, test assertions or CI logs.

## Entry conditions

| Condition | Status |
|---|---|
| PR merged | ✅ #142, 2026-06-13 |
| Story artefact | ✅ Inline |
| Test plan | ✅ Inline summary |
| DoR artefact | ✅ PROCEED, no warnings, Low oversight |

**Source issue closure:** N/A. The story lists no source issue.

## AC coverage

| AC | Satisfied? | Evidence | Verification strength | Deviation |
|---|---|---|---|---|
| AC1: retryable codes → `status: "retryable"`, `retryCount` 0 | ⚠️ Partial | T1 and T2 cover status for TIMEOUT and ISSUER_TEMP_UNAVAIL | `unit` | **D1:** neither the tests nor the PR mentions `retryCount` |
| AC2: permanent codes → `status: "permanent"`, stays in manual review queue unchanged | ⚠️ Partial | T3, T4 and T5 cover status for all three codes | `unit` | **D2:** nothing shows the payment's queue state after classification |
| AC3: unknown code → `status: "permanent"` and `console.warn` with the code | ✅ | T6 covers status; T7 covers the warning and its content | `unit` | None |

**Fully evidenced: 1/3. Partially evidenced: 2/3. Shown to have failed: 0/3.**

`unit` evidence is sufficient for AC3, which describes the module's own behaviour. It is not sufficient for AC2's queue clause, which concerns the state of the surrounding system.

**Decision taken:** option 1, create follow-up work. The gaps look inexpensive to check, so I don't recommend a RISK-ACCEPT.

**UI-evidence gate:** N/A. No AC describes browser-observable behaviour.

## Out-of-scope check

✅ **No violations are evident.** The PR lists only the classifier and its test file, with no sign of backoff, circuit breaker, dashboard, fraud screening or upstream error handling changes.

**Observation (O1):** the PR lists no change that calls the classifier from the payment flow. The integration may already exist or belong to retry.2, but the inputs don't say. If nothing calls it, failed payments are not yet being classified in practice.

## Test plan coverage

| Item | Result |
|---|---|
| Tests implemented | 7/7 (T1–T7) |
| Tests passing | 7/7, as reported in the PR; CI run not supplied |
| CSS-layout-dependent gaps | None, so no RISK-ACCEPT audit is needed |

⚠️ **Test plan gap:** all planned tests were implemented, but the plan summary rates AC1 and AC2 as "Full" without listing a check for `retryCount` or queue state. The gap therefore originated in the test plan and carried through DoR.

**Decision taken:** option 2, create a follow-up to implement the missing checks.

## NFR check

✅ **No NFRs defined.** The story states "None — confirmed". Confirmed not applicable at 2026-12-31.

## Metric signal

**M1: Operations team triage time (target: under 30 minutes/day)**

- **Measurement ready?** Not yet
- **Signal:** `not-yet-measured`
- **Evidence note:** The feature is not yet in production. Triage time reduction depends on retry.1 and retry.2 both being merged and the retry mechanism being live.
- **Date measured:** null
- **Baseline:** 2–3 hours/day, from the story

**Observation (O2):** M1's `contributingStories` lists only `retry.1`, although the metric context says it also depends on retry.2. As recorded, retry.2's DoD would not prompt for an M1 measurement, which is when it may first become measurable.

## Follow-up actions

| # | Action | Addresses | Suggested owner | Timing |
|---|---|---|---|---|
| 1 | Check T1 and T2 for a `retryCount === 0` assertion. Add it if missing, and fix the code if it fails. | D1 | Engineering | Before retry.2 relies on `retryCount` |
| 2 | Add an integration test showing that a permanent payment stays in the manual review queue unchanged. | D2 | Engineering | Before release |
| 3 | Confirm where the classifier is called, or that retry.2 explicitly covers the wiring. | O1 | Engineering / tech lead | Before retry.2 starts, or now if under way |
| 4 | Add `retry.2` to M1's `contributingStories`. | O2 | Product / metric owner | Before retry.2's DoD |
| 5 | Measure M1 once the full retry pipeline is live. | M1 | Payment operations | After production release |

If the checks in actions 1 and 2 already exist, cite them and update AC1 and AC2 to ✅.

## Pipeline state

**Not written, as required in eval mode.** A normal run would record:

- **Story:** `stage: "definition-of-done"`, `dodStatus: "complete"`, `prStatus: "merged"`
- **Release status:** `releaseReady: false`, `health: "amber"`, with D1 and D2 noted in `blocker`
- **Layout gaps:** `layoutGapsAtMerge: false`
- **M1:** `signal: "not-yet-measured"`, the evidence note above, and `lastMeasured: null`
- **Deferral:** an `unmeasured-benefit-metric` record for M1

## Completion summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> ACs satisfied: 1/3 fully, 2/3 partially evidenced
> Deviations: 2 recorded (D1, D2)
> Test gaps: 2 unverified AC clauses; all 7 planned tests implemented
> Verification strength: 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: N/A — no browser-observable ACs

**Next step:** do not run `/release` yet. Close actions 1–3 and take retry.2 through its own DoD first. The feature-completion trace check and playback capture were not triggered because retry.2 has not been shown to be DoD-complete.