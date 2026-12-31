# Review report: ham.12 (Slack notification dispatch), Run 1

**Date:** 2026-12-31 | **Epic:** ham-notif-epic-2 | **Categories:** A–H

ham.12 is the only story whose text was provided, so ham.11, ham.13 and ham.16 are not reviewed here. I treated this as a first run.

## FINDINGS

### HIGH

**1-H1: AC2 implements out-of-scope work** (Scope)
> "written to the audit trail per the schema defined in ham.15 (payment audit trail)"

Discovery excludes the payment audit trail, which is tracked separately under Operations Audit Platform. Delivery status tracking **in the operations log** is in MVP scope (item 3), and AC2 has confused the two.

**Action:** Replace AC2 with:
> Given a payment failure notification has been sent to the Slack sender, when the send succeeds or fails, then the operations log contains an entry with `paymentRef`, an ISO 8601 timestamp, the channel (`#hamilton-ops`) and the delivery status (`delivered` or `failed`).

**1-H2: References to a story that does not exist** (Traceability)
> AC2: "per the schema defined in ham.15 (payment audit trail)"
> Architecture Constraints: "(see ham.15 for audit trail schema)"

The authoritative story list has no ham.15, so AC2 depends on a schema that this feature does not define and cannot be tested. The Dependencies section also omits it.

**Action:** Remove both references. In the constraint, write "The module records delivery status in the operations log after each notification."

**1-H3: No benefit linkage or metric reference** (Traceability, Completeness)
> "So that the operations team receives immediate visibility of payment failures without polling the monitoring dashboard."

This describes a benefit but names no metric. The story has no Benefit linkage field and no reference to the discovery or benefit-metric artefacts.

**Action:** Add both references and a Benefit linkage sentence naming the metric from the benefit-metric artefact and explaining how this story moves it.

### MEDIUM

**1-M1: AC4 is untestable** (AC quality)
> "then the notification should be delivered promptly."

It uses "should", and "promptly" has no threshold. AC1 already sets a 5-second limit.

**Action:** Delete AC4.

**1-M2: No out-of-scope section** (Scope, Completeness)

**Action:** Add one, for example: "Retry and backoff (ham.13); critical/standard routing and pager delivery (ham.16); payment audit trail (Operations Audit Platform); email notification (post-MVP)."

**1-M3: AC3 gives the caller no failure signal** (AC quality)
> "the error is logged to stderr with the paymentRef and no exception propagates to the caller."

ham.13 needs to know a send failed in order to retry it. AC3 suppresses the exception and specifies no return value or event in its place.

**Action:** State what the notifier returns or emits on failure, such as `{ success: false }`.

### LOW

**1-L1: Complexity and scope stability are not rated.**
**Action:** Add both.

**1-L2: Timeouts and network errors are not covered.** AC3 only handles non-2xx responses.
**Action:** Add a separate AC for a send that times out or throws.

**1-L3: NFRs say "None" although AC1 sets a latency target.**
> "NFRs: None — reviewed 2026-04-25"

**Action:** Record the 5-second target as an NFR, and confirm how the Slack webhook secret is handled.

### Categories E–H
- **E, Architecture compliance:** Not assessed against guardrails, because the contents of `.github/architecture-guardrails.md` were not available to me. The Architecture Constraints field is populated.
- **F, G, H, Fixture hygiene:** N/A. The story names no test file that touches `journey.js`, `skills.js` or `journeys.js`.

### Outside this story: check at epic level
MVP item 3 (delivery status tracking) has no obvious owner in the titles of ham.11, ham.12, ham.13 and ham.16. The replacement AC2 would cover the first send in ham.12. Confirm that ham.13 records the outcomes of retries.

## SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 2 | FAIL | Reference to nonexistent ham.15 (1-H2) and no metric linkage (1-H3) |
| Scope integrity | 2 | FAIL | AC2 builds the excluded audit trail (1-H1) and there is no out-of-scope section (1-M2) |
| AC quality | 2 | FAIL | AC2 cannot be tested as written (1-H1, 1-H2) and AC4 has no measurable outcome (1-M1) |
| Completeness | 2 | FAIL | Benefit linkage (1-H3), out of scope (1-M2) and ratings (1-L1) are missing |

## VERDICT

**FAIL ❌:** All four criteria are below threshold, and 3 HIGH findings block `/test-plan`. There are also 3 MEDIUM and 3 LOW findings.

The oldest open finding is **1-H1** (audit trail in AC2). Fix the findings above, then re-run `/review`.

## Not yet saved

I have no file tools in this session, so **the report and pipeline state have not been written**, and no timing record was added.

- **Report path:** `artefacts/2026-04-22-hamilton-payment-ops/review/[ham.12-story-slug]-review-1.md`
- **ham.12 entry in `.github/pipeline-state.json` (and the matching `workspace/state.json` entry):** `stage: "review"`, `reviewStatus: "has-findings"`, `highFindings: 3`, `health: "red"`, `updatedAt: 2026-12-31`
- **Line for `workspace/capture-log.md` (source: agent-auto):** "ham.12 cited a nonexistent story (ham.15) and pulled the out-of-scope payment audit trail into an AC, apparently confusing it with operations-log delivery tracking."