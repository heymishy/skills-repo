# Review: Card Experience API, Run 1 (2026-12-31)

**Batch verdict: FAIL.** S3, S4, S5 and S6 are blocked from /test-plan. S1 and S2 pass.
**Totals:** 10 HIGH, 12 MEDIUM, 5 LOW.

**Fix first**
1. **Remove Epic 3 (S5, S6).** Discovery explicitly excludes both.
2. **Add a PIN reset story.** It is in MVP scope and no story covers it.
3. **Add authentication and ownership ACs to S3 and S4.**

**Basis of this review**
- All six stories and all categories (A–H) are in scope.
- I treated this as Run 1, with no diff. I could not check for earlier review files.
- The epic, benefit-metric coverage matrix and other unsupplied documents are assumed to exist and to have passed.
- `context.yml` was not available, so no policy overlays are applied.
- **Category E is only partly assessed.** The contents of `architecture-guardrails.md` were not available. All six stories have Architecture Constraints populated, but compliance with guardrails and ADRs is unverified.
- **Categories F, G and H are N/A.** No file touching `journey.js`, `skills.js` or `journeys.js` is identified.

**The constraint propagation summary is wrong.** "All constraints propagated" does not hold: see 1-M6 (S3, C1), 1-H6 (S5, C2) and 1-M12 (S6, C1).

---

## S1: Card balance and credit limit (`s1-card-balance`)

### Findings
| ID | Severity | Finding | Action |
|---|---|---|---|
| 1-M1 | MEDIUM | "Rate limiting: 60 requests per minute" has no AC. | Add: given 60 requests in the past minute, when another arrives, then HTTP 429 with no card data. |
| 1-L1 | LOW | No story links its epic, discovery or benefit-metric artefact; only the document header and headings do. Applies to all six. | Add explicit links when saving story files. |
| 1-L2 | LOW | `{cardId}` is not defined. If it were the PAN, URLs and access logs would breach C1. Applies to all card endpoints. | State that `cardId` is an opaque identifier, never the PAN. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | M2 linkage has a mechanism; explicit links are missing. |
| Scope integrity | 5 | Matches MVP item 1. |
| AC quality | 4 | Auth, ownership and masking are covered; rate limit is not. |
| Completeness | 5 | All fields populated. |

**Verdict: PASS.** All criteria are 3 or above.

---

## S2: Transaction history (`s2-transaction-history`)

### Findings
| ID | Severity | Finding | Action |
|---|---|---|---|
| 1-M2 | MEDIUM | "maximum of 50 transactions per page" is not tested. There are also no ACs for the last page, an empty history, an invalid cursor or the 90-day boundary. | Add ACs for each and define how the 90 days are counted. |
| 1-M3 | MEDIUM | C1 covers logs and error messages, but S2 only addresses "the response". No AC tests masking. | Add an equivalent of S1 AC4, plus a response masking AC. |
| 1-L3 | LOW | Complexity is 1, yet the note says the freshness SLA "requires cache invalidation review". | Re-rate to 2, or record the review as resolved. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 5 | Clear M2 mechanism. |
| Scope integrity | 5 | Matches MVP item 2; exclusions named. |
| AC quality | 3 | Core paths are covered; boundaries and masking need added ACs. |
| Completeness | 5 | All fields populated. |

**Verdict: PASS.** All criteria are 3 or above.

---

## S3: Card freeze and unfreeze (`s3-card-freeze-unfreeze`)

### Findings
| ID | Severity | Finding | Action |
|---|---|---|---|
| 1-H1 | HIGH | **PIN reset is missing.** Discovery item 3 includes "reset a card PIN via self-service". No story covers it, and it is not recorded as deferred. | Add a PIN reset story to Epic 2, or record an approved scope change. |
| 1-H2 | HIGH | No AC returns 401 for a missing or invalid token, or 403 for another cardholder's card. This endpoint changes card state. | Add both, for freeze and unfreeze: HTTP 401 or 403, with no state change. |
| 1-M4 | MEDIUM | "State transitions must be idempotent", but only freeze has an idempotency AC (AC2). | Add one for unfreezing an active card. |
| 1-M5 | MEDIUM | No AC covers core banking failure or timeout, or a failed audit write. "returns HTTP 200 and the card status is updated... within 5 seconds" leaves open whether 200 can precede the update. | Define when 200 is returned, the error responses, and what happens to the state change if the audit write fails. |
| 1-M6 | MEDIUM | The summary marks C1 ✓, but S3's Architecture Constraints omit it. | Add C1, covering responses, logs and errors. |
| 1-L4 | LOW | It is unclear whether a no-op freeze is audited: the constraint says "every state change", AC4 says "any card control action". | State that no-op requests are audited. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 3 | M1 linkage is valid; its MVP item is only partly covered. |
| Scope integrity | 5 | Nothing excluded is implemented. |
| AC quality | **2** | Security and failure paths are missing. |
| Completeness | 5 | All fields populated. |

**Lines behind the score of 2**
- AC1: "when the card belongs to the authenticated user and is currently active". There is no AC for when it does not belong to them.
- Constraint: "requires a valid OAuth 2.0 bearer token". No AC tests this.

**Verdict: FAIL.** Authentication and ownership are untested, and PIN reset is uncovered.

---

## S4: Statement generation and download (`s4-statement-download`)

