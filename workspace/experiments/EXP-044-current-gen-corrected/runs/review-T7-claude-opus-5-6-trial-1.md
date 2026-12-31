# Review Report: ham.12 (Slack notification dispatch)

**Story slug:** ham.12 | **Epic:** ham-notif-epic-2 | **Feature:** 2026-04-22-hamilton-payment-ops
**Review date:** 2026-12-31 | **Run:** 1 (no previous review supplied, so no diff)
**Scope:** ham.12, Categories A–H. ham.11, ham.13 and ham.16 are listed in the definition, but their text was not supplied, so they are not reviewed.

## FINDINGS

### HIGH: blocks /test-plan

**1-H1: Story depends on ham.15, which does not exist (Category A)**
- **Lines:**
  - Architecture Constraints: "(see ham.15 for audit trail schema)"
  - AC2: "per the schema defined in ham.15 (payment audit trail)"
- **Problem:** The definition states: "There is no ham.14, ham.15, or any other story in this feature." AC2's pass condition is therefore a schema that does not exist, so no test can be written for it. Dependencies lists only ham.11, so the reliance on ham.15 is not declared there either.
- **Action:** Remove both references. Define any required record fields in ham.12 itself. Do not create a ham.15 to satisfy the reference, because its subject is out of scope (1-H2).

**1-H2: AC2 implements functionality discovery excludes (Category B)**
- **Line:** AC2: "the notification metadata (paymentRef, timestamp, channelId, success) is written to the audit trail"
- **Problem:** Discovery out-of-scope lists "Payment audit trail (separate feature — Operations Audit Platform, tracked separately)". No approved scope note is present. The story also contradicts itself: Architecture Constraints sends this output to the "operations log", while AC2 sends it to the "audit trail".
- **Action:** Retarget AC2 to the operations log, which MVP item 3 does permit ("Notification delivery status tracking in the operations log"). Suggested wording for the author to confirm:
  > Given a Slack dispatch attempt has completed, when the result is known, then one operations log entry is recorded containing paymentRef, an ISO 8601 timestamp, channelId, and success (true or false).

  If an audit trail is really intended, it needs a scope decision from the discovery approvers.

**1-H3: No benefit-metric linkage (Category A)**
- **Line:** "So that the operations team receives immediate visibility of payment failures without polling the monitoring dashboard."
- **Problem:** This describes an outcome but names no metric. The story has no benefit linkage field and no reference to the benefit-metric artefact.
- **Action:** Add the artefact reference, the exact metric name, and a sentence explaining how dispatch moves that metric. The benefit-metric artefact was not supplied, so I can't say which metric applies.

### MEDIUM: fix, or acknowledge in /decisions

**1-M1: AC4 is untestable and duplicates AC1 (Category C)**
- **Line:** AC4: "the notification should be delivered promptly"
- **Problem:** It uses "should", and "promptly" has no threshold. AC1 already sets a measurable limit of 5 seconds.
- **Action:** Delete AC4. Three ACs remain, which still meets the minimum.

**1-M2: Out-of-scope section is missing (Category B/D)**
- **Problem:** The story names no excluded behaviour, which may have let the audit trail in unnoticed.
- **Action:** Add a section excluding at least: payment audit trail (Operations Audit Platform), retry and backoff (ham.13), routing rules and pager (ham.16), and email (post-MVP).

**1-M3: MVP item 3 has no clear owning story (Category A, definition level)**
- **Problem:** No title in the authoritative story list covers "Notification delivery status tracking in the operations log". Deleting AC2 outright could leave this MVP item undelivered.
- **Action:** Assign it explicitly. I recommend ham.12 owns the per-dispatch entry (the 1-H2 wording) and ham.13 owns retry-attempt status. Check ham.13's text first.

