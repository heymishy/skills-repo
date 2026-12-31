# Definition of Done: apk.2, API key rotation endpoint

**Verdict: INCOMPLETE ❌**

I ran this inline from the bundle. I had no file or command access, so I could not read the test plan or DoR files, run the source-issue script, or write artefacts or pipeline state. Per the skill's eval mode, nothing was saved.

**Decision taken without operator reply:** I chose INCOMPLETE over COMPLETE WITH DEVIATIONS. NFR-2 is a compliance requirement with no evidence and no RISK-ACCEPT, and the operator's own precondition ("verify logs manually before DoD") has no recorded result.

**Entry conditions:** Met. PR #231 is merged (2026-05-15). The story, DoR verdict (PROCEED), and test plan reference are present. I took the test plan's existence and pass status as given.

---

## AC coverage

| AC | Tests | Evidence tag | Status | Notes |
|----|-------|--------------|--------|-------|
| AC1 | T1, T2 | `unit` (provisional) | ✅ | Per-test results were not supplied; the "7/7 pass" claim is from the PR description, not CI output. |
| AC2 | T3, T4 | `unit` (provisional) | ✅ | Neither test name confirms the exact 429 body shape `{ error, retryAfter }`. Confirm the assertion covers it. |
| AC3 | T5, T6 | `unit` (provisional) | ✅ | Concurrency is tested at unit level only. The async lock is not exercised under real load. |

**Deviation (documentation, not behaviour):** The PR's Changes section says "atomic key swap + grace period". The Security notes say old keys are removed from the active index, which is immediate invalidation with no grace window. Immediate invalidation satisfies AC1 and AC3, since AC3 permits a 401 during the window. But the PR text contradicts itself, and the code must be checked to confirm which behaviour shipped.

## Out-of-scope check

No violations found. The PR does not mention expiry configuration, multiple active keys, notifications, or admin-forced rotation.

## Test plan coverage

- **GAP-1 (NFR-2): unmitigated.** There is no log-scrubbing test. The DoR recorded the gap as "will verify logs manually before DoD", and no evidence of that manual check was supplied. It was also never RISK-ACCEPTed in `/decisions`. This is a compliance gap (PCI DSS 3.4) and is the blocker.
- **Layout audit:** N/A. The story has no CSS-layout-dependent gaps.
- **UI-evidence gate:** N/A. No browser-observable ACs.

## NFR check

- **NFR-1 (rate limiting): met.** T7 covers it, provisionally `unit`.
- **NFR-2 (no key material in logs): not evidenced ⚠️.** To clear it, the operator must supply one of:
  1. Evidence of the manual log inspection: the log sample checked, the environment, and the date.
  2. An automated test asserting that neither the old nor the new key appears in INFO-level or higher logs.
  3. A RISK-ACCEPT in `/decisions` signed by the tech lead, naming the compliance gap.

  The merge was 7+ months ago (today is 2026-12-30), so any log check should run against current production or staging logs, not historical ones.

## Metric signal

No metric context was included in the bundle. I have not assessed or recorded any signal, since inventing one would be fabrication. The operator must supply the metric context and a measurement-ready answer for the metrics whose `contributingStories` include apk.2.

## Source issue closure

Not checked. I could not run `scripts/check-source-issue-closure.js`.

---

## Completion output

> **Definition of done: INCOMPLETE ❌**
>
> ACs satisfied: 3/3 (provisional, pending per-test results)
> Deviations: 1 (documentation contradiction on grace period)
> Test gaps: 1 (GAP-1, NFR-2, compliance, high risk, not RISK-ACCEPTed)
> Verification strength: 6 `unit` (provisional), 0 `live-verified`, 0 `production-observed`
> UI-evidence gate: N/A
>
> **Follow-up actions:**
> 1. Supply evidence for NFR-2, or RISK-ACCEPT it in `/decisions` with tech lead sign-off (@alex.chen). Story stays non-DoD-complete until this is done.
> 2. Confirm the immediate-invalidation vs grace-period behaviour in `rotate.js`, and correct the PR description or code.
> 3. Confirm the 429 response body assertion exists in T3/T4.
> 4. Supply per-test CI results for T1–T7, rather than relying on the PR's "7/7 pass" claim.
> 5. Supply the metric context and measurement-ready answer for apk.2's metrics.
> 6. Consider adding a log-scrubbing automated test so NFR-2 is not verified by hand indefinitely.

**Guardrail status (for when state writes are permitted):** NFR-1 → `met`; NFR-2 → `not-met`, `category: nfr`, evidence "no log-verification evidence; GAP-1 open".

**Pipeline state:** not updated. Eval mode forbids it, and the story should not advance to `dodStatus: "complete"` while NFR-2 is unevidenced, so `releaseReady` must stay `false`.