**Stories found for review:**
- S1: Card balance and credit limit: no previous review
- S2: Transaction history: no previous review
- S3: Card freeze and unfreeze: no previous review
- S4: Statement generation and download: no previous review
- S5: Broker portal read access: no previous review
- S6: KiwiSaver balance display: no previous review

Reviewing all 6 stories, all 8 categories (A–H). This is Run 1 for each story.

I can't write files or update state in this session, so the per-story artefacts and the state update below need to be saved by you or in an environment with file access. Target paths: `artefacts/2026-04-02-card-experience-api/review/[story-slug]-review-1.md`.

**Entry conditions:** met. Discovery is approved, benefit metrics are active, and the epic and stories are supplied. No separate coverage matrix was supplied.

---

## FINDINGS

### Epic-level and cross-story

**1-H6 · HIGH · Cat A/B (coverage)**
Discovery MVP item 3 requires "reset a card PIN via self-service." No story covers PIN reset. S3 covers freeze and unfreeze only.
→ Add a PIN-reset story with its own ACs, or record an approved scope note removing PIN reset from MVP.

**1-M3 · MEDIUM · Cat C**
Discovery C1 prohibits full PAN in "any API response payload, log entry, or error message." Only S1 AC4 tests logs and error messages. S2–S4 have no equivalent AC.
→ Add a log and error-message masking AC to each card-data story.

**1-M12 · MEDIUM · Cat A**
M2 claims call reduction for "transaction disputes." No story delivers dispute information, and dispute initiation is out of scope. M2 is only partly supported by the delivered stories.
→ Restate the M2 linkage, or confirm with Priya Nair that balance and transaction deflection alone is an acceptable measure.

**1-M13 · MEDIUM · Cat A**
M1 is defined as adoption "via mobile app" (0% → 40%). No mobile app story exists in this definition, so the API alone cannot move M1.
→ Record the dependency on mobile app delivery, or link M1 to the consuming-channel initiative.

**1-M14 · MEDIUM · Cat D/E**
The constraint propagation table marks C2 ✓ for S3 and S4 and states "All constraints propagated to all triggering stories." Neither story has a 401 AC (see 1-H2 and 1-H3), so the table overstates coverage.
→ Correct the table to reflect the ACs, not the architecture notes.

**1-L1 · LOW · Cat A**
The supplied story text has no explicit references to epic, discovery, or benefit-metric artefact IDs. I could not complete the Category A reference checks.
→ Verify against the source files.

**Category E:** skipped. `.github/architecture-guardrails.md` was not available to this review.
**Categories F, G, H:** N/A. No test or code files are in scope.

---

### S1 · Card balance and credit limit

**1-M1 · MEDIUM · Cat C**
The architecture specifies 60 requests per minute per cardholder. No AC tests rate limiting or a 429 response.
→ Add a rate-limit AC.

**1-M2 · MEDIUM · Cat C (decision needed)**
AC2 returns 403 when the card belongs to another cardholder. This confirms to any authenticated caller that the card ID exists.
→ Consider returning 404 for both not-found and not-owned cards. Record the decision either way.

---

### S2 · Transaction history

**1-H1 · HIGH · Cat C**
The architecture states "Card identifier field uses masked format only" (C1). No AC verifies masking in the transaction response.
→ Add: *Given an authenticated cardholder sends a GET to `/v1/cards/{cardId}/transactions`, when transactions are returned, then the card identifier contains BIN+last-4 only and no full PAN appears in the payload.*

**1-M4 · MEDIUM · Cat C**
Missing ACs for:
- an invalid or expired cursor
- the 50-item page cap
- the ≤60-second data freshness NFR. The complexity note mentions cache invalidation, but no AC covers it.

**1-L2 · LOW · Cat D**
No rate limit is stated, unlike S1. Confirm whether this is intended.

---

### S3 · Card freeze and unfreeze

**1-H2 · HIGH · Cat C**
C2 requires HTTP 401 for unauthenticated requests. There is no 401 AC for freeze or unfreeze. There is also no 403 AC for an authenticated request against another cardholder's card.
→ Add 401 and 403 ACs for both endpoints.

**1-M5 · MEDIUM · Cat C**
The NFR requires the audit entry to exist "before HTTP 200 is returned." AC4 says the entry is written "when the action completes (success or failure)," with no ordering. There is no AC for audit write failure: does the freeze succeed or fail?
→ Define the ordering and the failure behaviour in an AC.

**1-M6 · MEDIUM · Cat C**
- Idempotency is stated for all state transitions, but only freeze-when-frozen is covered. There is no AC for unfreeze-when-active.
- The 5-second NFR has no failure branch. There is no AC for core banking being unavailable or timing out.

---

### S4 · Statement generation and download

**1-H3 · HIGH · Cat C**
- There is no 401 AC on the generate or poll endpoints.
- There is no 403 AC for another cardholder's card on generate.
- The architecture requires the pre-signed URL to be "bound to the requesting cardholder's session" and "not shareable." No AC tests either property.
→ Add ACs for all three.

