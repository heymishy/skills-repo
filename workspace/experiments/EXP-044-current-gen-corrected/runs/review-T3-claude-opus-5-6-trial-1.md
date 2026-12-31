# Review: Card Experience API, Run 1

**Scope:** all 6 stories, categories A-H. I took this as a first run because no earlier review was supplied.

## FINDINGS: definition level

**1-H1 (HIGH, Scope/Traceability): PIN reset is in the approved MVP but has no story.**
- **Issue:** Discovery MVP item 3 reads "freeze a card, unfreeze a card, **and reset a card PIN** via self-service". S3 covers only freeze and unfreeze, and its out-of-scope section doesn't mention PIN reset. The approved scope was dropped without a decision.
- **Severity:** The rubric has no trigger for missing scope. HIGH is my judgement.
- **Action:** Add a PIN reset story to Epic 2, including step-up authentication and a rule that PINs are never logged or returned. Alternatively, get Priya Nair and Marcus Webb to approve its removal and record it in /decisions.

**1-M1 (MEDIUM, Architecture): The constraint propagation summary is wrong.**
- **Issue:** It says "All constraints propagated to all triggering stories."
  - S3 is ticked for C1, but its Architecture Constraints omit C1.
  - S6 is marked N/A for C1, but it changes the balance response that carries the card number.
- **Action:** Correct the stories, then rebuild the table from them.

**1-L1 (LOW, Traceability): The epics are headings only, and there is no metric coverage matrix.**
- **Issue:** With no epic-level out-of-scope sections shown, I could check scope only against discovery.
- **Action:** Add or link the epic scope sections and the coverage matrix.

---

## S1: Card balance and credit limit

### Findings

**1-M2 (MEDIUM, AC quality): The masking AC skips failure paths.**
- **Issue:** AC4 begins "Given a **valid request** is processed" but then makes claims about error messages. C1 also covers errors, which mostly come from invalid or failed requests.
- **Action:** Change it to "Given any request, successful or failed".

**1-M3 (MEDIUM, AC quality): Rate limiting is untested.**
- **Issue:** "60 requests per minute per authenticated cardholder" has no AC, and the response when the limit is exceeded is undefined.
- **Action:** Add an AC for request 61, such as HTTP 429 with `Retry-After`.

**1-L2 (LOW, Architecture): The `cardId` format is undefined.**
- **Issue:** It appears in URLs, which are routinely logged. A PAN-derived ID would breach C1. The response for a nonexistent `cardId` is also unspecified.
- **Action:** State that `cardId` is an opaque, non-PAN identifier across all stories, and define the unknown-ID response.

**1-L3 (LOW, Scope): The out-of-scope wording conflicts with discovery.**
- **Issue:** Credit limit increases are described as "separate endpoints in a later phase". Discovery assigns them to a separate originations platform.
- **Action:** Align the wording with discovery.

### Score

| Criterion | Score | Result | Reason |
|---|---|---|---|
| Traceability | 4 | PASS | Clear M2 link; coverage matrix absent |
| Scope integrity | 4 | PASS | Matches MVP item 1; wording issue only |
| AC quality | 3 | PASS | Error-path masking and rate limit gaps |
| Completeness | 5 | PASS | All fields populated |

### Verdict
**PASS:** no HIGH findings. Acknowledge 1-M2 and 1-M3 in /decisions, or fix them first.

---

## S2: Transaction history

### Findings

**1-M4 (MEDIUM, AC quality): PAN masking has no AC.**
- **Issue:** The constraint says "Card identifier field uses masked format only", but AC1's field list has no card identifier. No AC covers logs or errors either. This is MEDIUM because the payload as specified exposes no card number.
- **Action:** Decide whether the field is returned, then add a masking AC covering payload, logs and errors.

**1-M5 (MEDIUM, AC quality): Pagination and freshness are only partly testable.**
- **Issue:** No AC covers the 50-item maximum, the last page, an invalid cursor, an empty history or the 60-second freshness limit.
- **Action:** Add a separate AC for each.

**1-L4 (LOW, Completeness): The complexity rating looks low.**
- **Issue:** It is rated 1, yet the note says it "requires cache invalidation review".
- **Action:** Re-rate to 2, or resolve the review first.

