# Review: Card Experience API, Run 1

**Scope:** all 6 stories (S1-S6), categories A-H. I assumed this is a first run, as no earlier reviews were supplied.

**Not saved:** I have no file access here, so no review artefacts, pipeline state or timing records were written. The values to record are at the end.

## FINDINGS

### Definition level

**1-H1 | HIGH | PIN reset is in the MVP, but no story covers it**
- **Evidence:** Discovery MVP item 3 reads "freeze a card, unfreeze a card, **and reset a card PIN** via self-service". S3 covers only freeze and unfreeze, and its out-of-scope section does not mention PIN reset.
- **Action:** Add a separate PIN reset story to Epic 2, with ACs for 401, 403, audit logging and keeping the PIN out of responses and logs. If it is being deferred, get the discovery approvers to agree and record that in /decisions.

### S1: Card balance and credit limit

**1-L1 | LOW | Rate limit has no AC**
- **Evidence:** "Rate limiting: 60 requests per minute per authenticated cardholder."
- **Action:** Add an AC for the response when the limit is exceeded, e.g. HTTP 429.

**1-L2 | LOW | Out-of-scope wording conflicts with discovery**
- **Evidence:** "Credit limit increase requests... separate endpoints in a later phase." Discovery assigns these to a separate originations platform, not a later phase.
- **Action:** Reword to match discovery.

### S2: Transaction history

**1-M1 | MEDIUM | PAN masking has no AC**
- **Evidence:** The constraint says "Card identifier field uses masked format only", but AC1's field list has no card identifier and no AC tests masking in responses, logs or errors.
- **Action:** Add the masked identifier to AC1, and add a log and error masking AC equivalent to S1 AC4.

**1-L3 | LOW | Page limit and freshness have no ACs**
- **Evidence:** "maximum of 50 transactions per page" and "no more than 60 seconds ago". Last-page behaviour is also undefined.
- **Action:** Add ACs for the page cap, final page and freshness.

**1-L4 | LOW | Complexity rating contradicts its rationale**
- **Evidence:** Rated 1, but "data freshness SLA requires cache invalidation review".
- **Action:** Re-rate to 2, or explain why the review adds no uncertainty.

**1-L5 | LOW | Benefit linkage only partly matches M2**
- **Evidence:** The story cites "transaction history queries". M2 counts "card balance queries and transaction disputes".
- **Action:** State how recognising transactions reduces dispute calls.

### S3: Card freeze and unfreeze

**1-M2 | MEDIUM | No authentication or ownership ACs on a state-changing endpoint**
- **Evidence:** C2 is listed, but no AC covers a missing or invalid token (401) or another cardholder's card (403). S1 and S2 have both.
- **Action:** Add 401 and 403 ACs for both freeze and unfreeze, each asserting that card state is unchanged. The rubric makes this MEDIUM because C2 is omitted from the ACs, not contradicted. I recommend fixing it rather than accepting it in /decisions.

**1-M3 | MEDIUM | HTTP 200 may not mean the card is frozen**
- **Evidence:** AC1 "returns HTTP 200 and the card status is updated to `frozen`... within 5 seconds" allows success to be returned before the freeze takes effect. No AC covers a core banking failure or timeout.
- **Action:** Specify whether 200 means confirmed. If it does not, return a pending status. Add a failure and timeout AC.

**1-M4 | MEDIUM | C1 is missing from Architecture Constraints**
- **Evidence:** The propagation table marks C1 ✓ for S3, but the story lists only C2, idempotency and audit logging. AC4 writes "card ID (masked)" to a log, so C1 applies.
- **Action:** Add C1, and define whether "card ID" means the `cardId` token or the masked PAN.

**1-L6 | LOW | Unfreeze idempotency has no AC**
- **Evidence:** "State transitions must be idempotent", but only repeated freeze is covered (AC2).
- **Action:** Add an AC for unfreezing an already active card.

### S4: Statement generation and download

