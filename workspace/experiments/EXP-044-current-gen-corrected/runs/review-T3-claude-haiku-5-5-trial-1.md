# Review: Card Experience API, Run 1

**Scope:** Stories S1–S6 across Epics 1–3. Categories A–D were run in full. Category E was assumed to have passed, as the run instructions require, because `architecture-guardrails.md` was not supplied and I did not verify it. Categories F, G and H are N/A because no test files are in scope. No previous review artefact was supplied, so this is treated as Run 1.

## FINDINGS

### HIGH

**1-H1 · Cat B · S5 and all of Epic 3 are discovery out-of-scope**
Discovery states: "No broker portal authentication paths or adviser-facing data views are in scope for this API." S5 is written entirely for this: "As a Financial Adviser using the broker portal", endpoint `/v1/broker/clients/{clientId}/cards/{cardId}/summary`. S5's C2 also requires a `role: adviser` token, which conflicts with discovery C2: "a valid bearer token scoped to the authenticated cardholder." No approved scope-change note exists.
*Action:* Remove S5 and Epic 3. Any broker work needs a scope change with an approved scope note. Discovery assigns that work to the Wealth Products team.

**1-H2 · Cat B · S6 is discovery out-of-scope**
Discovery states: "No KiwiSaver data fields, endpoints, or account linkage are in scope for this API phase." S6 AC1 adds a `kiwiSaverSummary` field to `/v1/cards/{cardId}/balance`.
*Action:* Remove S6. Remove any KiwiSaver dependency from S1. Discovery assigns KiwiSaver to the KiwiSaver product team.

**1-H3 · Cat A · S5 has broken metric linkage**
S5 states: "Supports Metric M1 (channel adoption)." M1 is "mobile banking card feature adoption … via mobile app." S5 serves the broker channel and gives no mechanism toward M1.
*Action:* Resolved by removing S5 (1-H1). If S5 were retained, the linkage would need rewriting, and the scope problem would still block it.

**1-H4 · Cat A / scope coverage · Discovery MVP item 3 is not covered**
Discovery MVP item 3 covers "freeze a card, unfreeze a card, and reset a card PIN." S3 covers freeze and unfreeze only. No story or AC covers PIN reset, and no deferral is recorded.
*Action:* Add a PIN reset story with auth, audit and C1 ACs, or record an approved deferral.

**1-H5 · Cat C · S3 has no negative authorisation ACs**
S3's four ACs cover the happy path and idempotency only. There is no 401 AC for a missing or invalid token and no 403 AC for acting on another cardholder's card. S1 and S2 both have these, and C2 applies to every endpoint.
*Action:* Add ACs mirroring S1 AC2 and AC3 for the freeze and unfreeze endpoints.

**1-H6 · Cat C · S4 session binding is untested**
The architecture constraint states: "The URL must not be shareable — it must be bound to the requesting cardholder's session." No AC verifies this. AC2 and AC4 cover expiry only. There is no 401 or 403 AC for the generate or poll endpoints, and none for a pre-signed URL used from another session.
*Action:* Add ACs for cross-session URL rejection and for unauthenticated generate and poll requests.

### MEDIUM

- **1-M1 · Cat C · S1:** The constraint "Rate limiting: 60 requests per minute" has no AC for the 429 response.
- **1-M2 · Cat C · S2:** "maximum of 50 transactions per page" and the NFR "as of no more than 60 seconds ago" have no ACs.
- **1-M3 · Cat C · S3:** AC4 says the audit entry is written "(success or failure)", but no AC defines the response when core banking is unavailable or when the audit write fails. The NFR requires the audit entry to exist "before HTTP 200 is returned", and no AC restates this.
- **1-M4 · Cat C · S3:** The constraint "State transitions must be idempotent" is covered for freeze (AC2) but not for unfreeze on an already-active card.
- **1-M5 · Cat C · S4:** AC2 covers only a completed job. There are no ACs for a pending or failed job, or for the case where AC1's "a statement period is available" is false.
- **1-M6 · Cat C / completeness · S4:** The NFR states "PDF must be ≤ 5MB for statements up to 24 months of history." The out-of-scope section excludes "Historical statements beyond the current period." These contradict each other.
- **1-M7 · Cat A · S6:** "increasing the utility of a single API call" is not a mechanism toward M1 (card controls adoption). This falls away with S6's removal.

### LOW

- **1-L1 · S1:** No AC for a non-existent `cardId` (404).
- **1-L2 · S3:** Freezing a cancelled or expired card is not addressed.
- **1-L3 · S4:** The generation NFR (≤30s at p95) has no AC.
- **1-L4 · S6:** Complexity 1 is underrated (cross-service call, degradation path). The dependency on S1's response shape is undeclared.
- **1-L5 · Constraint table:** C1 is marked N/A for S6, but S6 changes the balance response payload that C1 governs. The C2 tick for S5 is inaccurate (see 1-H1).
- **1-L6 · S2:** Complexity 1 is rated while the story itself notes that a cache-invalidation review is needed.

## SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability (A) | 2 | FAIL | "Supports Metric M1 (channel adoption)" (S5) is a broken linkage. MVP item 3 (PIN reset) has no story. |
| Scope integrity (B) | 1 | FAIL | S5 and S6 implement behaviour discovery names as out of scope. Epic 3 is wholly out of scope. |
| AC quality (C) | 2 | FAIL | S3 and S4 have no negative security ACs. Rate limiting and several constraints are untested. |
| Completeness (D) | 4 | PASS | All template fields are present. Issues are limited to 1-M6 and 1-L4. |
| Architecture (E) | — | Assumed passed | Guardrails file not supplied; not verified. |
| Fixture hygiene (F/G/H) | N/A | — | No test files in scope. |

**Per-story pipeline status** (for recording once state can be written):

| Story | Highest severity | reviewStatus | highFindings | health |
|---|---|---|---|---|
| S1 | MEDIUM | passed | 0 | amber |
| S2 | MEDIUM | passed | 0 | amber |
| S3 | HIGH | has-findings | 1 | red |
| S4 | HIGH | has-findings | 1 | red |
| S5 | HIGH | has-findings | 2 | red |
| S6 | HIGH | has-findings | 1 | red |

## VERDICT

**FAIL.** Six HIGH findings, with three criteria below threshold. This blocks `/test-plan`.

**Fix guidance (recommended options taken, no walkthrough offered):**
1. Remove S5, S6 and Epic 3. This clears 1-H1, 1-H2, 1-H3, 1-M7, and the S5 part of 1-L5.
2. Add a PIN reset story, or record an approved deferral (1-H4).
3. Add negative authorisation ACs to S3 and S4, and a session-binding AC for the S4 URL (1-H5, 1-H6).
4. Add ACs for S3 audit failure, unfreeze idempotency, and S4 pending or failed jobs (1-M3, 1-M4, 1-M5).
5. Reconcile the S4 PDF-size NFR with the current-period scope (1-M6).
6. Add ACs for the S1 rate limit and the S2 pagination and freshness constraints, or restate them as testable NFRs (1-M1, 1-M2).

Re-run `/review` after these changes so the diff can be produced.

**Not completed in this run (no file or tool access):**
- The six per-story review artefacts were not written. They belong at `artefacts/card-experience-api/review/[story-slug]-review-1.md`. The content above is the report and can be split per story.
- `pipeline-state.json`, `workspace/state.json`, `.github/pipeline-timings.jsonl` and `workspace/capture-log.md` were not updated. Use the per-story table above for the state update.
- Capture signal (agent-auto): recurring gaps include epics that carry out-of-scope items with no scope note, and no negative security ACs on non-GET endpoints.