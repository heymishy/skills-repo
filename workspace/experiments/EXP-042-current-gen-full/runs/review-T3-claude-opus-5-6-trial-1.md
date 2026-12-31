# Review: Card Experience API (Run 1, 2026-12-31)

**Scope:** S1–S6, all 8 categories, first run. No previous reviews were supplied, so there is no diff.

**Blocking /test-plan:** S5 and S6 implement work that discovery excludes. PIN reset, which is in the approved MVP, has no story.

## FINDINGS

Finding IDs restart for each story.

### Feature level

**1-H1 (HIGH): PIN reset is missing from the definition**
- Discovery MVP item 3 says: "freeze a card, unfreeze a card, **and reset a card PIN** via self-service". S3 covers only freeze and unfreeze, and no story lists PIN reset as out of scope.
- It is one of three card controls, and M1 measures card controls adoption.
- **Action:** Add a PIN reset story to Epic 2. If it is being dropped, get approval from Priya Nair and Marcus Webb and record it in /decisions. I recommend adding the story.

**1-M1 (MEDIUM): The constraint propagation summary is wrong**
- It says: "All constraints propagated to all triggering stories."
- S3 is ticked for C1, but its Architecture Constraints don't list C1.
- S6 is marked N/A for C1, but it changes the balance response, which contains `cardNumberMasked`.
- S5 is ticked for C2 but conflicts with it (S5 1-H2).
- **Action:** Correct the table after fixing the stories.

**1-L1 (LOW): Story-level references are implicit**
- Stories link to their epic, discovery and benefit metric only through headings and the document header. The coverage matrix was not included, so I could not check it.
- **Action:** Add explicit reference fields to each story and confirm the matrix is current.

### S1: Card balance and credit limit

**1-M1 (MEDIUM): Rate limit has no AC**
- "Rate limiting: 60 requests per minute per authenticated cardholder" has no defined behaviour when exceeded.
- **Action:** Add: "Given a cardholder has made 60 requests within a minute, when they send another, then the response returns HTTP 429 with no card data."

**1-M2 (MEDIUM): AC4 misses failed requests**
- AC4 begins "Given a **valid** request is processed", but C1 also covers error messages, which mostly come from failed requests.
- **Action:** Change to "Given any request is processed, whether it succeeds or fails".

### S2: Transaction history

**1-M1 (MEDIUM): PAN masking has no AC**
- C1 is listed as a constraint, but no AC tests it in responses, logs or errors. AC1's field list also omits the "card identifier field" named in the constraints.
- **Action:** Add a masking AC covering all three, and add the masked identifier to AC1 or remove it from the constraint.

**1-M2 (MEDIUM): Pagination limits and edge cases are not covered**
- The 50-per-page maximum appears only as a constraint. An invalid cursor, the last page and an empty history are undefined.
- **Action:** Add a separate AC for each.

**1-L1 (LOW): Benefit linkage does not quite match M2**
- S2 cites "transaction history queries", while M2 counts "card balance queries and transaction disputes".
- **Action:** Explain how viewing history reduces dispute calls, or have the metric owner clarify M2.

**1-L2 (LOW): Complexity looks understated**
- It is rated 1, yet the note says the freshness SLA "requires cache invalidation review".
- **Action:** Re-rate to 2, or complete the review first.

### S3: Card freeze and unfreeze

**1-M1 (MEDIUM): No AC for unauthenticated or wrong-cardholder requests**
- C2 is listed, but no AC requires a 401 or 403. S1 and S2 have both. Here the gap could let someone freeze or unfreeze another customer's card.
- **Action:** Add both ACs for both endpoints, each stating that the card status does not change. Fix this before /test-plan.

**1-M2 (MEDIUM): Core banking failure is undefined, and success timing is ambiguous**
- AC1 says the response "returns HTTP 200 and the card status is updated… within 5 seconds". It is unclear whether the 200 means frozen or merely accepted, so a customer could be told a card is frozen when it isn't.
- The audit entry must record the result before the 200 is returned, which suggests the update must finish first.
- **Action:** State that 200 is returned only after core banking confirms. Add an AC for failure or timeout.

**1-M3 (MEDIUM): C1 is missing from Architecture Constraints**
- AC4 requires a masked card ID in the audit log, but C1 is not listed.
- **Action:** Add C1, covering responses, logs and errors.

**1-L1 (LOW): Unfreezing an active card is undefined**
- The idempotency constraint covers all state transitions, but only repeat freezing has an AC.
- **Action:** Add the matching unfreeze AC.

### S4: Statement generation and download

**1-M1 (MEDIUM): No AC for unauthenticated or wrong-cardholder requests**
- This applies to both the generate and polling endpoints. Without an ownership check, a `jobId` could expose another customer's statement.
- **Action:** Add 401 and 403 ACs for both endpoints.

**1-M2 (MEDIUM): URL session binding is untested and unresolved**
- The constraint says the URL "must be bound to the requesting cardholder's session", but AC3 and AC4 test only expiry. A standard pre-signed URL works for anyone who holds it, which may also conflict with C2's bearer token rule.
- **Action:** Decide how binding is enforced, then add an AC that rejects the URL when used outside the originating session.

**1-M3 (MEDIUM): Job states are incomplete**
- AC2 covers only a completed job. Pending, failed and unknown jobs are undefined, as is the case where no statement period is available.
- **Action:** Add an AC for each.

**1-M4 (MEDIUM): An NFR contradicts the story's scope**
- The NFR says "statements up to **24 months of history**". Out-of-scope says "Historical statements beyond the current period", and discovery covers only the current period.
- **Action:** Limit the NFR to the current statement period.