**1-M5 | MEDIUM | No authentication or ownership ACs**
- **Evidence:** C2 is listed, but no AC covers 401 or 403 on the generate or polling endpoints. AC4's 403 covers URL expiry only.
- **Action:** Add 401 and 403 ACs for both endpoints, including polling another cardholder's `jobId`.

**1-M6 | MEDIUM | Download URL security is untested and may conflict with C2**
- **Evidence:** "The URL must not be shareable — it must be bound to the requesting cardholder's session" has no AC. Pre-signed URLs normally work for anyone holding them, while C2 says no endpoint may be callable without a bearer token.
- **Action:** Decide whether the download requires a bearer token or C2 gets an approved exception. Add an AC for use of the URL outside the original session.

**1-M7 | MEDIUM | The cited metric does not count this benefit**
- **Evidence:** The linkage relies on "statement requests". M2 counts only "card balance queries and transaction disputes".
- **Action:** Have the metric owner extend M2 to statement calls, or link S4 to a metric it can move.

**1-M8 | MEDIUM | NFR contradicts the story's scope**
- **Evidence:** "PDF must be ≤ 5MB for statements up to 24 months of history" versus out-of-scope "Historical statements beyond the current period".
- **Action:** Restate the size limit for the current statement period only.

**1-M9 | MEDIUM | Job states other than success are undefined**
- **Evidence:** AC1 assumes "a statement period is available", and AC2 covers only a complete job.
- **Action:** Add ACs for no available statement, job in progress and job failed.

### S5: Broker portal read access

**1-H2 | HIGH | Story is explicitly out of scope**
- **Evidence:** The story is "As a Financial Adviser using the broker portal, I want to view a client's card balance". Discovery says "No broker portal authentication paths or adviser-facing data views are in scope for this API." There is no approved scope note.
- **Action:** Remove S5 and refer it to the Wealth Products team. Keeping it requires a discovery change approved by Priya Nair and Marcus Webb.

**1-H3 | HIGH | ACs require access that violates C2**
- **Evidence:** AC1 returns card data to "an authenticated financial adviser". C2 requires "a valid bearer token scoped to the authenticated cardholder". The propagation table still marks C2 ✓.
- **Action:** Resolved by removal. If the story is reinstated, C2 itself needs an approved amendment for delegated access.

**1-M10 | MEDIUM | Story cannot move its cited metric**
- **Evidence:** "Supports Metric M1 (channel adoption)". M1 measures customers using card controls in the mobile app, whereas S5 gives advisers read-only access.
- **Action:** Resolved by removal. Otherwise, define a suitable metric.

**1-M11 | MEDIUM | Authentication failure and audit logging have no ACs**
- **Evidence:** "every read must generate an audit log entry" is not tested, and there is no 401 AC.
- **Action:** Resolved by removal. Otherwise, add both ACs.

### S6: KiwiSaver balance display

**1-H4 | HIGH | Story is explicitly out of scope**
- **Evidence:** AC1 returns "a `kiwiSaverSummary` field containing `currentBalance` and `fundType`". Discovery says "No KiwiSaver data fields, endpoints, or account linkage are in scope for this API phase." There is no approved scope note.
- **Action:** Remove S6 and refer it to the KiwiSaver product team. Keeping it requires an approved discovery change.

**1-M12 | MEDIUM | Story cannot move its cited metric**
- **Evidence:** "Supports Metric M1 (adoption) by enriching the card API response". Displaying a KiwiSaver balance is not use of card controls.
- **Action:** Resolved by removal. Otherwise, define a suitable metric.

**1-M13 | MEDIUM | C1 is wrongly marked N/A**
- **Evidence:** S6 modifies `/v1/cards/{cardId}/balance`, which returns `cardNumberMasked`.
- **Action:** Resolved by removal. Otherwise, add C1 to the story and the table.

**1-L7 | LOW | Latency allowance is not reconciled with S1**
- **Evidence:** S6 allows up to 50ms extra on an endpoint S1 caps at 200ms p99.
- **Action:** Resolved by removal. Otherwise, state whether the 50ms sits inside the 200ms.

