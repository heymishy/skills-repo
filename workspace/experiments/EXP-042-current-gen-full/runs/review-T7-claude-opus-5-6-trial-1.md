# Review Report: ham.12 - Slack notification dispatch

**Story slug:** ham.12 | **Run:** 1 | **Review date:** 2026-12-31
**Feature:** 2026-04-22-hamilton-payment-ops | **Epic:** ham-notif-epic-2
**Scope:** ham.12, the only story supplied, all 8 categories (A-H). ham.11, ham.13 and ham.16 were not included and are not reviewed here.

**Assumptions:**
- This is run 1, as no previous review was supplied.
- The benefit-metric artefact, `.github/context.yml` and `architecture-guardrails.md` exist, but I haven't seen their contents. Checks that depend on them are marked "not verified".

## FINDINGS

### HIGH: blocks /test-plan

**1-H1: References a story that does not exist (ham.15)** (Categories A, C)
- Architecture Constraints: *"(see ham.15 for audit trail schema)"*
- AC2: *"per the schema defined in ham.15 (payment audit trail)"*
- **Problem:** The authoritative story list is ham.11, ham.12, ham.13 and ham.16, and it explicitly states there is no ham.15. The AC2 schema is therefore undefined, so no test can be written against it. ham.15 is also missing from the story's own Dependencies section.
- **Action:** Remove both references and define the record fields within ham.12. Do not create ham.15 to satisfy the reference (see 1-H2).

**1-H2: AC2 implements out-of-scope work** (Category B)
- AC2: *"notification metadata (paymentRef, timestamp, channelId, success) is written to the audit trail"*
- Discovery out-of-scope: *"Payment audit trail (separate feature — Operations Audit Platform, tracked separately)"*
- **Problem:** AC2 requires writing to a system that discovery excluded, and no approved scope note is present. The story also contradicts itself: Architecture Constraints names the *operations log* as the destination, while AC2 names the *audit trail*.
- **Action:** Point AC2 at the operations log, which MVP item 3 covers. Suggested wording:
  > Given a Slack dispatch attempt completes, when the result is known, then one entry containing paymentRef, timestamp, channelId and success (true/false) is written to the operations log.

**1-H3: No benefit-metric reference or metric linkage** (Categories A, D)
- *"So that the operations team receives immediate visibility of payment failures without polling the monitoring dashboard."*
- **Problem:** This describes a capability, not a named metric. The story has no benefit linkage field and no reference to the benefit-metric artefact.
- **Action:** Add the artefact reference, name the metric, and add a sentence explaining how Slack dispatch moves it. Use a metric already in the benefit-metric artefact.

### MEDIUM: fix, or acknowledge in /decisions

**1-M1: AC4 is untestable and redundant** (Category C)
- AC4: *"the notification should be delivered promptly"*
- **Problem:** It uses "should", and "promptly" has no threshold. AC1 already covers the behaviour with a 5-second limit.
- **Action:** Delete AC4. Three ACs remain, which meets the minimum.

**1-M2: AC3 leaves failure paths undefined** (Category C)
- AC3: *"the error is logged to stderr with the paymentRef and no exception propagates to the caller"*
- **Problem:** Only non-2xx responses are covered, not timeouts or network errors. The AC also doesn't say how a failure is signalled, which ham.13 (retry and backoff) is likely to need.
- **Action:** Add a separate AC for timeouts and connection errors. State the observable failure result, such as a returned failure status, and agree it with ham.13.

**1-M3: Out-of-scope section missing** (Categories B, D)
- **Problem:** The story has no out-of-scope section. That matters here because AC2 has already crossed a scope boundary.
- **Action:** Add one that excludes the payment audit trail, email notification, retry/backoff (ham.13) and critical/standard routing (ham.16).

**1-M4: NFR declaration conflicts with the story** (Category D)
- *"NFRs: None — reviewed 2026-04-25"*
- **Problem:** AC1 sets a 5-second latency target, which is a performance NFR. The story also sends payment references and failure reasons to a third party using a webhook credential, with no security or data-handling requirement.
- **Action:** Record the latency target, webhook secret handling, and which payment data may appear in Slack messages and stderr.

