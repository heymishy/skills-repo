# Review Run 1: Card Experience API (2026-12-31)

**Scope:** all 6 stories, categories A–H. I treated this as Run 1 because no earlier review reports were supplied. **Nothing has been saved:** I have no file or command tools here, so the reports below still need writing to `artefacts/2026-04-02-card-experience-api/review/`.

**Not assessed**
- **Category E (architecture compliance):** `.github/architecture-guardrails.md` was not available, so compliance with guardrails and ADRs is unchecked.
- **Categories F, G and H (fixture hygiene):** N/A, as no story identifies a touched test file.

## FINDINGS

### Feature-level

| ID | Finding | Recommended action |
|---|---|---|
| **1-H1** | **PIN reset has no story.** Discovery MVP item 3 requires "freeze a card, unfreeze a card, and reset a card PIN". S3 covers only freeze and unfreeze, and its out-of-scope section does not mention PIN. | Add a PIN reset story under Epic 2, or record an approved scope change removing it from the MVP. |
| 1-M1 | The constraint summary says "All constraints propagated to all triggering stories". S3 lists no C1 constraint, S5's authentication conflicts with C2, and S6 marks C1 "N/A" although it changes the balance endpoint. | Correct the table after fixing the stories. |
| 1-M2 | `{cardId}` is never defined. If it is or contains the PAN, URLs and access logs would breach C1. | State that `cardId` is an opaque identifier that cannot be reversed to a PAN. |
| 1-L1 | Stories carry no individual links to discovery or the benefit metric (inherited from the document header), and no benefit coverage matrix was supplied. | Add the links to each story file and update the matrix. |

---

### S1: `s1-card-balance` (2026-12-31)

**FINDINGS**

| ID | Finding | Recommended action |
|---|---|---|
| 1-M3 | "Rate limiting: 60 requests per minute per authenticated cardholder" has no AC. | Add an AC for the 61st request (e.g. HTTP 429, no card data). |
| 1-L2 | No AC covers a `cardId` that does not exist. | Specify the response, ideally the same as AC2 to prevent enumeration. |

**SCORE**

| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | M2 linkage is clear; links are inherited (1-L1). |
| Scope integrity | 5 | Matches MVP item 1 and names exclusions. |
| AC quality | 4 | Four testable ACs; rate limit uncovered. |
| Completeness | 5 | All fields populated. |

**VERDICT: PASS.** No HIGH findings.

---

### S2: `s2-transaction-history` (2026-12-31)

**FINDINGS**

| ID | Finding | Recommended action |
|---|---|---|
| 1-M4 | "Transaction records must not include full PAN" has no AC, and nothing covers logs or errors (C1). | Add an AC equivalent to S1 AC4 that also covers the response payload. |
| 1-M5 | "Maximum of 50 transactions per page" is not in any AC. AC2 also omits how the next cursor is returned, the last page and an invalid cursor. | Add ACs for the page limit, cursor responses and the 90-day boundary. |
| 1-M6 | "No more than 60 seconds ago" appears only as an NFR, with no way to verify it. | Add an AC with a measurable freshness test. |
| 1-L3 | M2 names "balance queries and transaction disputes", but the linkage cites "transaction history queries". | Tie the linkage to disputes, or widen M2's definition. |

**SCORE**

| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | M2 linkage present, with a wording mismatch. |
| Scope integrity | 5 | Matches MVP item 2; dispute initiation excluded. |
| AC quality | 3 | Constraints and pagination edges lack ACs, but can be added without reworking the story. |
| Completeness | 5 | All fields populated. |

**VERDICT: PASS.** No HIGH findings; three MEDIUM findings need fixing or acknowledging in `/decisions`.

---

### S3: `s3-card-freeze-unfreeze` (2026-12-31)

**FINDINGS**