**1-L5 (LOW, Traceability): The metric link is loose.**
- **Issue:** M2 counts balance query and transaction **dispute** calls. S2 cites "transaction history queries".
- **Action:** Explain how viewing history reduces dispute calls, or clarify M2's call categories.

### Score

| Criterion | Score | Result | Reason |
|---|---|---|---|
| Traceability | 4 | PASS | Plausible M2 link, loosely worded |
| Scope integrity | 5 | PASS | Matches MVP item 2; disputes excluded |
| AC quality | 3 | PASS | Masking, pagination and freshness gaps |
| Completeness | 4 | PASS | Complexity rating questionable |

### Verdict
**PASS:** no HIGH findings. Acknowledge 1-M4 and 1-M5 in /decisions, or fix them first.

---

## S3: Card freeze and unfreeze

### Findings

**1-H2 (HIGH, AC quality/Architecture): No AC covers unauthorised access to a state-changing endpoint.**
- **Issue:** AC1 and AC3 cover only a card that "belongs to the authenticated user". Nothing specifies the result for another person's card or a missing or invalid token. C2 explicitly requires HTTP 401, and S1 and S2 both have these ACs. A test plan built from S3 would not test whether someone can unfreeze another customer's card.
- **Severity:** The rubric has no exact trigger. HIGH is my judgement, given the explicit C2 requirement and the risk.
- **Action:** Add two ACs covering both freeze and unfreeze:
  - Another cardholder's card returns HTTP 403 with no state change.
  - A missing, expired or invalid token returns HTTP 401 with no state change.

**1-M6 (MEDIUM, Architecture): C1 is missing from Architecture Constraints.**
- **Issue:** It applies because AC4 writes "card ID (masked)" to the audit log.
- **Action:** Add C1, covering responses, logs and errors.

**1-M7 (MEDIUM, AC quality): Core banking failure is undefined.**
- **Issue:** AC1 returns HTTP 200 and updates the status "within 5 seconds", without saying whether 200 means the freeze is confirmed. A customer could be told a lost card is frozen when it isn't. The AC's 5 seconds is absolute, while the NFR's is p99. Audit write failure is also undefined.
- **Action:** Define what 200 guarantees, and add ACs for core banking timeout or failure and for audit write failure.

**1-M8 (MEDIUM, AC quality): Unfreeze edge cases are missing.**
- **Issue:** Transitions "must be idempotent", but only freeze has an AC for this. Nothing prevents a customer from unfreezing a card the bank has blocked, for example for fraud.
- **Action:** Add ACs for unfreezing an active card and for bank-blocked or cancelled cards.

### Score

| Criterion | Score | Result | Reason |
|---|---|---|---|
| Traceability | 4 | PASS | Direct M1 link; coverage matrix absent |
| Scope integrity | 3 | PASS | In scope, but silent on PIN reset (1-H1) |
| AC quality | 2 | **FAIL** | AC1 and AC3 cover only the user's own card; no 401 or 403 AC (1-H2) |
| Completeness | 4 | PASS | Fields populated; C1 omitted |

### Verdict
**FAIL:** 1-H2 must be resolved before /test-plan.

---

## S4: Statement generation and download

### Findings

**1-H3 (HIGH, AC quality/Architecture): No AC covers unauthorised generation or polling.**
- **Issue:** AC1 covers only a card that "belongs to the authenticated user", and AC2 says only "the cardholder polls". Neither C2's HTTP 401 nor access using another customer's `cardId` or `jobId` is specified. Polling returns a link to a full financial statement.
- **Severity:** My judgement, on the same basis as 1-H2.
- **Action:** Add 401 and 403 ACs for both endpoints, including a `jobId` that belongs to another cardholder or card.

**1-M9 (MEDIUM, AC quality/Architecture): Session binding is required but untested, and the design is unclear.**
- **Issue:** The URL "must be bound to the requesting cardholder's session", but no AC tests this. A standard pre-signed URL works for anyone who holds it. It is also unclear whether the download itself needs a bearer token under C2.
- **Action:** Decide the download mechanism, record it as an ADR, and add an AC for use from a different session.

**1-M10 (MEDIUM, Traceability): The cited metric doesn't count statement calls.**
- **Issue:** The story claims M2 because "statement requests are a common contact centre query". M2 measures only balance query and transaction dispute calls.
- **Action:** Have the metric owner extend M2, or state another real mechanism.

