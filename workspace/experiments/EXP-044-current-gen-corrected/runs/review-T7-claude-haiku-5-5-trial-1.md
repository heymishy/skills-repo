# Review: ham.12 (Slack notification dispatch), Run 1

**Persistence note:** This environment has no file-write tools, so the review artefact, `pipeline-state.json` update, pipeline-timings record, and capture-log entry could not be written. Their intended content is below so it can be saved manually.

## FINDINGS

**Input limits:** The benefit-metric artefact, architecture-guardrails file, and epic artefact were not provided. Category A metric-matrix checks and Category E (guardrails) could not be fully verified. Per the run instructions I assume these passed, but I have not checked story content against them.

### HIGH

**1-H1: Parent epic, discovery, and benefit-metric references are missing (Category A)**
The story contains no reference to the parent epic (`ham-notif-epic-2`), the discovery artefact (`artefacts/2026-04-22-hamilton-payment-ops/discovery.md`), or a benefit-metric artefact.
*Action:* Add all three references to the story header.

**1-H2: No named benefit metric; "So that" describes a feature outcome (Category A)**
"So that the operations team receives immediate visibility... without polling the monitoring dashboard" describes visibility, not a metric in the benefit artefact. The benefit linkage field is absent.
*Action:* Name the metric this story moves (for example, a failure-to-acknowledgement time metric) and write a one-sentence mechanism explaining how the notification moves it.

**1-H3: AC2 implements the out-of-scope payment audit trail and depends on a non-existent story (Category B / A)**
- AC2: "the notification metadata ... is written to the audit trail per the schema defined in ham.15 (payment audit trail)."
- Discovery explicitly places the payment audit trail out of scope ("separate feature — Operations Audit Platform").
- The definition's authoritative story list states there is no ham.15 in this feature.
- The Architecture Constraints field also points to ham.15 for the audit schema.

*Action:* Rewrite AC2 to record notification delivery status in the operations log, which is discovery MVP item 3 and in scope. Remove every reference to "audit trail" and ham.15 from the story, including the Architecture Constraints field.

### MEDIUM

**1-M1: AC4 uses "should," is not measurable, and duplicates AC1 (Category C)**
"Then the notification should be delivered promptly" is unmeasurable and redundant with AC1's 5-second bound.
*Action:* Delete AC4, or replace it with a distinct, measurable behaviour (for example, a Slack-unavailable case with a defined outcome).

**1-M2: AC3 specifies implementation ("logged to stderr") (Category C)**
*Action:* Restate as an observable outcome, such as "the failure is recorded with the paymentRef and no exception is returned to the caller." Keep the stderr detail in Architecture Constraints if it matters.

**1-M3: Story out-of-scope section is missing (Categories B and D)**
*Action:* Add at least one excluded behaviour, for example: audit trail writes (Operations Audit Platform), email notification (post-MVP), and retry behaviour (ham.13).

**1-M4: Benefit linkage field is absent (Category D)**
*Action:* Resolve together with 1-H2.

### LOW

**1-L1: Complexity is not rated (Category D)**

**1-L2: Scope stability is not declared (Category D)**

**1-L3: NFR field says "None," but AC1 sets a 5-second delivery target**
*Action:* Consider recording the 5-second target as a performance NFR so it is traceable.

### Category F, G, H
N/A: no journey, skills, or journeys route files are in scope.

### Category E
Not fully evaluated: the guardrails file was not provided. The Architecture Constraints field is populated, and the injectable adapter pattern is a good fit, but the field's reference to ham.15 is covered by 1-H3.

## SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 2 | FAIL | No epic, discovery, or metric references (1-H1, 1-H2) |
| Scope integrity | 2 | FAIL | AC2 implements out-of-scope audit trail via non-existent ham.15 (1-H3); no out-of-scope section (1-M3) |
| AC quality | 3 | PASS | Four ACs in Given/When/Then format; AC1 is strong; AC3 and AC4 need rework (1-M1, 1-M2) |
| Completeness | 3 | PASS | Persona and user story present; benefit linkage, out-of-scope, complexity, and scope stability missing (1-M3, 1-M4, 1-L1, 1-L2) |

Category E: not scored (guardrails file not provided).

## VERDICT

**FAIL.** Traceability and Scope integrity both score below 3, and there are 3 HIGH findings. Resolve 1-H1 through 1-H3 before running /test-plan.

**Oldest open finding:** 1-H1. Run 1, so no diff is produced.

## Fix guidance (recommended option taken: walk through the fixes now)

1. **1-H1:** Add `Epic: ham-notif-epic-2`, `Discovery: artefacts/2026-04-22-hamilton-payment-ops/discovery.md`, and `Benefit metric: [ID from benefit artefact]` to the header.
2. **1-H2 / 1-M4:** Name the metric and write the mechanism sentence, for example: "Reduces time from payment failure to operator acknowledgement by pushing the failure to #hamilton-ops rather than requiring dashboard polling."
3. **1-H3:** Replace AC2 with: "Given a notification is dispatched, when the Slack call completes, then a delivery-status record (paymentRef, timestamp, channelId, success) is written to the operations log." Delete the ham.15 reference from the Architecture Constraints field.
4. **1-M1:** Delete AC4.
5. **1-M2:** Rewrite AC3 as: "Given the Slack webhook returns a non-2xx status, when the notifier processes the response, then the failure is recorded with the paymentRef and no exception is returned to the caller."
6. **1-M3:** Add an out-of-scope section listing audit trail (Operations Audit Platform), email notification (post-MVP), and retry (ham.13).
7. **1-L1 to 1-L3:** Rate complexity, declare scope stability, and decide whether the 5-second target becomes a performance NFR.

After these changes, re-run /review to produce Run 2 with a diff.

---

## Intended state updates (not written; save manually)

**Review artefact:** `artefacts/hamilton-payment-ops/review/ham.12-review-1.md`, containing the findings, scores, and verdict above.

**`pipeline-state.json` entry for ham.12:**
```json
{ "stage": "review", "reviewStatus": "has-findings", "highFindings": 3, "health": "red", "updatedAt": "2026-12-31" }
```

**Guardrails array:** no entries written, because the guardrails registry was not provided.

**Timing record:** `{ skill: "review", stage: "review", featureSlug: "hamilton-payment-ops", storySlug: "ham.12", startedAt: [not captured in this environment] }`

**Capture log (agent-auto):** Stories referencing out-of-feature dependencies (ham.15) and out-of-scope capabilities (payment audit trail) in an in-scope story. This pattern is worth tracking.