| ID | Finding | Recommended action |
|---|---|---|
| **1-H2** | No AC for 401 (missing or invalid token) or 403 (another cardholder's card). AC1 and AC3 test only "when the card belongs to the authenticated user". These endpoints change card state. | Add 401 and 403 ACs for both freeze and unfreeze, asserting no state change. |
| 1-M7 | "State transitions must be idempotent", but AC2 covers only freeze. | Add an AC for unfreezing an active card. |
| 1-M8 | No AC for core banking failure or timeout, or for an audit write failing after the state has changed. | Define the response and resulting card state for each. |
| 1-M9 | Architecture Constraints omit C1, although AC4 handles a masked card ID. | Add C1, covering responses, logs and errors. |

**SCORE**

| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | M1 linkage is credible; the "So that" describes protection rather than adoption. |
| Scope integrity | 5 | Stays within MVP item 3 (the PIN gap is 1-H1). |
| AC quality | **2** | AC1 and AC3 have no unauthorised counterpart (1-H2). |
| Completeness | 5 | All fields populated. |

**VERDICT: FAIL.** Authentication and ownership are untested on a state-changing endpoint. I rated this HIGH by judgement, as the skill's severity rules don't name this case.

---

### S4: `s4-statement-download` (2026-12-31)

**FINDINGS**

| ID | Finding | Recommended action |
|---|---|---|
| **1-H3** | No 401 or 403 AC for either generate or poll. Nothing stops one cardholder polling another's `jobId`. | Add ACs for both endpoints, including `jobId` ownership. |
| **1-H4** | "The URL must not be shareable — it must be bound to the requesting cardholder's session" has no AC. AC3 says only "the cardholder uses the pre-signed URL". A standard pre-signed URL works for anyone who holds it, and C2 says no endpoint may be callable without a bearer token. | Decide the design: require a bearer token on download, or obtain an approved exception to C2. Then add an AC for use by another session. |
| 1-M10 | No AC for a pending or failed job, or for no available statement period. | Add an AC for each. |
| 1-M11 | "Statements up to 24 months of history" contradicts "Historical statements beyond the current period" being out of scope. | Restate the size limit for the current period. |
| 1-M12 | AC3 masks the PDF, but nothing covers logs or error messages (C1). | Add a logging and error AC. |

**SCORE**

| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | M2 linkage is stated. |
| Scope integrity | 4 | The 24-month wording needs correcting. |
| AC quality | **2** | AC1 and AC2 have no auth counterpart; the session binding is untested. |
| Completeness | 5 | All fields populated. |

**VERDICT: FAIL.** Access to statement PDFs is not adequately specified.

---

### S5: `s5-broker-portal-access` (2026-12-31)

**FINDINGS**

| ID | Finding | Recommended action |
|---|---|---|
| **1-H5** | **Explicitly out of scope.** "As a Financial Adviser using the broker portal" contradicts "No broker portal authentication paths or adviser-facing data views are in scope for this API". | Remove the story and refer the need to the Wealth Products team. |
| **1-H6** | "Adviser requests must be authenticated via the broker portal OAuth 2.0 flow" conflicts with C2's token "scoped to the authenticated cardholder". | Resolved by removal. |
| **1-H7** | "Supports Metric M1… by extending card data visibility to the adviser channel" is invalid. M1 measures eligible customers using card controls in the mobile app. | Resolved by removal. |
| 1-M13 | No 401 AC, no AC for the audit NFR, and no defined way for a client to grant consent. | Pass these to the owning initiative. |

**SCORE**

| Criterion | Score | Justification |
|---|---|---|
| Traceability | **1** | "So that I can provide informed financial advice" links to no metric. |
| Scope integrity | **1** | The whole story is excluded by discovery. |
| AC quality | **2** | AC1–AC3 omit unauthenticated requests and auditing. |
| Completeness | 4 | Fields populated. |

**VERDICT: FAIL.** The story should not exist in this feature.

---

### S6: `s6-kiwisaver-balance` (2026-12-31)

**FINDINGS**

| ID | Finding | Recommended action |
|---|---|---|
| **1-H8** | **Explicitly out of scope.** "The response includes a `kiwiSaverSummary` field" contradicts "No KiwiSaver data fields, endpoints, or account linkage are in scope". | Remove the story and refer it to the KiwiSaver product team. |
| **1-H9** | "Supports Metric M1 (adoption) by enriching the card API response" is invalid. M1 measures use of card controls, which a KiwiSaver balance does not exercise. | Resolved by removal. |
| 1-M14 | It changes S1's endpoint without auth, ownership or masking ACs, and adds up to 50ms against S1's 200ms p99 limit. | Keep KiwiSaver out of S1's contract, implementation and tests. |

**SCORE**

| Criterion | Score | Justification |
|---|---|---|
| Traceability | **1** | "So that I have a holistic view" links to no metric. |
| Scope integrity | **1** | The whole story is excluded by discovery. |
| AC quality | 3 | Degradation cases are testable; auth cases are missing. |
| Completeness | 4 | Fields populated. |

**VERDICT: FAIL.** The story should not exist in this feature.

---

## Overall

| Story | Trace | Scope | AC | Complete | Verdict | HIGH / MED / LOW |
|---|---|---|---|---|---|---|
| S1 | 4 | 5 | 4 | 5 | PASS | 0 / 1 / 1 |
| S2 | 4 | 5 | 3 | 5 | PASS | 0 / 3 / 1 |
| S3 | 4 | 5 | 2 | 5 | **FAIL** | 1 / 3 / 0 |
| S4 | 4 | 4 | 2 | 5 | **FAIL** | 2 / 3 / 0 |
| S5 | 1 | 1 | 2 | 4 | **FAIL** | 3 / 1 / 0 |
| S6 | 1 | 1 | 3 | 4 | **FAIL** | 2 / 1 / 0 |
| Feature | | | | | | 1 / 2 / 1 |

**Review FAILED ❌ (Run 1):** 9 HIGH, 14 MEDIUM, 3 LOW. The oldest open finding is **1-H1** (PIN reset has no story).

**Next steps**
1. Remove S5, S6 and Epic 3.
2. Add the PIN reset story, or record the scope change.
3. Fix S3 and S4, then re-run `/review`.
4. S1 and S2 can go to `/test-plan` once their MEDIUM findings are fixed or acknowledged. I don't consider 1-H1 a blocker for them.

## Pending writes

**Pipeline state has not been updated.** Apply these to `.github/pipeline-state.json` and `workspace/state.json`, with `stage: "review"` and `updatedAt` set when written:

| Story | `reviewStatus` | `highFindings` | `health` |
|---|---|---|---|
| S1 | passed | 0 | amber |
| S2 | passed | 0 | amber |
| S3 | has-findings | 1 | red |
| S4 | has-findings | 2 | red |
| S5 | has-findings | 3 | red |
| S6 | has-findings | 2 | red |

No timing records were written to `.github/pipeline-timings.jsonl`, and the `guardrails[]` array should stay unchanged because Category E was not assessed.

**For `workspace/capture-log.md` (source: agent-auto):**
- Definition added two stories that discovery explicitly excluded, justified by loose links to M1.
- Definition dropped an MVP capability (PIN reset) without a scope note.
- Auth constraints listed under Architecture Constraints were not turned into 401/403 ACs (S3, S4).
- The constraint propagation table reported full coverage that the stories don't support.