### Category E-H notes

- **E, architecture:** Assessed against C1, C2 and the constraints in the stories. The guardrails file was not supplied, so I assumed it exists but could not check its patterns, ADRs or registry.
- **F, G, H, fixture hygiene:** N/A, as no journey.js-, skills.js- or journeys.js-touching test file is named in scope. Each scores 5.

## SCORE

| Story | Traceability | Scope integrity | AC quality | Completeness | H / M / L | Result |
|---|---|---|---|---|---|---|
| S1 | 5 | 4 | 4 | 5 | 0 / 0 / 2 | PASS |
| S2 | 4 | 5 | 3 | 4 | 0 / 1 / 3 | PASS |
| S3 | 4 | 5 | 3 | 4 | 0 / 3 / 1 | PASS |
| S4 | 3 | 3 | 3 | 4 | 0 / 5 / 0 | PASS |
| S5 | **2** | **1** | 3 | 4 | 2 / 2 / 0 | **FAIL** |
| S6 | **2** | **1** | 4 | 4 | 1 / 2 / 1 | **FAIL** |

1-H1 is counted at definition level, not against S3.

**Justifications**
- **S1:** Clear metric link, with a scope wording mismatch and an untested rate limit.
- **S2:** Scope is clean, but masking is untested, the M2 link is loose and the complexity rating is inconsistent.
- **S3:** Scope is clean, but access control and failure behaviour lack ACs and C1 is not listed.
- **S4:** M2 excludes statement calls, the 24-month NFR contradicts scope, and access and job-state ACs are missing.
- **S5:** Traces to no MVP item or movable metric and builds an excluded capability. Its ACs are well formed but incomplete.
- **S6:** Traces to no MVP item or movable metric and builds an excluded capability. Its ACs are otherwise testable.

For S5 and S6, the lines behind the sub-3 scores are quoted in 1-H2, 1-M10, 1-H4 and 1-M12. "Scope stability: Stable" is also wrong for both.

## VERDICT

**Review FAILED ❌, Run 1: the definition omits one approved MVP capability and includes two explicitly excluded ones.**

**Totals:** 4 HIGH, 13 MEDIUM, 7 LOW.

| Item | Can it go to /test-plan? |
|---|---|
| S1 | Yes |
| S2, S3, S4 | Yes by the gate, once MEDIUMs are fixed or acknowledged in /decisions. I recommend fixing them first, especially 1-M2, 1-M3, 1-M5 and 1-M6. |
| S5, S6 | No, blocked |
| Definition as a whole | No, blocked until the PIN reset gap is resolved |

**Recommended fix order**
1. **Remove Epic 3 (1-H2, 1-H3, 1-H4).** S5 and S6 are its only stories, and account for 8 of the 20 estimated days.
2. **Add the PIN reset story (1-H1).**
3. **Fix the S2-S4 MEDIUMs,** then correct the propagation table. Its claim that "All constraints propagated to all triggering stories" is currently untrue.
4. **Re-run /review** on the changed stories and the new one.

## State to record

**Pipeline state has not been updated.** Save each story's findings to `artefacts/2026-04-02-card-experience-api/review/[story-slug]-review-1.md`, dated 2026-12-30, then set `stage: "review"` and `updatedAt` for each story, plus:

| Story | reviewStatus | highFindings | health |
|---|---|---|---|
| S1 | passed | 0 | green |
| S2 | passed | 0 | amber |
| S3 | passed | 0 | amber |
| S4 | passed | 0 | amber |
| S5 | has-findings | 2 | red |
| S6 | has-findings | 1 | red |

- **1-H1:** Record this against the feature or Epic 2, because no story entry exists to carry it.
- **Guardrails:** Leave `guardrails[]` unchanged until the registry can be read.
- **Timings:** No per-story start times were captured, so do not backfill them.
- **Capture log entry (agent-auto):** "Constraint propagation table marked ✓ without matching story constraints or ACs. Definition should check MVP items and out-of-scope items against the story list before review."