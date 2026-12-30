# Review — Card Experience API (Run 1)

I have no file or shell access in this session, so I cannot write the per-story artefacts to `artefacts/card-experience-api/review/`, read `.github/architecture-guardrails.md`, run the journey/skills/journeys fixture-hygiene scripts, or update `pipeline-state.json` / `workspace/state.json`. The findings below are the review content; the persistence steps need to be run by someone with file access.

Scope: all six stories (S1–S6), all categories A–D plus E. F–H are N/A (no journey.js, skills.js, or journeys.js test files are referenced in the definition). Category E is evaluated against the constraints stated in the definition only, since `architecture-guardrails.md` was not provided.

---

## FINDINGS

### S1 — Card balance and credit limit endpoint

**1-H1 (Category C, AC quality):** AC1 describes fields and a status code but does not specify the failure path for a card ID that does not exist. AC2 covers cross-cardholder access (403), but a non-existent `cardId` is a separate case with no AC.
*Action:* Add an AC for a non-existent card ID (likely 404, with no card data).

**1-M1 (Category C, AC quality):** AC4 says "no log entry … at any log level contains more than the masked card number." This is a negative assertion with no defined test method, and it does not say which fields besides the card number must be excluded (e.g. balance values in logs).
*Action:* Restate as an observable outcome, or specify the logged fields that are permitted.

**1-M2 (Category A, traceability):** The benefit linkage names M2 only. The discovery's M1 (mobile card-feature adoption) is not linked, even though the endpoint is consumed by the mobile app.
*Action:* Confirm whether M1 applies and, if so, add it with a mechanism sentence.

**1-L1 (Category D, completeness):** The rate limit (60 req/min) appears under Architecture Constraints, not NFRs, and has no defined response behaviour when exceeded (e.g. 429 and a retry header).
*Action:* Move to NFRs and specify the 429 response.

### S2 — Transaction history endpoint

**2-H1 (Category C, AC quality):** AC1 requires "the last 90 days," but there is no AC for an invalid, expired, or out-of-range `cursor` value, and no AC for a card with zero transactions.
*Action:* Add ACs for an invalid cursor (400 expected) and the empty-result case.

**2-M1 (Category B, scope):** The out-of-scope section lists "transaction categorisation" and "spending analysis." These are reasonable exclusions, but the discovery does not name them, so they are story-level exclusions only. No discovery conflict exists. Recorded for traceability.
*Action:* None required; confirm the exclusions are intentional.

**2-M2 (Category C, AC quality):** Freshness NFR ("no more than 60 seconds ago") has no AC. It is an NFR with no testable acceptance condition.
*Action:* Add an AC or state the verification method.

**2-L1 (Category D, completeness):** The "Complexity" note says a "cache invalidation review" is needed, which implies a design dependency that is not recorded as a constraint or open question.
*Action:* Record the dependency or raise it as an open question.

### S3 — Card freeze and unfreeze

**3-H1 (Category C, AC quality):** The definition covers freeze and unfreeze but not the "reset PIN" action in the discovery MVP (scope item 3). Either this story is incomplete against discovery or the PIN reset is deferred without a recorded decision.
*Action:* Either add a PIN-reset story or record the deferral in the discovery and definition.

**3-H2 (Category A, traceability):** The benefit linkage cites M1, which is correct, but the mechanism sentence does not explain how a freeze action contributes to adoption. The story is valid, but the linkage is weak.
*Action:* Strengthen the mechanism sentence. (Reclassify as MEDIUM if your team does not treat this as blocking.)

**3-M1 (Category C, AC quality):** AC1 uses "within 5 seconds" as a timing requirement inside the AC, while the NFR restates it at p99. The AC and NFR are not aligned (one is an absolute bound, the other is a percentile).
*Action:* Align the AC with the NFR definition.

**3-M2 (Category B, scope):** The out-of-scope list excludes "card cancellation," but the discovery does not name it. Acceptable, but should be recorded in discovery if it is a deliberate exclusion.

**3-L1 (Category D, completeness):** AC4 requires the audit entry to contain the "requesting IP address." The audit log is also required to be synchronous before HTTP 200 (NFR). Neither addresses audit write failure (does the freeze succeed if the audit write fails?).
*Action:* Specify the failure behaviour.

### S4 — Statement generation and download

**4-H1 (Category C, AC quality):** AC3 requires a "valid PDF" from the download, but there is no AC for the case where no statement period is available (the generation AC1 has a condition for this, but no failure path is defined).
*Action:* Add an AC for the no-statement-available case.

**4-H2 (Category E, architecture):** The URL must be "bound to the requesting cardholder's session" (Architecture Constraints) but AC2 and AC3 do not test session binding. A pre-signed URL used from a different session would not be detected by any AC, so the constraint is untested.
*Action:* Add an AC verifying a URL cannot be used from a different cardholder session.

**4-M1 (Category C, AC quality):** AC2 says the URL "expires in 15 minutes." AC4 tests expiry with a 403. The expiry duration is not directly tested, only the post-expiry behaviour.
*Action:* Add a test assertion for the 15-minute window, or accept the current coverage explicitly.

**4-M2 (Category D, completeness):** The NFR states a PDF ≤ 5MB for "up to 24 months of history," but the out-of-scope section excludes historical statements beyond the current period. These are inconsistent: the size NFR assumes multi-period data that the story does not deliver.
*Action:* Reconcile the size NFR with the current-period scope.