**1-M5 (MEDIUM): M2 does not measure this benefit**
- The linkage relies on "statement requests", but M2 counts only balance and dispute calls.
- **Action:** Have the metric owner extend M2, or state that S4 has no measured contribution.

### S5: Broker portal read access

**1-H1 (HIGH): The whole story is out of scope**
- The story says: "As a Financial Adviser using the broker portal, I want to view a client's card balance…"
- Discovery says: "No broker portal authentication paths or adviser-facing data views are in scope for this API." The Wealth Products team owns this work.
- **Action:** Remove S5 and refer it to Wealth Products. Reinstating it would need an approved discovery change.

**1-H2 (HIGH): The authentication model conflicts with C2**
- C2 requires a "bearer token scoped to the authenticated **cardholder**". S5 uses an adviser token with `role: adviser` and a `clientConsent` scope.
- **Action:** Removing S5 resolves this. Reinstating it would also need an approved change to C2.

**1-M1 (MEDIUM): The M1 linkage does not work**
- M1 counts eligible customers using card controls in the mobile app. Read-only adviser access through another channel cannot move it.
- **Action:** Removing S5 resolves this. Otherwise, define a suitable metric.

**1-M2 (MEDIUM): Access-control and audit ACs are missing**
- There is no 401 AC, no AC for withdrawn consent, and no AC for "every read must generate an audit log entry".
- **Action:** Include these if the story moves to Wealth Products.

### S6: KiwiSaver balance display

**1-H1 (HIGH): The whole story is out of scope**
- AC1 returns "a `kiwiSaverSummary` field containing `currentBalance` and `fundType`".
- Discovery says: "No KiwiSaver data fields, endpoints, or account linkage are in scope for this API phase." The KiwiSaver product team owns this work.
- **Action:** Remove S6 and refer it to the KiwiSaver team. Reinstating it would need an approved discovery change.

**1-M1 (MEDIUM): The M1 linkage does not work**
- Adding a field to the balance response does not increase card controls use.
- **Action:** Removing S6 resolves this. Otherwise, define a suitable metric.

**1-M2 (MEDIUM): C1 is omitted**
- S6 changes a response that contains card number data, but does not list C1.
- **Action:** Removing S6 resolves this. Otherwise, add C1.

**1-L1 (LOW): Slow responses are undefined**
- AC2 covers an unavailable KiwiSaver service, but not one that exceeds the 50ms allowance.
- **Action:** If the story is reinstated, add a timeout AC.

### Categories E–H

- **E, architecture:** Checked against C1, C2 and each story's stated constraints. The guardrails file was not included, so compliance with its ADRs, patterns and registry is **not verified**.
- **F, journey.js:** N/A, no journey.js-touching file in scope. Score 5.
- **G, skills.js:** N/A, no skills.js-touching file in scope. Score 5.
- **H, journeys.js:** N/A, no journeys.js-touching file in scope. Score 5.

## SCORE

| Story | Traceability | Scope integrity | AC quality | Completeness | Result |
|---|---|---|---|---|---|
| S1 | 4 | 5 | 4 | 5 | PASS |
| S2 | 4 | 5 | 3 | 4 | PASS |
| S3 | 4 | 5 | 3 | 4 | PASS |
| S4 | 3 | 3 | 3 | 4 | PASS |
| S5 | 3 | **1** | 3 | 4 | **FAIL** |
| S6 | 3 | **1** | 4 | 4 | **FAIL** |

- **Traceability:** All stories have implicit references. S4–S6 score lower because their named metric does not measure the claimed benefit.
- **Scope integrity:** S5 and S6 are explicitly excluded by the discovery lines quoted above. S4 has the 24-month contradiction.
- **AC quality:** All stories have at least three Given/When/Then ACs. Marks were lost for missing security, failure and edge cases.
- **Completeness:** All main fields are populated. Marks were lost for constraint, complexity or NFR gaps.

## VERDICT

**Review FAILED ❌ (Run 1):** the feature has 4 HIGH findings: 1 at feature level, 2 in S5 and 1 in S6.

| Item | Can it go to /test-plan? |
|---|---|
| S1, S2 | Yes, once MEDIUM findings are fixed or acknowledged in /decisions |
| S3, S4 | Yes on the same terms, but I recommend fixing the access-control ACs first |
| S5, S6 | **No**, remove from this feature |
| PIN reset | **No**, the story does not exist yet |

**Recommended order:**
1. Remove Epic 3 (S5 and S6). This also removes 8 of the 20 estimated days.
2. Add the PIN reset story.
3. Fix the MEDIUM findings in S1–S4, starting with S3 1-M1 and S4 1-M1.
4. Correct the constraint table and re-run /review, including the new story.

## Pipeline state

**Nothing has been saved.** I have no file access in this run, so the review artefacts, `pipeline-state.json`, `workspace/state.json`, timing records and capture log still need to be written.

Values to apply, with `stage: "review"` for every story:

| Story | reviewStatus | highFindings | health |
|---|---|---|---|
| S1 | passed | 0 | amber |
| S2 | passed | 0 | amber |
| S3 | passed | 0 | amber |
| S4 | passed | 0 | amber |
| S5 | has-findings | 2 | red |
| S6 | has-findings | 1 | red |

- **PIN reset:** This finding has no story entry to hold it, so track it at feature level or it will not appear in the story counts.
- **Guardrails:** Leave `guardrails[]` unchanged until the registry has been checked.
- **Capture log entry (source: agent-auto):** "Definition added two stories that discovery excluded and dropped one MVP capability, while its constraint summary reported full propagation. Check stories against discovery scope in both directions before /review."