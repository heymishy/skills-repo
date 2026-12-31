# Definition of Done: apk.2, API key rotation endpoint

**Verdict: INCOMPLETE ❌**

I have no file or command tools in this run, so I could not read the test plan, the PR diff, the test results, `pipeline-state.json`, `decisions.md`, or `workspace/incidents.json`. This check uses only the content supplied in the request. Items marked "not checked" need a follow-up run in an environment with repo access.

**Why INCOMPLETE:** NFR-2 is a compliance requirement (PCI DSS 3.4) with no test and no evidence. The test plan records GAP-1 as HIGH RISK. The DoR said the operator would verify logs manually before DoD, but nothing in this input shows that happened. The gap was not RISK-ACCEPTed in `/decisions`, so I cannot accept it here.

---

## Story and PR

- **Story:** apk.2, API key rotation endpoint (Feature: API Key Management; Epic: Developer Platform — Security)
- **PR:** #231, merged 2026-05-15 (per the PR description)
- **ACs to check:** 3
- **Tests from plan:** 7 (T1–T7)
- **Source issue:** not checked (requires `node scripts/check-source-issue-closure.js`)

## AC coverage

| AC | Status | Evidence | Verification strength |
|----|--------|----------|----------------------|
| AC1: new key returned; old key rejected within 5s | ✅ | T1, T2 (per test plan; PR reports 7/7 pass) | unit |
| AC2: 429 after 3 rotations in 60s, no rotation | ✅ | T3, T4 | unit |
| AC3: concurrent old-key requests succeed or 401, never past 5s grace | ✅ | T5, T6 | unit |

**Notes on the evidence:**
- All ACs rest on unit-level tests and the PR's own pass claim. I have not seen the test output.
- The 5-second grace window is time-dependent. If the tests mock the clock, the real-time behaviour under load is unverified. This is a gap in evidence strength, not a failed check.
- Verification-strength tags come from the test plan. Nothing here shows live or production verification.

## Out-of-scope check

✅ No violations found. The PR touches only `rotate.js`, `rate-limiter.js`, and `rotate.test.js`. It shows no multi-key support, expiry configuration, notifications, or admin-forced rotation. This is based on the PR file list only.

## Test plan coverage

- **Implemented:** T1–T7, per the PR description.
- **Test gap (GAP-1):** NFR-2 has no test. No check verifies that key material stays out of server logs.
- **Layout audit:** N/A (no CSS-layout-dependent gaps). UI-evidence gate: N/A (no browser-observable ACs).

**Recommended option taken:** not accepted as RISK-ACCEPT. Create a follow-up to implement a log-scrubbing test before release.

## NFR check

| NFR | Status | Evidence |
|-----|--------|----------|
| NFR-1: rate limit 3 req / 60s per consumer | ✅ met | T7, unit |
| NFR-2: old key not in INFO+ logs; new key not logged at any level | ❌ not-met | No test (GAP-1). Manual log inspection not evidenced. No RISK-ACCEPT. |

**Recommended option taken:** NFR-2 recorded as not-met. It cannot be marked met on the current evidence.

## Metric signal

No metric context was supplied in this run.
- **Signal:** not-yet-measured
- **Evidence note:** rotation endpoint merged 2026-05-15; no live usage or metric data supplied in this DoD run. Operator must supply metric context to assess this.
- **Date measured:** null

The deferred-item registration for this metric has not been run (see state updates below).

---

## Completion output

> **Definition of done: INCOMPLETE ❌**
>
> ACs satisfied: 3/3 (unit-level evidence)
> Deviations: 1 (NFR-2 not evidenced)
> Test gaps: 1 (GAP-1, NFR-2 has no test, not RISK-ACCEPTed)
> Verification strength: 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: N/A
>
> **Follow-up actions:**
> 1. **Required before release:** verify no key material in server logs at INFO and above. Either add a log-scrubbing test covering NFR-2, or record a RISK-ACCEPT in `/decisions` naming an owner and an expiry date. Compliance sign-off is needed for any RISK-ACCEPT on a PCI DSS requirement. Tech lead: @alex.chen.
> 2. Re-run `/definition-of-done` after item 1 is resolved.
> 3. Operator to supply metric context, so the metric signal can be assessed.
> 4. Confirm whether the 5-second grace-period test uses real or mocked time, and record the result.
>
> Ready to run /release when all stories in this feature are DoD-complete? **Not yet, apk.2 is INCOMPLETE.**

---

## State updates: not performed

I could not write any files, so none of the following has been written. Do not treat this as a completed state update.

- **Intended `pipeline-state.json` values:** `stage: "definition-of-done"`, `dodStatus: "incomplete"`, `prStatus: "merged"`, `health: "amber"`, `releaseReady: false`, `blocker: "NFR-2 unevidenced; GAP-1 unaccepted"`. Use `node bin/skills gate-advance` with the DoD artefact path, or the equivalent, once repo access is available.
- **Guardrails (`guardrails[]`):**
  - NFR-1: `status: "met"`, `category: "nfr"`, `assessedBy: "/definition-of-done"`
  - NFR-2: `status: "not-met"`, `category: "nfr"`, `evidence: "No log-scrubbing test; GAP-1 open"`
- **Deferred-item registration for the metric:** `node scripts/register-deferral.js --hook unmeasured-benefit-metric --metric "[metric name]" --evidence "[evidence note above]" --feature api-key-mgmt --story apk.2` still needs to run. It is required because the metric is recorded as not-yet-measured.
- **Timing record:** `appendTimingRecord` still needs to run.
- **DoD artefact:** save the content above to `artefacts/api-key-mgmt/dod/apk.2-dod.md`.

**Pipeline state updated ✅ is not claimed.**