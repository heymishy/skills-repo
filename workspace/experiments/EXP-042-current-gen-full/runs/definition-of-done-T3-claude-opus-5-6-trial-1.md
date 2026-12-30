# Definition of Done: apk.2 API key rotation endpoint

**Verdict: ❌ INCOMPLETE, not release-ready**

NFR-2, the compliance requirement that key material must not appear in logs, has no test, no recorded manual check and no RISK-ACCEPT. The DoR let this story proceed on the promise "will verify logs manually before DoD". Nothing supplied shows that this happened.

| Field | Value |
|---|---|
| Feature / Epic | API Key Management / Developer Platform — Security |
| PR | #231, merged 2026-05-15 |
| DoD date | 2026-12-30 |
| Reviewer | @alex.chen (tech lead), 2026-05-15 |
| Oversight | Medium |

**Basis:** This assessment uses the inline artefacts only. I did not see the diff, test source, CI run or logs, so test results are as stated in the PR.

**Entry condition:** ✅ PR merged; story, test plan and DoR present.

**Source issue closure:** Not checked. The story names no source issue.

## AC coverage

| AC | Status | Evidence | Strength | Deviation or gap |
|---|---|---|---|---|
| AC1: new key issued, old key rejected within 5s | ⚠️ | T1, T2 (PR: 7/7 pass) | `unit`* | No live check that the old key is rejected across the running system. The test titles don't show that `rotatedAt` is asserted. |
| AC2: 429 on the fourth request, no rotation | ✅ | T3, T4 | `unit`* | None found. Confirm T3 asserts the `retryAfter` body and that the key is unchanged; the title only mentions the 429. |
| AC3: atomic rotation under concurrency | ⚠️ | T5, T6 | `unit`* | The PR relies on an "async lock on the key index". If that lock is in-process, it won't protect rotation across multiple instances. |

*\*The artefacts don't say whether the tests use mocks, so I used the weaker tag.*

**ACs satisfied: 1/3 fully, 2/3 awaiting live verification.** No AC is shown to have failed.

**UI-evidence gate:** N/A, as no AC describes browser-observable behaviour.

## Out-of-scope check

✅ No violations are visible in the PR description. Key expiry, multiple active keys, notifications (apk.5) and admin-forced rotation (apk.6) are all absent. The 5-second grace period is required by AC1 and AC3, so it does not count as multiple active keys.

## Test plan coverage

| Item | Result |
|---|---|
| Planned tests implemented | 7/7 (T1–T7), per the PR |
| Passing | 7/7, per the PR; no CI run link supplied |
| CSS-layout-dependent gaps | None |
| **GAP-1: NFR-2 log scrubbing** | ❌ **Open: no test, manual check or RISK-ACCEPT** |

**Decision on GAP-1:** Option 2, do not accept the gap and create a follow-up. Accepting a high-risk compliance gap needs a named human risk owner.

## NFR check

| NFR | Status | Evidence |
|---|---|---|
| NFR-1: 3 requests per 60s per consumer | ✅ Met at test level | T7 and the sliding window in `rate-limiter.js`. Confirm the counter is shared if the service runs multiple instances; otherwise the effective limit rises with instance count. |
| NFR-2: no key material in logs | ❌ **Not evidenced** | None. The PR says "All ACs and NFR-1" were verified and does not mention NFR-2. |

**NFR-2 details:**
- **Possible exposure:** The PR merged over seven months ago. If it was deployed, keys may already be in retained logs. This is unknown, not a confirmed leak.
- **Sign-off:** The tech lead's approval does not mention NFR-2, and no compliance sign-off was supplied.
- **Clause reference:** PCI DSS 3.4 concerns PAN (card numbers), not API keys. The story applies it by interpretation, so compliance should confirm the right clause. The logging requirement stands either way.

The NFR profile should not move to `Verified`.

## Metric signal

No metric context was supplied, so I have not recorded a signal. Confirm which metric apk.2 contributes to, or record that it has none.

## Deviations

1. **NFR-2 shipped unverified**, despite the DoR commitment.
2. **The DoR proceeded without a RISK-ACCEPT** for a gap marked "COMPLIANCE — HIGH RISK". Acknowledging W2 did not formally accept the risk.
3. **AC1 and AC3 lack live evidence** for system-wide key invalidation.

## Follow-up actions

| # | Action | Suggested owner | Blocks release? |
|---|---|---|---|
| 1 | Search all retained logs since deployment for old and new key values, including access logs, error traces and request/response logging. Record the scope and result without copying any keys. | Engineering + security | **Yes** |
| 2 | If keys are found, treat them as compromised: rotate them, restrict and purge the affected logs, and start the incident process. | Security | **Yes, if triggered** |
| 3 | Create a follow-up story for automated log tests. The old key must not appear at INFO or above, and the new key must not appear at any level, including DEBUG. Cover success, 429, 401 and error paths. | Engineering | **Yes** |
| 4 | Run a live check of rotation, old-key rejection after 5s and concurrent use, across instances if there is more than one. | Engineering | **Yes** |
| 5 | Confirm that the lock and rate-limit counter work across instances, and check the AC1 and AC2 assertions noted above. | Engineering | **Yes** |
| 6 | Confirm the PCI DSS clause and record compliance sign-off. | Compliance | **Yes** |
| 7 | Record the DoR process gap in `decisions.md`. | Tech lead | No |

If the business wants to release before action 3 is done, a named risk owner needs to record a RISK-ACCEPT in `decisions.md`. I recommend completing action 1 regardless.

## Completion summary

> **Definition of done: INCOMPLETE ❌**
>
> ACs satisfied: 1/3 (2 awaiting live verification)
> Deviations: 3 recorded
> Test gaps: 1 (GAP-1, NFR-2)
> Verification strength: 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: N/A — no browser-observable ACs

**Pipeline state:** Not updated and no artefact saved, as this was an inline run. When it is recorded, use `releaseReady: false`, `health: "amber"`, NFR-1 `met`, NFR-2 `not-met` and GAP-1 as the blocker. Do not set `dodStatus: "complete"` yet.

**Next step:** Do not run `/release` for this story. Start with the log search (action 1), then re-run `/definition-of-done` once the blocking actions have evidence.