**1-M5: MVP item 3 has no clear owner** (Category A, feature level)
- Discovery: *"Notification delivery status tracking in the operations log"*
- **Problem:** No story title in the authoritative list covers this. AC2 comes closest but targets the wrong system.
- **Action:** Confirm ownership. My recommendation is that ham.12 records the initial dispatch result and ham.13 records retry outcomes.

### LOW

**1-L1: Complexity and scope stability not declared** (Category D)
- **Action:** Add both ratings.

**1-L2: Ambiguous timestamp** (Category C)
- AC1: *"an ISO 8601 timestamp"*
- **Problem:** This could mean the time of payment failure or the time of dispatch.
- **Action:** Specify which.

**1-L3: Parent links not recorded in the story body** (Category A)
- **Problem:** The epic and discovery links appear only in the surrounding definition document. They resolve there, so this is not a broken reference.
- **Action:** Add both to the story.

### Categories E-H

- **E, Architecture compliance:** Architecture Constraints is populated. Compliance with guardrails, anti-patterns and Active ADRs is **not verified**. The story names no ADRs, so check for applicable ones on re-run.
- **F, Journey.js fixture hygiene:** N/A - no journey.js-touching file in scope. Score: 5.
- **G, skills.js fixture hygiene:** N/A - no skills.js-touching file in scope. Score: 5.
- **H, journeys.js fixture hygiene:** N/A - no journeys.js-touching file in scope. Score: 5.

## SCORE

| Criterion | Score | Pass/Fail | Justification |
|---|---|---|---|
| Traceability | 2 | FAIL | Nonexistent story referenced twice; no metric linkage (1-H1, 1-H3) |
| Scope integrity | 2 | FAIL | AC2 implements an explicit discovery exclusion (1-H2, 1-M3) |
| AC quality | 2 | FAIL | AC2 and AC4 cannot be tested as written; AC3 is incomplete (1-H1, 1-M1, 1-M2) |
| Completeness | 2 | FAIL | Benefit linkage, out-of-scope, complexity and scope stability are absent; NFRs are contradicted (1-H3, 1-M3, 1-M4, 1-L1) |

## VERDICT

**FAIL:** all four criteria are below threshold, and three HIGH findings must be resolved before ham.12 can proceed.

> **Review FAILED ❌ — Run 1**
>
> 3 HIGH finding(s) must be resolved before /test-plan. | 5 MEDIUM | 3 LOW
>
> Oldest open finding: 1-H1 — AC2 and Architecture Constraints depend on ham.15, which does not exist

**Recommended next step:** Return ham.12 to /definition with the fixes in this order, then re-run /review:
1. Rewrite AC2 and remove both ham.15 references. This resolves 1-H1 and 1-H2.
2. Add the metric linkage (1-H3).
3. Delete AC4, extend AC3, and fill in the missing sections.

## State update: not written

**Pipeline state has not been updated.** I have no file access in this run, so neither this report nor any state has been saved. To complete the run:

1. **Report:** save to `artefacts/2026-04-22-hamilton-payment-ops/review/ham.12-review-1.md`.
2. **Story entry:** in `.github/pipeline-state.json`, set the following on ham.12, with `updatedAt` set to the time of writing. Update `workspace/state.json` to match.
   ```json
   {
     "stage": "review",
     "reviewStatus": "has-findings",
     "highFindings": 3,
     "health": "red"
   }
   ```
3. **Guardrails:** leave `guardrails[]` unchanged until Category E can be checked against the registry.
4. **Timing record:** none was captured, so don't backfill a `startedAt` value.
5. **Capture log:** add to `workspace/capture-log.md` (source: agent-auto):
   > ham.12 review 1: an AC relied on a nonexistent story (ham.15) and brought in out-of-scope audit trail work. Consider checking story IDs against the authoritative list at /definition exit. MVP item 3 also has no clear owning story.