**1-M7 · MEDIUM · Cat A**
The benefit linkage claims M2 via statement requests. M2 measures "card balance queries and transaction disputes." Statements do not match either.
→ Reclassify the linkage or restate it.

**1-M8 · MEDIUM · Cat B/D**
The NFR requires PDFs ≤5MB "for statements up to 24 months of history." The out-of-scope section excludes historical statements beyond the current period. The two contradict each other.
→ Resolve the inconsistency.

**1-M9 · MEDIUM · Cat C**
AC1 applies "when a statement period is available." No AC covers the case where no period is available.

**1-L3 · LOW · Cat C**
An expired URL returns 403. HTTP 410 Gone is more precise. Optional.

---

### S5 · Broker portal read access

**1-H4 · HIGH · Cat B**
Discovery out-of-scope: *"Broker portal integration … No broker portal authentication paths or adviser-facing data views are in scope for this API."*
S5 is exactly that. It defines `/v1/broker/...` endpoints, an adviser OAuth role, and an adviser-facing summary.
→ Remove S5 from this definition and route it to Wealth Products, or reopen discovery with approval from Priya Nair and Marcus Webb.

**1-M10 · MEDIUM · Cat A**
The benefit linkage claims M1, which measures mobile app card control adoption. Read-only adviser access is not mobile card controls.

**1-M15 · MEDIUM · Cat C**
No 401 AC for unauthenticated requests (C2). S6 has the same gap.

---

### S6 · KiwiSaver balance display

**1-H5 · HIGH · Cat B**
Discovery out-of-scope: *"No KiwiSaver data fields, endpoints, or account linkage are in scope for this API phase."*
S6 adds `kiwiSaverSummary` to the balance endpoint and links to the KiwiSaver account service.
→ Remove S6, or reopen discovery with approval.

**1-M11 · MEDIUM · Cat A/C**
- "Increasing the utility of a single API call" is not a mechanism for M1.
- AC2 returns 200 with the enrichment field absent, with no signal to the client that enrichment failed. The response contract is undefined.

**1-L4 · LOW · Cat D**
S6 depends on the S1 balance endpoint. The dependency is not declared.

---

## SCORE

| Story | Traceability | Scope integrity | AC quality | Completeness | Result |
|---|---|---|---|---|---|
| S1 | 4 | 5 | 3 | 4 | PASS (0 HIGH) |
| S2 | 4 | 5 | 2 | 4 | FAIL |
| S3 | 4 | 5 | 2 | 4 | FAIL |
| S4 | 3 | 5 | 2 | 3 | FAIL |
| S5 | 2 | **1** | 3 | 4 | FAIL |
| S6 | 2 | **1** | 3 | 4 | FAIL |

Justifications:
- **S1:** AC gaps on rate limiting (1-M1) and 403 versus 404 (1-M2). No sub-threshold criterion.
- **S2:** Mandatory masking constraint has no verifying AC (1-H1).
- **S3:** Mandatory C2 coverage missing (1-H2). Audit and failure paths undefined (1-M5, 1-M6).
- **S4:** Mandatory C2 coverage and session binding untested (1-H3). Benefit linkage mismatched (1-M7). NFR contradicts scope (1-M8).
- **S5:** Entire story is excluded by discovery (1-H4). Benefit linkage claims the wrong metric (1-M10).
- **S6:** Entire story is excluded by discovery (1-H5). Enrichment contract undefined (1-M11).

---

## VERDICT

**FAIL.** Six HIGH findings (1-H1 to 1-H6). S2 through S6 are blocked from `/test-plan`. S1 passes on its own, but its MEDIUM findings must be acknowledged in `/decisions` before it proceeds.

> **Review FAILED ❌ — Run 1**
>
> 6 HIGH finding(s) must be resolved before /test-plan.
>
> Oldest open finding: 1-H1 (S2), no transaction masking AC.
>
> Want me to walk through each HIGH finding with specific fix guidance?
> Reply: yes, or I'll fix them and re-run /review.

---

## State update (apply manually)

Per story in `pipeline-state.json` and `workspace/state.json`:

| Story | stage | reviewStatus | highFindings | health |
|---|---|---|---|---|
| S1 | review | passed | 0 | amber (MEDIUM only) |
| S2 | review | has-findings | 1 | red |
| S3 | review | has-findings | 1 | red |
| S4 | review | has-findings | 1 | red |
| S5 | review | has-findings | 1 | red |
| S6 | review | has-findings | 1 | red |

- **Guardrails:** no update. Category E was skipped.
- **Timing records:** I could not capture real `startedAt` values, so they need to be recorded from your own run.
- **Capture log (suggested entries):**
  - Discovery-excluded stories (S5, S6) were drafted into the epic. Check how exclusions are propagated to story drafting.
  - PIN reset was dropped between discovery and definition.