**4-L1 (Category A, traceability):** The benefit linkage is marked "secondary" to M2 with no mechanism sentence.
*Action:* Add a mechanism sentence.

### S5 — Broker portal read access

**5-H1 (Category B, scope — discovery out-of-scope violation):** The discovery explicitly states: *"Broker portal integration: access for financial advisers and brokers to view client card data via the broker portal is a separate initiative managed by the Wealth Products team. No broker portal authentication paths or adviser-facing data views are in scope for this API."* S5 implements exactly this: a broker portal endpoint (`/v1/broker/clients/...`), adviser authentication with `role: adviser`, and adviser-facing data views. This is a direct conflict with the approved discovery scope.
*Action:* Remove S5 from this epic, or obtain a documented scope change approved by the discovery approvers (Priya Nair, Marcus Webb) before proceeding. Do not progress to /test-plan on S5 as written.

**5-H2 (Category A, traceability):** The benefit linkage is to M1 (mobile adoption), but S5 serves the adviser channel, which is not a mobile-app customer. The metric does not measure this channel, so the linkage is not valid.
*Action:* Remove or re-link; this is a consequence of 5-H1.

**5-M1 (Category E, architecture):** The adviser path introduces a separate OAuth flow. The definition does not reference the architecture guardrails for a second authentication path, and C2 as stated in discovery requires "a valid bearer token scoped to the authenticated cardholder." An adviser token is not scoped to the cardholder, which conflicts with C2.
*Action:* Resolve together with 5-H1; if S5 is retained after a scope change, C2 must be amended explicitly.

**5-M2 (Category C, AC quality):** AC3 ("all card numbers … use BIN+last-4") is a global assertion with no defined verification scope.
*Action:* Scope to specific response fields or endpoints.

### S6 — KiwiSaver balance display

**6-H1 (Category B, scope — discovery out-of-scope violation):** The discovery states: *"KiwiSaver account integration: displaying KiwiSaver balances or account summaries alongside card data is owned by the KiwiSaver product team. No KiwiSaver data fields, endpoints, or account linkage are in scope for this API phase."* S6 adds a `kiwiSaverSummary` field with `currentBalance` and `fundType` to the card balance response. This is a direct violation of that exclusion.
*Action:* Remove S6, or obtain documented scope change approval from the discovery approvers. Do not progress to /test-plan on S6 as written.

**6-H2 (Category A, traceability):** The benefit linkage cites M1 with the mechanism "increasing the utility of a single API call." That is not a mechanism connecting KiwiSaver display to card-feature adoption in the metric definition. The linkage is not supported.
*Action:* Remove or re-link; this follows from 6-H1.

**6-M1 (Category C, AC quality):** AC2 says graceful degradation returns "no error," but it does not state the response behaviour for a partial timeout versus a hard failure. The NFR (≤ 50ms added) also conflicts with a degradation path that depends on a service timeout not yet defined.
*Action:* Define the timeout value and the degradation trigger.

**6-M2 (Category D, completeness):** C1 is recorded as N/A, but the `kiwiSaverSummary` field contains no card data, so this is acceptable. However, the constraint table marks C2 as applicable while the story text says "no additional authentication required," which is correct but should be stated as a deliberate design choice.
*Action:* None required beyond confirming intent.

---

## SCORE

| Criterion | Score | Pass/Fail | Justification |
|-----------|-------|-----------|---------------|
| Traceability | 2 | FAIL | S5 and S6 benefit linkages are unsupported (5-H2, 6-H2); S3 mechanism is weak (3-H2). |
| Scope integrity | 1 | FAIL | S5 and S6 directly implement discovery out-of-scope items (5-H1, 6-H1). Blocks definition. |
| AC quality | 2 | FAIL | Missing failure-path ACs in S1, S2, S4 (1-H1, 2-H1, 4-H1); S3 omits PIN reset (3-H1). |
| Completeness | 3 | PASS | Fields populated across stories; gaps are addressable without rework of the whole set. |
| Architecture (E) | 2 | FAIL | Untested session binding in S4 (4-H2); adviser token conflicts with C2 in S5 (5-M1). |
| F / G / H | N/A | — | No fixture-touching test files in scope. |

**Verdict:** FAIL — Scope integrity (1), AC quality (2), Traceability (2), and Architecture (2) are below threshold.

---

## VERDICT

**FAIL.** Run 1 has 6 HIGH findings that block progression to /test-plan: 1-H1, 2-H1, 3-H1, 4-H1, 4-H2, 5-H1, 5-H2, 6-H1, 6-H2, and 3-H2 if reclassified. The two most serious are **5-H1 and 6-H1**: S5 and S6 implement features the approved discovery explicitly excludes. These must be removed or re-approved through a documented scope change before any other fix matters.

**Recommended next step:** Remove S5 and S6 (or obtain scope-change approval from Priya Nair and Marcus Webb), then address 1-H1, 2-H1, 3-H1, and 4-H1/4-H2, and re-run /review.

Pipeline state was not updated because file access is unavailable in this session. Each story should be recorded as `reviewStatus: "has-findings"`, `health: "red"`, with the HIGH counts above (S1: 1, S2: 1, S3: 2, S4: 2, S5: 3, S6: 2).