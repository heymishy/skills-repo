# Review, Run 1: Card Experience API (S1–S6)

I reviewed all six stories against categories A–H and treated this as a first run. **S3, S4, S5 and S6 FAIL, and S1 and S2 PASS.**

**Fix these first:**
1. **S5 and S6 build things discovery explicitly excludes** (broker portal and KiwiSaver).
2. **PIN reset is in the MVP scope, but no story delivers it.**
3. **S3 and S4 have no acceptance criteria (ACs) rejecting unauthenticated or wrong-cardholder requests.** The constraint propagation table's "all constraints propagated" claim does not hold.

**Basis of review**
- **Category E:** `architecture-guardrails.md` was not supplied, so I assumed it exists and passed. All six stories have a populated Architecture Constraints field. I did not assess individual guardrails or ADRs.
- **Categories F, G, H:** N/A for all stories, as no touched files are identified.
- **Cross-cutting (LOW):** no story carries its own epic, discovery or benefit-metric reference fields. I relied on the epic headings and document header. Add the links to each story.

---

## S1: Card balance and credit limit (`s1-card-balance-credit-limit`)
Review date: 2026-12-30

### Findings
| ID | Severity | Finding | Action |
|---|---|---|---|
| 1-M1 | MEDIUM | "Rate limiting: 60 requests per minute per authenticated cardholder" has no AC. | Add an AC for the 61st request (e.g. HTTP 429, no card data). |
| 1-L1 | LOW | "balance queries are the second most frequent reason for contact centre calls" cites no source. | Cite the call data. |
| 1-L2 | LOW | "≤ 200ms at p99 under normal load" does not define normal load. | State the request rate. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | M2 link is sound; explicit references are missing. |
| Scope integrity | 5 | Matches MVP item 1. |
| AC quality | 4 | Four testable ACs; rate limit uncovered. |
| Completeness | 5 | All fields populated. |

**Verdict: PASS.** All criteria are 3 or above. S6 changes this endpoint, so removing S6 also protects S1.

---

## S2: Transaction history (`s2-transaction-history`)
Review date: 2026-12-30

### Findings
| ID | Severity | Finding | Action |
|---|---|---|---|
| 1-M1 | MEDIUM | "Card identifier field uses masked format only" (C1) has no AC, and no AC covers PAN in logs or errors. | Add a masking AC covering payload, logs and errors. |
| 1-M2 | MEDIUM | "maximum of 50 transactions per page" is not asserted in AC1 or AC2. Last-page and invalid-cursor behaviour are undefined. | Add ACs for page size, end of list and invalid cursor. |
| 1-L1 | LOW | The 90-day boundary and "no more than 60 seconds ago" have no AC of their own. | Add boundary and freshness ACs. |
| 1-L2 | LOW | "Complexity: 1" sits alongside "requires cache invalidation review". | Resolve the review or re-rate to 2. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | M2 link is plausible; explicit references are missing. |
| Scope integrity | 5 | Matches MVP item 2. |
| AC quality | 3 | Core paths and auth are covered; masking and paging limits are not. |
| Completeness | 5 | All fields populated. |

**Verdict: PASS.** No HIGH findings, but fix 1-M1 before test planning if possible.

---

## S3: Card freeze and unfreeze (`s3-card-freeze-unfreeze`)
Review date: 2026-12-30

### Findings
| ID | Severity | Finding | Action |
|---|---|---|---|
| 1-H1 | HIGH | "Endpoint requires a valid OAuth 2.0 bearer token scoped to the requesting cardholder" has no AC. There is no 401 case and no wrong-cardholder 403 case, on an endpoint that changes card state. | Add 401 and 403 ACs for both freeze and unfreeze, asserting no state change. |
| 1-H2 | HIGH | MVP item 3 includes "reset a card PIN via self-service". No story covers it, and S3's out-of-scope section does not defer it. | Add a PIN reset story, or get an approved scope change removing it. |
| 1-M1 | MEDIUM | AC4 audits "success or failure", but no AC says what the caller or card state sees if core banking fails or exceeds 5 seconds, or if the audit write fails. | Add failure-path ACs. |
| 1-L1 | LOW | Idempotency is tested for freeze (AC2) but not for unfreezing an active card. | Add the matching AC. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | M1 link is sound; explicit references are missing. |
| Scope integrity | 3 | No excess scope, but PIN reset has been silently dropped from the epic. |
| AC quality | **2** | AC1 and AC3 test only "belongs to the authenticated user"; rejection paths are absent. |
| Completeness | 5 | All fields populated. |

**Verdict: FAIL.** AC quality is below threshold and there are two HIGH findings.

---

## S4: Statement generation and download (`s4-statement-download`)
Review date: 2026-12-30