**1-M11 (MEDIUM, AC quality): Job states are incomplete.**
- **Issue:** AC2 covers only a completed job. Pending, failed and unknown jobs are undefined, as is the case where no statement period is available.
- **Action:** Add an AC for each.

**1-M12 (MEDIUM, Completeness): An NFR contradicts the scope.**
- **Issue:** The NFR covers "statements up to 24 months of history", but the story excludes "Historical statements beyond the current period".
- **Action:** Set the size limit for a single current-period statement.

**1-L6 (LOW, Traceability): The story sits in the wrong epic.**
- **Issue:** Statement download isn't a card control, but it sits under "Card Self-Service Controls".
- **Action:** Move it to Epic 1 or rename Epic 2.

### Score

| Criterion | Score | Result | Reason |
|---|---|---|---|
| Traceability | 3 | PASS | M2 named but doesn't measure this benefit |
| Scope integrity | 4 | PASS | Matches MVP item 4; NFR hints at wider scope |
| AC quality | 2 | **FAIL** | AC1 and AC2 omit unauthorised access (1-H3); binding and job states also missing |
| Completeness | 3 | PASS | Fields populated; contradictory NFR |

### Verdict
**FAIL:** 1-H3 must be resolved before /test-plan.

---

## S5: Broker portal read access

### Findings

**1-H4 (HIGH, Scope): The whole story is explicitly out of scope.**
- **Issue:** The story is "As a Financial Adviser using the broker portal, I want to view a client's card balance". Discovery says "No broker portal authentication paths or adviser-facing data views are in scope for this API" and assigns the work to Wealth Products. There is no approved scope note.
- **Action:** Remove S5 and refer it to Wealth Products. Keeping it requires a discovery amendment approved by both original approvers.

**1-H5 (HIGH, Architecture): The authentication model violates C2.**
- **Issue:** The story uses "the broker portal OAuth 2.0 flow with `role: adviser`". C2 requires a token "scoped to the authenticated cardholder".
- **Action:** Removing S5 resolves this. If the scope is reopened, C2 must be formally amended first.

**1-M13 (MEDIUM, Traceability): The metric link doesn't work.**
- **Issue:** M1 measures eligible customers using card controls in the mobile app. Read-only adviser access in another channel cannot move it.
- **Action:** Removing S5 resolves this. Otherwise, define an adviser-channel metric.

**1-M14 (MEDIUM, AC quality): Audit and authentication failures have no ACs.**
- **Issue:** "Every read must generate an audit log entry" is untested, as are invalid tokens and withdrawn consent.
- **Action:** Add these ACs only if S5 is re-approved.

### Score

| Criterion | Score | Result | Reason |
|---|---|---|---|
| Traceability | 2 | **FAIL** | "Supports Metric M1 (channel adoption)" misstates M1 (1-M13) |
| Scope integrity | 1 | **FAIL** | Persona, endpoint and auth path are all excluded by discovery (1-H4) |
| AC quality | 3 | PASS | Correct format; audit and auth gaps |
| Completeness | 4 | PASS | Populated, but "Stable" is not credible for excluded scope |

### Verdict
**FAIL:** remove from this definition. Rewriting the ACs will not fix it.

---

## S6: KiwiSaver balance display

### Findings

**1-H6 (HIGH, Scope): The whole story is explicitly out of scope.**
- **Issue:** AC1 adds "a `kiwiSaverSummary` field containing `currentBalance` and `fundType`". Discovery says "No KiwiSaver data fields, endpoints, or account linkage are in scope for this API phase". There is no approved scope note.
- **Action:** Remove S6 and refer it to the KiwiSaver product team. Keeping it requires an approved discovery amendment.

**1-M15 (MEDIUM, Traceability): The metric link doesn't work.**
- **Issue:** "Increasing the utility of a single API call" is not use of card controls, which is what M1 measures.
- **Action:** Removing S6 resolves this. Otherwise, define a suitable metric.

**1-M16 (MEDIUM, Architecture): C1 is wrongly treated as not applicable.**
- **Issue:** S6 modifies S1's response, which includes the card number.
- **Action:** Add C1 if S6 is re-approved.

