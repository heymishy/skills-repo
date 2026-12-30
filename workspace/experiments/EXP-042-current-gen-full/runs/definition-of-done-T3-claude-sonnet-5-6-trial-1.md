# Definition of Done: apk.2, API key rotation endpoint

**Verdict: INCOMPLETE ❌**
**PR:** #231, merged 2026-05-15 | **Feature:** API Key Management | **Oversight:** Medium

The functional ACs are covered by passing tests. **NFR-2, the compliance requirement that keys stay out of logs, has no evidence at all.** The story should not be marked done or released until it does.

This is an inline run, so no artefact was saved, no pipeline state was updated and no commands were run. Findings rest on the summaries you supplied, not on the diff, CI or logs.

## AC coverage

| AC | Status | Evidence | Verification strength | Deviation |
|----|--------|----------|-----------------------|-----------|
| AC1: new key returned, old key rejected within 5s | ✅ | T1, T2 passing | `unit` (assumed) | None found |
| AC2: 429 on excess rotations, no rotation occurs | ✅ | T3, T4 passing | `unit` (assumed) | None found |
| AC3: no success with a revoked key after grace period | ✅ | T5, T6 passing | `unit` (assumed) | None found |

The summaries don't say whether these tests use mocks or real code, so I've tagged them at the weaker level. Worth confirming:
- **AC1 and AC2 assertions:** check that the tests assert `rotatedAt`, the 429 body with `retryAfter`, and that the key is unchanged after a rejected request.
- **Multiple instances:** if the service runs more than one, check that the async lock, key index and rate limiter are shared between them. An in-process lock or counter would not enforce AC2, AC3 or NFR-1 across instances.

## Out-of-scope check

✅ The PR description shows no key expiry, multiple active keys, rotation notifications or admin-forced rotation.

## Test plan coverage

7 of 7 planned tests (T1–T7) are reported passing. There are no CSS-layout-dependent gaps.

⚠️ **GAP-1: there is no log scrubbing test for NFR-2.**
- The DoR warning W2 recorded "will verify logs manually before DoD". No result of that check is included.
- The gap was never RISK-ACCEPTed.
- **Choice taken: option 2, create a follow-up to implement the test.** I don't recommend accepting a compliance gap, and I have not logged a RISK-ACCEPT.

## NFR check

| NFR | Status | Evidence |
|-----|--------|----------|
| NFR-1: 3 rotations per 60s per consumer | ✅ Met | T7 passing, sliding window limiter in PR |
| NFR-2: no key material in logs | ❌ **Not evidenced** | No test, no manual inspection result, nothing in the PR security notes |

**Recorded as "not addressed".** This does not show that keys are being logged, only that nobody has demonstrated they aren't. The tech lead's PR sign-off does not mention logging and is not evidence for this.

**Check the clause reference:** PCI DSS 3.4 concerns card numbers (PAN), and applying it to API keys is the story's own interpretation. In PCI DSS v4.0 the "render PAN unreadable" requirement is numbered 3.5.1. Your compliance owner should confirm the right reference. NFR-2 applies as written either way.

## Metric signal

No metric context was supplied, so no metrics were assessed and no deferrals registered.

## Source issue closure

Not checked. No source issue was supplied.

## Follow-up actions

1. **Inspect the logs now.** Rotate a test key in staging, then search for both values:
   - The old key must not appear at INFO or above.
   - The new key must not appear at any level, including DEBUG.
   - Cover application, access, proxy and APM logs, including error paths and any request or response body logging.
2. **Check historical logs.** The PR merged over seven months ago. If it has been deployed, search the retained logs. If keys are found, restrict access, purge them, rotate the affected keys and notify your compliance owner.
3. **Add an automated test (T8)** that captures log output during successful, rate-limited and failed rotations and asserts that no key values appear.
4. **Re-run `/definition-of-done`** with the results of 1–3.

---

## Completion summary

**Definition of done: INCOMPLETE ❌**

- **ACs satisfied:** 3/3
- **AC deviations:** none found
- **NFRs:** 1/2 met
- **Test gaps:** 1 (GAP-1, compliance, high risk)
- **Verification strength:** 3 unit (assumed), 0 integration-real-code, 0 live-verified, 0 production-observed
- **UI-evidence gate:** N/A, no browser-observable ACs

**Recommended state when you record this:** `releaseReady: false`, `health: "amber"`, and leave `dodStatus` not complete. Set `blocker` to "NFR-2 log exposure unverified (GAP-1)". Mark the NFR-2 guardrail `not-met`.

**Pipeline state not updated**, and no timing record was written. `/release` is not offered while this story is incomplete.