### Findings
| ID | Severity | Finding | Action |
|---|---|---|---|
| 1-H1 | HIGH | AC1 and AC2 have no 401 case or wrong-cardholder 403 case for generate or poll. | Add both, including polling another cardholder's `jobId`. |
| 1-H2 | HIGH | "The URL must not be shareable — it must be bound to the requesting cardholder's session" has no AC. AC3 lets "the cardholder uses the pre-signed URL" without any token, which appears to conflict with C2 ("No endpoint may be callable without a valid bearer token"). | Require the bearer token on download and add an AC rejecting another session. If a bare pre-signed URL is intended, get an approved C2 exception. |
| 1-M1 | MEDIUM | "statement requests are a common contact centre query" is linked to M2, but M2 counts only balance and dispute calls. | Restate the mechanism, or have the metric owner widen M2. |
| 1-M2 | MEDIUM | There are no ACs for a pending job, a failed job or no available statement period. | Add one AC for each. |
| 1-M3 | MEDIUM | "statements up to 24 months of history" contradicts "Historical statements beyond the current period" being out of scope. | Restate the size limit for the current period. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 3 | M2 is named, but the mechanism does not match its definition. |
| Scope integrity | 4 | Matches MVP item 4; one NFR implies wider history. |
| AC quality | **2** | AC1–AC3 cover only successful paths; AC4 covers expiry but no identity check. |
| Completeness | 5 | All fields populated. |

**Verdict: FAIL.** AC quality is below threshold and there are two HIGH findings.

---

## S5: Broker portal read access (`s5-broker-portal-read`)
Review date: 2026-12-30

### Findings
| ID | Severity | Finding | Action |
|---|---|---|---|
| 1-H1 | HIGH | "view a client's card balance and recent transaction summary" is explicitly excluded: "No broker portal authentication paths or adviser-facing data views are in scope". No scope note or approval exists. | Remove S5 and Epic 3 from this definition. |
| 1-H2 | HIGH | "Supports Metric M1 (channel adoption)" is false. M1 measures eligible customers using card controls in the mobile app, and this story is read-only adviser access. | Remove. It has no metric in this feature. |
| 1-H3 | HIGH | "Adviser requests must be authenticated via the broker portal OAuth 2.0 flow" breaks C2's "token scoped to the authenticated cardholder". There is also no 401 AC. | Remove. Any future initiative needs its own auth design. |
| 1-M1 | MEDIUM | "every read must generate an audit log entry" has no AC, and no story lets a client grant or revoke the consent AC1 depends on. | Pass both to the Wealth Products team. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | **1** | "Supports Metric M1" has no working mechanism. |
| Scope integrity | **1** | `/v1/broker/clients/{clientId}/...` is exactly the excluded work. |
| AC quality | **2** | AC1–AC3 omit "without a valid bearer token" and the audit requirement. |
| Completeness | 5 | All fields populated. |

**Verdict: FAIL.** The story is out of scope, and rewording it will not fix that.

---

## S6: KiwiSaver balance display (`s6-kiwisaver-balance`)
Review date: 2026-12-30

### Findings
| ID | Severity | Finding | Action |
|---|---|---|---|
| 1-H1 | HIGH | "the response includes a `kiwiSaverSummary` field" is explicitly excluded: "No KiwiSaver data fields, endpoints, or account linkage are in scope". | Remove S6. |
| 1-H2 | HIGH | "Supports Metric M1 (adoption) by enriching the card API response" is false. A balance field does not increase use of card controls. | Remove. It has no metric in this feature. |
| 1-M1 | MEDIUM | The propagation table marks C1 "N/A", but S6 changes the response that carries the card number. | Moot if removed; otherwise C1 applies. |
| 1-M2 | MEDIUM | "must not add more than 50ms" changes S1's endpoint without reconciling S1's 200ms p99. No AC covers 401, or a slow (not unavailable) KiwiSaver service. | Moot if removed. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | **1** | The M1 claim has no working mechanism. |
| Scope integrity | **1** | `kiwiSaverSummary` is exactly the excluded data. |
| AC quality | 3 | Three testable ACs, with auth and timeout gaps. |
| Completeness | 5 | All fields populated. |

**Verdict: FAIL.** The story is out of scope.

---

## Overall: Review FAILED ❌ (Run 1)

| Story | HIGH | MEDIUM | LOW | Verdict | `reviewStatus` | `health` |
|---|---|---|---|---|---|---|
| S1 | 0 | 1 | 2 | PASS | passed | amber |
| S2 | 0 | 2 | 2 | PASS | passed | amber |
| S3 | 2 | 1 | 1 | FAIL | has-findings | red |
| S4 | 2 | 3 | 0 | FAIL | has-findings | red |
| S5 | 3 | 1 | 0 | FAIL | has-findings | red |
| S6 | 2 | 2 | 0 | FAIL | has-findings | red |

**9 HIGH findings must be resolved before `/test-plan` for the affected stories.** The oldest open finding is S3 1-H1 (no auth rejection ACs).

**Recommended next step:**
1. Remove S5 and S6. Keeping either needs an approved discovery change from Priya Nair and Marcus Webb.
2. Add the PIN reset story.
3. Fix the S3 and S4 ACs.
4. Correct the propagation table.
5. Re-run `/review`.

S1 and S2 can go to `/test-plan` now; record their MEDIUM findings in `/decisions`.

**Nothing has been saved.** I have no file or command tools here, so pipeline state is **not** updated. Still to do:
- Save each story section to `artefacts/2026-04-02-card-experience-api/review/[slug]-review-1.md`.
- In `.github/pipeline-state.json`, set `stage: "review"`, `updatedAt`, `highFindings` and the statuses above, and mirror them in `workspace/state.json`.
- Add the HIGH and MEDIUM patterns to `workspace/capture-log.md`. The main ones are excluded scope reaching stories, a dropped MVP item and missing auth rejection ACs.

No timing records or guardrail entries were written.