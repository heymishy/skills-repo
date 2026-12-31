# Definition of Done: apk.2, API key rotation endpoint

**Verdict: INCOMPLETE ❌**

The three ACs are covered by passing tests, but **NFR-2, a compliance requirement that key material must not appear in logs, has no evidence and no risk acceptance.** Do not treat this story as release-ready.

| Field | Value |
|---|---|
| Feature / Epic | API Key Management / Developer Platform: Security |
| PR | #231, merged 2026-05-15 |
| DoR | PROCEED, with W2 acknowledged (GAP-1) |
| Reviewer | @alex.chen, 2026-05-15 |
| Assessed | 2026-12-31 |

## AC coverage

| AC | Status | Evidence | Verification strength | Notes |
|---|---|---|---|---|
| AC1: rotation returns new key, old key rejected within 5s | ✅ | T1, T2 | `unit` | The summary doesn't show that `rotatedAt` is asserted. |
| AC2: excess requests get 429 and no rotation | ✅ | T3, T4 | `unit` | The summary doesn't show assertions for the response body or for "no rotation occurs". |
| AC3: no revoked key succeeds after the grace period | ✅ | T5, T6 | `unit` | See the deployment note below. |

- **Verification level:** the PR doesn't say whether the tests run against real code or mocks, so I tagged them `unit`. Nothing shows a live check.
- **Deployment note:** the PR uses an async lock and a sliding-window rate limiter. If either is held in process memory and the service runs on more than one instance, AC2, AC3 and NFR-1 may not hold in production. The inputs don't say which applies, so confirm it.

**Deviations from ACs:** none identified from the supplied material.

## Out-of-scope check

The PR description shows no key expiry, multiple active keys, notifications or admin-forced rotation. This is based on the description, not the diff.

## Test plan coverage

- T1–T7 are reported as passing (7/7). CI status was not independently confirmed.
- **GAP-1 (compliance, high risk):** there is no log scrubbing test for NFR-2.
- **CSS-layout-dependent gaps:** none.

**Decision on GAP-1:** option 2, create a follow-up to implement the test. I don't recommend RISK-ACCEPT, because nobody yet knows whether keys are being logged.

## NFR check

| NFR | Status | Evidence |
|---|---|---|
| NFR-1: 3 requests per 60s per consumer | Met | T7 (subject to the deployment note) |
| NFR-2: no key material in logs | **Not met (not evidenced)** | None |

At DoR, W2 recorded "will verify logs manually before DoD". **No result of that check has been supplied.** Acknowledging the warning is not a RISK-ACCEPT, and neither the passing tests nor the tech lead sign-off shows what gets logged.

**Response taken:** "not addressed, I'll log it".

The PR merged more than seven months ago. If it has been deployed, any logging of keys may have been happening since then.

## Metric signal

No metric context was supplied, so no signal was assessed or recorded.

## Source issue closure

Not checked, as I can't run commands here.

## Follow-up actions

1. **Inspect logs now.** Check application logs, access and proxy logs, and error or APM traces from staging and production. Cover successful rotation, 429 responses and error paths. Look in particular for `Authorization` headers and logged response bodies containing `newKey`.
2. **If key material is found,** treat it as a security incident: stop the logging, restrict or purge the affected logs, rotate the exposed keys and notify the compliance owner.
3. **Add an automated test** that captures log output and asserts that new keys appear at no level and old keys do not appear at INFO or above.
4. **Record the outcome** in `decisions.md`, then re-run `/definition-of-done`.
5. **Confirm the compliance mapping.** PCI DSS 3.4 concerns card numbers (PAN), and the story applies it to API keys by interpretation. NFR-2 still applies as written.
6. **Confirm the deployment model** for the lock and rate limiter.

## Summary

> **Definition of done: INCOMPLETE**
>
> - **ACs satisfied:** 3/3
> - **AC deviations:** none
> - **Test gaps:** 1 (NFR-2)
> - **NFRs met:** 1/2
> - **Verification strength:** 3 unit, 0 integration-real-code, 0 live-verified, 0 production-observed
> - **UI-evidence gate:** N/A (no browser-observable ACs)

**Release:** hold `/release` until NFR-2 is evidenced, or an accountable owner explicitly accepts the risk after the log inspection.

This was an eval-mode run, so no artefact was saved and neither pipeline state nor timing records were updated.