**1-M4: Failure handling does not define the handoff to ham.13 (Category C)**
- **Line:** AC3: "the error is logged to stderr with the paymentRef and no exception propagates to the caller"
- **Problem:** The failure is swallowed with no stated failure result, so ham.13 may have nothing to trigger a retry. AC3 also covers only a "non-2xx status", not a timeout or network error where no response arrives.
- **Action:** State the observable failure result the notifier returns or emits, and add a separate AC for timeout and connection failure.

**1-M5: "NFRs: None" is not credible as written (Category D)**
- **Line:** "NFRs: None — reviewed 2026-04-25"
- **Problem:** The field is populated, but AC1 contains a 5-second performance requirement. The story also sends payment references and failure reasons to a third party using a webhook credential. Rated MEDIUM on judgement because this is payment data.
- **Action:** Record the latency target, webhook secret handling, and which payment data may appear in Slack messages.

### LOW

**1-L1: Complexity is not rated (Category D).**
Action: add a rating.

**1-L2: Scope stability is not declared (Category D).**
Action: declare it. "Unstable" is reasonable until 1-H2 is resolved.

**1-L3: No explicit discovery reference (Category A).**
The discovery path appears in the definition header, but not in the story. Rated LOW because the link can be recovered from context.
Action: add the path to the story.

**1-L4: Production wiring has no AC (Category C).**
Architecture Constraints says the sender is "production wired in src/server.js", but no AC verifies it. Tests using an injected fake could all pass while production sends nothing.
Action: add an AC covering the wired sender at startup.

### Categories E–H

- **E, Architecture compliance:** Partially assessed. The constraints field is populated, but contains the invalid ham.15 reference (1-H1). `architecture-guardrails.md` was not supplied. I assume it exists, but could not check the story against its patterns or ADRs.
- **F, Journey.js fixture hygiene:** N/A, no journey.js-touching file in scope. Score: 5
- **G, skills.js fixture hygiene:** N/A, no skills.js-touching file in scope. Score: 5
- **H, journeys.js fixture hygiene:** N/A, no journeys.js-touching file in scope. Score: 5

## SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 2 | FAIL | Two references to non-existent ham.15; "So that..." names no metric (1-H1, 1-H3) |
| Scope integrity | 2 | FAIL | AC2 writes to the excluded "audit trail"; no out-of-scope section (1-H2, 1-M2) |
| AC quality | 2 | FAIL | AC2 relies on a missing schema; AC4 says "should be delivered promptly" (1-H1, 1-M1). AC1 is sound |
| Completeness | 2 | FAIL | Benefit linkage, out of scope, complexity and scope stability are all absent (1-H3, 1-M2, 1-L1, 1-L2) |

## VERDICT

**FAIL:** all four criteria score below 3, and three HIGH findings mean ham.12 cannot proceed to /test-plan.

---

> **Review FAILED ❌ — Run 1**
>
> 3 HIGH | 5 MEDIUM | 4 LOW
>
> 3 HIGH findings must be resolved before /test-plan.
>
> Oldest open finding: 1-H1 — story depends on ham.15, which does not exist

The skill offers a walkthrough of the HIGH findings. I took that option, and the fix guidance is included in each finding above. **Next step:** the author revises ham.12, starting with 1-H1 and 1-H2 together because the AC2 rewrite resolves most of both, then re-runs /review.

## Pipeline state: NOT updated

I have no file tools in this session, so nothing has been saved. These writes are outstanding:

**1. Report:** save to `artefacts/2026-04-22-hamilton-payment-ops/review/ham.12-review-1.md`

**2. ham.12 entry in `.github/pipeline-state.json`** (also update `workspace/state.json`):
```json
{
  "stage": "review",
  "reviewStatus": "has-findings",
  "highFindings": 3,
  "health": "red",
  "updatedAt": "[set at time of write]"
}
```

**3. `workspace/capture-log.md`** (source: agent-auto):
> ham.12 review 1: a phantom story reference (ham.15) carried an out-of-scope audit trail into an AC. Check story IDs against the authoritative list at definition time. MVP item 3 has no clear owning story.

**4. Not prepared:** the timing record, because no start time was captured, and the `guardrails[]` update, because the registry was not supplied.