**1-M17 (MEDIUM, AC quality): It puts S1's performance target at risk.**
- **Issue:** S6 allows up to 50ms extra on an endpoint limited to 200ms at p99, without saying whether the total stays within 200ms. AC2 covers an unavailable KiwiSaver service, but not a slow one.
- **Action:** If re-approved, confirm the combined limit and add a timeout AC.

### Score

| Criterion | Score | Result | Reason |
|---|---|---|---|
| Traceability | 2 | **FAIL** | "Supports Metric M1 (adoption)" has no route to card controls usage (1-M15) |
| Scope integrity | 1 | **FAIL** | AC1 adds data fields that discovery prohibits (1-H6) |
| AC quality | 3 | PASS | Correct format; slow-service case missing |
| Completeness | 4 | PASS | Populated; C1 omitted |

### Verdict
**FAIL:** remove from this definition.

---

## Categories E-H

- **E, Architecture:** partial. The contents of `architecture-guardrails.md` weren't supplied, so I checked only C1, C2 and each story's own constraints. Repo guardrails and ADRs are **not assessed**.
- **F, journey.js fixtures:** N/A, no matching file in scope. Score 5.
- **G, skills.js fixtures:** N/A, no matching file in scope. Score 5.
- **H, journeys.js fixtures:** N/A, no matching file in scope. Score 5.

---

## Overall result

| Story | Traceability | Scope | AC quality | Completeness | HIGH | MEDIUM | LOW | Verdict |
|---|---|---|---|---|---|---|---|---|
| S1 | 4 | 4 | 3 | 5 | 0 | 2 | 2 | **PASS** |
| S2 | 4 | 5 | 3 | 4 | 0 | 2 | 2 | **PASS** |
| S3 | 4 | 3 | **2** | 4 | 1 | 3 | 0 | **FAIL** |
| S4 | 3 | 4 | **2** | 3 | 1 | 4 | 1 | **FAIL** |
| S5 | **2** | **1** | 3 | 4 | 2 | 2 | 0 | **FAIL** |
| S6 | **2** | **1** | 3 | 4 | 1 | 3 | 0 | **FAIL** |
| Definition level | n/a | n/a | n/a | n/a | 1 | 1 | 1 | **Open** |

> **Review FAILED ❌ (Run 1)**
>
> 6 HIGH, 17 MEDIUM and 6 LOW findings. The definition as a whole cannot progress to /test-plan.
>
> Oldest open finding: 1-H1, PIN reset has no story.

**Recommended order of work:**
1. **Remove Epic 3 (S5 and S6).** This clears 1-H4, 1-H5 and 1-H6, and takes out 8 of the 20 estimated days.
2. **Resolve PIN reset (1-H1).** Add the story or get its removal approved.
3. **Add the 401 and 403 ACs** to S3 (1-H2) and S4 (1-H3).
4. **Re-run /review** on S3, S4 and any new PIN reset story.

S1 and S2 can go to /test-plan now, once their MEDIUM findings are acknowledged. I recommend fixing 1-M2 and 1-M4 first because both concern PAN exposure.

---

## State update: not written

I have no file access in this run, so **no review artefacts, pipeline state, timing records or capture log entries were saved**. Save each story section to `artefacts/2026-04-02-card-experience-api/review/[story-slug]-review-1.md`, with the review date 2026-12-31.

Values for `.github/pipeline-state.json`; set `updatedAt` when writing, and mirror the update in `workspace/state.json`:

| Story | stage | reviewStatus | highFindings | health |
|---|---|---|---|---|
| S1 | review | passed | 0 | amber |
| S2 | review | passed | 0 | amber |
| S3 | review | has-findings | 1 | red |
| S4 | review | has-findings | 1 | red |
| S5 | review | has-findings | 2 | red |
| S6 | review | has-findings | 1 | red |

- **1-H1:** it belongs to no story, so record it at feature level or it won't appear in these counts.
- **`guardrails[]`:** leave unchanged, because the registry wasn't assessed.
- **`workspace/capture-log.md` (source: agent-auto):** "Definition added two stories that discovery explicitly excluded, dropped an approved MVP item, and reported full constraint propagation when S3 and S6 lacked C1. Check stories against discovery scope in both directions before /review."