### Findings
| ID | Severity | Finding | Action |
|---|---|---|---|
| 1-H3 | HIGH | No AC returns 401 on generate or poll, or 403 for another cardholder's `cardId` or `jobId`. Another customer's statement could be exposed without any test failing. | Add ACs for both endpoints, including a `jobId` that does not belong to the caller or card. |
| 1-H4 | HIGH | "The URL must not be shareable — it must be bound to the requesting cardholder's session" has no AC. A standard pre-signed URL works for anyone who holds it. | Add: given a valid URL, when used outside the requester's session, then HTTP 403. Confirm the design can do this. |
| 1-M7 | MEDIUM | "statements up to 24 months of history" contradicts the exclusion of "Historical statements beyond the current period". | Restate the size limit for the current period. |
| 1-M8 | MEDIUM | No ACs for a pending job, a failed job or no available statement period. | Add one for each. |
| 1-M9 | MEDIUM | M2 counts calls about "card balance queries and transaction disputes". Statement requests are not included. | Show how statements reduce those calls, or have the metric owner amend M2. |
| 1-M10 | MEDIUM | No AC tests C1 in logs or errors. AC3 does not say a full PAN is absent from the whole PDF. | Add both assertions. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 3 | M2 is named, but the mechanism falls outside its definition. |
| Scope integrity | 4 | In MVP scope; the NFR wording conflicts with the exclusion. |
| AC quality | **2** | Authentication, ownership and URL binding are untested. |
| Completeness | 5 | All fields populated. |

**Lines behind the score of 2**
- AC1: "when the card belongs to the authenticated user". There is no negative case.
- AC2: "when the cardholder polls". Job ownership is never checked.
- AC4 tests expiry only, not sharing.

**Verdict: FAIL.** Access controls on statement data are not testable as written.

---

## S5: Broker portal read access (`s5-broker-portal-access`)

### Findings
| ID | Severity | Finding | Action |
|---|---|---|---|
| 1-H5 | HIGH | **Explicitly out of scope.** Discovery says "No broker portal authentication paths or adviser-facing data views are in scope". S5 builds both, with no scope note. | Remove S5 and pass it to Wealth Products. |
| 1-H6 | HIGH | Breaches C2, which requires a token "scoped to the authenticated cardholder". S5 uses an adviser token. | Resolved by removal. |
| 1-H7 | HIGH | M1 measures eligible customers using card controls in the mobile app. An adviser's read-only view cannot move it. | Resolved by removal. |
| 1-H8 | HIGH | No AC returns 401 for a missing or invalid token. | Resolved by removal. |
| 1-M11 | MEDIUM | "every read must generate an audit log entry" has no AC, and consent expiry or revocation is undefined. | Carry into the separate initiative. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | **2** | "Supports Metric M1 (channel adoption)" misstates M1. |
| Scope integrity | **1** | The whole story is excluded by discovery. |
| AC quality | **2** | No authentication failure AC. |
| Completeness | 5 | All fields populated. |

**Lines behind the low scores**
- "view a client's card balance and recent transaction summary" is an excluded adviser view.
- "authenticated via the broker portal OAuth 2.0 flow with `role: adviser`" is an excluded authentication path.
- AC1: "Given an authenticated financial adviser". No AC covers an unauthenticated one.

**Verdict: FAIL.** The story should not exist in this feature.

---

## S6: KiwiSaver balance display (`s6-kiwisaver-balance`)

### Findings
| ID | Severity | Finding | Action |
|---|---|---|---|
| 1-H9 | HIGH | **Explicitly out of scope.** Discovery says "No KiwiSaver data fields, endpoints, or account linkage are in scope". S6 adds all of these to S1's endpoint. | Remove S6 and pass it to the KiwiSaver product team. |
| 1-H10 | HIGH | "enriching the card API response" has no mechanism that increases use of card controls (M1). | Resolved by removal. |
| 1-M12 | MEDIUM | C1 is marked N/A, but S6 changes a response that contains a card number. | Resolved by removal. |
| 1-L5 | LOW | AC2 and AC3 give the same response, so "unavailable" and "no account" look identical. | Carry into the separate initiative. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | **2** | The M1 linkage has no credible mechanism. |
| Scope integrity | **1** | The whole story is excluded by discovery. |
| AC quality | 3 | Degradation paths are testable. |
| Completeness | 5 | All fields populated. |

**Lines behind the low scores**
- "Supports Metric M1 (adoption) by enriching the card API response".
- AC1: "the response includes a `kiwiSaverSummary` field".

**Verdict: FAIL.** The story should not exist in this feature.

If anyone wants Epic 3 kept, discovery must first be amended and re-approved by Priya Nair and Marcus Webb. An amendment would not by itself fix S5's or S6's other findings.

---

## Next steps
S1 and S2 can go to /test-plan, with their MEDIUM findings acknowledged in /decisions. Fix S3 and S4, add the PIN reset story, remove Epic 3, then re-run /review. The oldest open HIGH finding is **1-H1** (PIN reset).

## Not written: pipeline state and files
**Pipeline state was not updated.** I have no file access, so no review reports, state files, timing records or capture log entries were saved.

Save each story section to `artefacts/2026-04-02-card-experience-api/review/[slug]-review-1.md`. Apply these values to `pipeline-state.json` (with `stage: "review"` and `updatedAt`), and mirror them in `workspace/state.json`:

| Story | `reviewStatus` | `highFindings` | `health` |
|---|---|---|---|
| S1 | passed | 0 | green |
| S2 | passed | 0 | green |
| S3 | has-findings | 2 | red |
| S4 | has-findings | 2 | red |
| S5 | has-findings | 4 | red |
| S6 | has-findings | 2 | red |

The skill's health rules conflict for S1 and S2 (passed gives green, MEDIUM-only gives amber). I used green; change to amber if your convention is that MEDIUM findings take precedence.

Entries for `workspace/capture-log.md` (source: agent-auto):
- Definition included two stories that discovery explicitly excluded, without scope notes.
- MVP item 3 (PIN reset) was dropped between discovery and definition.
- Authentication and ownership constraints were listed but not turned into ACs (S3, S4).
- The constraint propagation table reported coverage that the stories do not have.