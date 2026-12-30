# Review, Run 1: Card Experience API (S1–S6, categories A–H)

I reviewed the pasted text only. I couldn't check the separate discovery, benefit-metric or epic files, and I've treated this as a first run.

## FINDINGS

### HIGH

| ID | Story | Finding | Action |
|---|---|---|---|
| 1-H1 | S5 | Implements an explicit exclusion. Discovery says "No broker portal authentication paths or adviser-facing data views are in scope", but S5 adds `/v1/broker/clients/{clientId}/...`. No approved scope note. | Remove S5 and hand it to Wealth Products, or formally amend discovery with approval. |
| 1-H2 | S5 | Breaches C2, which requires a token "scoped to the authenticated cardholder". S5 uses `role: adviser` with `clientConsent`. | Resolve with 1-H1. |
| 1-H3 | S5 | M1 measures customers "using card controls via mobile app". Adviser read-only access cannot move it: "Supports Metric M1 (channel adoption)". | Remove the claim. |
| 1-H4 | S6 | Implements an explicit exclusion: "No KiwiSaver data fields, endpoints, or account linkage are in scope". S6 adds `kiwiSaverSummary` and changes S1's response contract. No approved scope note. | Remove S6, or formally amend discovery with approval. |
| 1-H5 | S6 | "Supports Metric M1 (adoption)" is invalid. A KiwiSaver balance does not drive card control use. | Remove the claim. |
| 1-H6 | S3 / Epic 2 | **PIN reset is missing.** MVP item 3 includes "reset a card PIN", but no story covers it and it isn't listed as out of scope. | Add a PIN reset story, or record an approved descoping. |
| 1-H7 | S3 | No AC for a missing or invalid token (401) or another cardholder's card (403). As written, the ACs would pass even if anyone could unfreeze another person's card. | Add 401 and 403 ACs for both freeze and unfreeze, including no state change. |
| 1-H8 | S4 | No 401 or 403 AC for generate or poll. A user could obtain another cardholder's statement and still pass AC1–AC4. | Add both, including a `jobId` belonging to someone else. |
| 1-H9 | S4 | "The URL must not be shareable… bound to the requesting cardholder's session" has no AC. AC3 doesn't require a session or token, and a standard pre-signed URL works for anyone holding it. This also conflicts with C2: "No endpoint may be callable without a valid bearer token". | Decide on the design: an authenticated download, or an approved exception to C2. Then add an AC for use by another session. |

### MEDIUM

| ID | Story | Finding | Action |
|---|---|---|---|
| 1-M1 | S1 | "Rate limiting: 60 requests per minute" has no AC. | Add an AC for the 61st request. |
| 1-M2 | S2 | "Maximum of 50 transactions per page" has no AC. | Add one. |
| 1-M3 | S2 | No AC verifies C1 masking in responses, logs or errors. | Add an AC like S1 AC4 that also covers responses. |
| 1-M4 | S3 | "Audit log entry must exist before HTTP 200", but behaviour when the audit write fails is undefined, including after core banking has changed state. | Add an AC for this failure. |
| 1-M5 | S3 | The constraint table marks C1 ✓, but S3's Architecture Constraints omit it. | Add C1. |
| 1-M6 | S4 | "Up to 24 months of history" contradicts "Historical statements beyond the current period" being out of scope. | Restate the size limit for the current period. |
| 1-M7 | S4 | M2 covers "card balance queries and transaction disputes", not statement requests. | Justify the mechanism or amend the metric. |
| 1-M8 | S4 | No AC for a pending or failed job, or for no available statement period. | Add them. |
| 1-M9 | S5 | No AC for 401 or for the "every read must generate an audit log entry" requirement. | Only needed if S5 is brought into scope. |
| 1-M10 | S6 | C1 is marked "N/A", but S6 changes a response containing the card number. | Mark C1 as applicable if S6 is retained. |

### LOW

| ID | Story | Finding | Action |
|---|---|---|---|
| 1-L1 | All | Discovery and benefit-metric references are only inherited from the header, and there is no metric coverage matrix. | Add per-story references and the matrix. |
| 1-L2 | S2 | Rated complexity 1 despite "data freshness SLA requires cache invalidation review". | Reconsider the rating. |
| 1-L3 | S3 | No AC for unfreezing an already active card, although transitions must be idempotent. | Add one. |

**Category E:** ⚠️ No `architecture-guardrails.md` was available, so this check was skipped. Create `.github/architecture-guardrails.md` (run `/bootstrap` or copy from `templates/architecture-guardrails.md`).

**Categories F, G, H:** N/A. No journey.js, skills.js or journeys.js files are in scope.

## SCORE

| Story | Traceability | Scope | AC quality | Completeness | Main reason |
|---|---|---|---|---|---|
| S1 | 4 | 5 | 4 | 5 | Rate limit untested |
| S2 | 4 | 5 | 3 | 5 | Page limit and masking untested |
| S3 | 4 | 3 | **2** | 5 | No authentication or ownership ACs; PIN reset gap |
| S4 | 3 | 4 | **2** | 5 | No authentication or ownership ACs; URL binding unresolved |
| S5 | **2** | **1** | 3 | 5 | Excluded scope, invalid metric link |
| S6 | **2** | **1** | 3 | 5 | Excluded scope, invalid metric link |

## VERDICT

| Story | Verdict |
|---|---|
| S1 | **PASS** |
| S2 | **PASS** |
| S3 | **FAIL** |
| S4 | **FAIL** |
| S5 | **FAIL** |
| S6 | **FAIL** |

**Review FAILED ❌ (Run 1):** 9 HIGH, 10 MEDIUM, 3 LOW. S3–S6 are blocked from /test-plan. S1 and S2 can proceed once their MEDIUM findings are fixed or acknowledged in /decisions.

The constraint table's "All constraints propagated" should not be relied on (see 1-H2, 1-M5 and 1-M10).

**Not saved:** I have no file tools here, so no review reports, timing records or capture-log entries were written, and **pipeline state has not been updated**. When recording it, the values are:

| Story | `reviewStatus` | `highFindings` | `health` |
|---|---|---|---|
| S1, S2 | `passed` | 0 | `amber` |
| S3 | `has-findings` | 2 | `red` |
| S4 | `has-findings` | 2 | `red` |
| S5 | `has-findings` | 3 | `red` |
| S6 | `has-findings` | 2 | `red` |

Would you like specific AC wording for the HIGH findings in S3 and S4?