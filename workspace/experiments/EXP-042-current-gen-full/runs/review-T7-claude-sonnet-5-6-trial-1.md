# Review: ham.12, Slack notification dispatch (Run 1)

**Date:** 2026-12-31 | **Feature:** 2026-04-22-hamilton-payment-ops | **Epic:** ham-notif-epic-2

**Scope:** ham.12 only, as it is the only story whose text was supplied. ham.11, ham.13 and ham.16 are **not reviewed**. I've treated this as Run 1.

## FINDINGS

### HIGH

**1-H1: AC2 implements an explicitly out-of-scope capability** (B)
> "is written to the audit trail per the schema defined in ham.15 (payment audit trail)"

Discovery excludes "Payment audit trail (separate feature — Operations Audit Platform)". The Architecture Constraints line "The module's audit output is written to the operations log… (see ham.15 for audit trail schema)" repeats the problem and mixes up the operations log with the audit trail.
**Action:** Replace AC2 with delivery status tracking in the operations log (MVP item 3), and remove the audit wording from the constraint. Suggested AC2:
> Given a Slack notification attempt for a failed payment, when the attempt succeeds or fails, then the operations log records paymentRef, ISO 8601 timestamp, channelId and success (true/false).

**1-H2: Reference to a story that does not exist** (A)
> "see ham.15 for audit trail schema" and "per the schema defined in ham.15"

The authoritative story list has no ham.15. AC2 therefore cannot be implemented or tested.
**Action:** Remove both references and state the log fields directly in the AC.

**1-H3: No metric linkage or upstream references** (A, D)
> "So that the operations team receives immediate visibility of payment failures without polling the monitoring dashboard."

This names no metric. There is no Benefit linkage field and no reference to the discovery or benefit-metric artefacts. The definition header's discovery link does not show what this story traces to.
**Action:** Add both references, name the metric from the benefit-metric artefact, and write a sentence explaining how this story moves it.

### MEDIUM

**1-M1: AC4 is vague and untestable** (C)
> "then the notification should be delivered promptly."

It uses "should", gives no threshold, and overlaps AC1's "within 5 seconds".
**Action:** Delete AC4. Three ACs remain, which meets the minimum.

**1-M2: No out-of-scope section** (B, D)
**Action:** Add one, for example: payment audit trail; email notification; retry and backoff (ham.13); critical and pager routing (ham.16).

**1-M3: Failed deliveries are not recorded, and MVP item 3 has no clear owner** (B)
> AC3: "the error is logged to stderr with the paymentRef"

MVP item 3 requires delivery status in the operations log. None of the other listed story titles covers it, and stderr logging does not satisfy it.
**Action:** Make ham.12 the owner, using the suggested AC2, which covers failures.

**1-M4: AC3 covers only non-2xx responses** (C)
> "Given the Slack webhook call returns a non-2xx status"

Timeouts, network errors and a throwing sender are not covered. "No exception propagates to the caller" also gives ham.13 no stated way to detect a failure and retry.
**Action:** Extend failure handling to these cases in their own AC, and define the failure result that ham.13 consumes.

**1-M5: NFRs say "None" despite evident requirements** (D)
> "NFRs: None — reviewed 2026-04-25"

AC1 sets a 5-second latency target. Handling of the webhook secret and of sensitive data in "failure reason" also needs a decision.
**Action:** Record latency, secret handling and message data restrictions, or explicitly confirm why each does not apply.

### LOW

**1-L1: Complexity and scope stability are not rated** (D)
**Action:** Add both ratings.

### Categories E to H
- **E, Architecture compliance:** **Not assessed.** The contents of `architecture-guardrails.md` were not available. The Architecture Constraints field is populated, but compliance is unverified.
- **F, G, H, fixture hygiene:** N/A. The story names no test file touching `journey.js`, `skills.js` or `journeys.js`.

## SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 2 | FAIL | Nonexistent ham.15 (1-H2) and no metric linkage (1-H3) |
| Scope integrity | 2 | FAIL | AC2 builds the excluded audit trail (1-H1) |
| AC quality | 2 | FAIL | AC2 depends on a missing schema, AC4 is untestable, AC3 is incomplete |
| Completeness | 2 | FAIL | Out of scope, benefit linkage, complexity and stability are missing |

## VERDICT

**FAIL ❌:** all four criteria are below 3, and 3 HIGH findings block `/test-plan`. Oldest open finding: **1-H1**.

My recommended next step is to fix 1-H1 to 1-H3 and the MEDIUM findings, then re-run `/review`.

## Records still to be written

I have no file tools here, so **nothing was saved and pipeline state was not updated**. No timing record was made either.

1. Save this report to `artefacts/2026-04-22-hamilton-payment-ops/review/ham.12-review-1.md`.
2. Apply these values to ham.12 in `.github/pipeline-state.json`, and mirror them in `workspace/state.json`:
```json
{ "stage": "review", "updatedAt": "2026-12-31", "reviewStatus": "has-findings", "highFindings": 3, "health": "red" }
```
3. Add to `workspace/capture-log.md`:
> (source: agent-auto) ham.12 review: definition introduced an out-of-scope audit trail dependency on a nonexistent story (ham.15). Check story cross-references and discovery exclusions during /definition.

Leave the `guardrails[]` array unchanged, since Category E was not assessed.