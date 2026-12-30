# Review: Card Experience API, Run 1

I have no file access here, so I reviewed the pasted definition only and **saved nothing**. I couldn't check for previous reviews, so I'm treating this as Run 1. Discovery and benefit-metric details are taken from your header, not checked against the files.

## FINDINGS

### HIGH: must be resolved before /test-plan

**1-H1: S5 implements out-of-scope work (B)**
- **Line:** "I want to view a client's card balance and recent transaction summary via the card experience API"
- **Problem:** Discovery says: "No broker portal authentication paths or adviser-facing data views are in scope for this API." S5 delivers both, with no approved scope note.
- **Action:** Remove S5 and refer it to the Wealth Products team, or get the discovery scope change approved by Priya Nair and Marcus Webb.

**1-H2: S6 implements out-of-scope work (B)**
- **Line:** "the response includes a `kiwiSaverSummary` field containing `currentBalance` and `fundType`"
- **Problem:** Discovery says: "No KiwiSaver data fields, endpoints, or account linkage are in scope for this API phase." There is no approved scope note.
- **Action:** Remove S6 and refer it to the KiwiSaver product team, or get a discovery scope change approved. Epic 3 is empty if S5 and S6 both go.

**1-H3: S5 conflicts with constraint C2 (E)**
- **Line:** "authenticated via the broker portal OAuth 2.0 flow with `role: adviser`"
- **Problem:** C2 requires every endpoint to use a token "scoped to the authenticated cardholder". An adviser token isn't, yet the propagation summary marks S5 as C2 ✓.
- **Action:** Removing S5 resolves this. Keeping it requires an approved change to C2 as well as to scope.

**1-H4: PIN reset is missing (Epic 2, B)**
- **Line (discovery MVP item 3):** "freeze a card, unfreeze a card, and reset a card PIN via self-service"
- **Problem:** No story covers PIN reset, and S3 doesn't list it as excluded. The rubric has no explicit rule for dropped scope. I rated this HIGH because approved MVP scope would be silently lost.
- **Action:** Add a PIN reset story, or record an approved descope.

### MEDIUM

**1-M1: S3 and S4 have no ACs for authentication or card ownership (C)**
- **Problem:** Neither story has a 401 AC or a 403 AC for another cardholder's card. S4 also has no ownership check on polling `jobId`. S4 AC4's 403 covers URL expiry only.
- **Action:** Add 401 and 403 ACs to both, as S1 and S2 do.
- **Note:** The rubric puts this at MEDIUM, but I advise against acknowledging and proceeding. Tests derived from these ACs wouldn't catch someone freezing another customer's card or downloading their statement.

**1-M2: The constraint propagation summary is wrong (E)**
- **Line:** "All constraints propagated to all triggering stories."
- **Problem:** S3 is marked C1 ✓ but doesn't list C1 in its constraints. S6 is marked N/A but changes the endpoint that returns `cardNumberMasked`.
- **Action:** Add C1 to S3 and correct the table.

**1-M3: PAN masking is only partly covered by ACs (C)**
- **Problem:** S2 has no masking AC. S1 AC4 begins "Given a valid request is processed", which leaves out error paths, although C1 covers error messages. S4 has no AC for logs or errors.
- **Action:** Add response, log and error masking ACs to S2, extend S1 AC4 to failed requests, and add log and error coverage to S4.

**1-M4: `cardId` is undefined (S1–S5, E)**
- **Problem:** `cardId` appears in URL paths, which are commonly logged. If it is or contains the PAN, C1 is breached.
- **Action:** State that `cardId` is an opaque, non-PAN identifier.

**1-M5: S4's session binding is untested and unresolved (C)**
- **Line:** "it must be bound to the requesting cardholder's session"
- **Problem:** No AC covers this. Standard pre-signed URLs work for anyone holding them, so binding needs an extra mechanism.
- **Action:** Add an AC for use outside the session, and confirm the design approach.

**1-M6: S4 contradicts itself on statement range (D)**
- **Line:** "PDF must be ≤ 5MB for statements up to 24 months of history"
- **Problem:** The story and MVP cover the current period only, and S4 excludes "Historical statements beyond the current period".
- **Action:** Rewrite the NFR for a single statement period.

**1-M7: S4 is missing job states (C)**
- **Problem:** No AC covers a pending job, a failed job, or no available statement period.
- **Action:** Add one AC for each.

**1-M8: S3 doesn't define what HTTP 200 means (C)**
- **Line:** "returns HTTP 200 and the card status is updated to `frozen` in the core banking system within 5 seconds"
- **Problem:** The customer could be told the card is frozen before it is. Core banking failure or timeout has no defined response.
- **Action:** State whether 200 means confirmed or accepted, and add a failure AC.

**1-M9: Metric linkage is weak in S2, S4, S5 and S6 (A)**
- **Problem:** M2 counts calls about "card balance queries and transaction disputes".
  - **S2:** claims history queries, which M2 doesn't name.
  - **S4:** claims statement requests, which M2 doesn't count.
  - **S5 and S6:** claim M1, but neither adviser views nor KiwiSaver data increases customers' use of card controls.
- **Action:** Tie S2 explicitly to disputes. For S4, amend M2 or state that no current metric measures its benefit.

**1-M10: Stated requirements have no ACs (C)**
- **S1:** the 60 requests per minute limit and its response.
- **S2:** the 50-item page maximum and 60-second freshness.
- **S5:** read auditing and 401 handling.
- **Action:** Add ACs, or explicitly assign these to NFR tests.

### LOW

- **1-L1 (S3):** Unfreezing an already-active card has no AC, although transitions "must be idempotent".
- **1-L2 (S2):** Invalid cursor and last-page behaviour are undefined.
- **1-L3 (S2):** Complexity is 1, but the rationale says freshness "requires cache invalidation review". Reconsider the rating.
- **1-L4 (S1, S2):** The contact centre call rankings have no source.
- **1-L5 (S6):** The extra 50ms may breach S1's 200ms p99 on the same endpoint.

## SCORE

| Story | Traceability | Scope | AC quality | Completeness | Result |
|---|---|---|---|---|---|
| S1 Balance | 4 | 5 | 4 | 5 | PASS |
| S2 Transactions | 3 | 5 | 3 | 4 | PASS |
| S3 Freeze/unfreeze | 5 | 4 | 3 | 4 | PASS |
| S4 Statements | 3 | 4 | 3 | 3 | PASS |
| S5 Broker portal | **2** | **1** | 3 | 4 | **FAIL** |
| S6 KiwiSaver | **2** | **1** | 4 | 4 | **FAIL** |

**Main drivers**
- **S1:** unsourced call ranking, and masking and rate limit AC gaps.
- **S2:** loose M2 linkage, and no masking AC.
- **S3:** missing security ACs, and PIN reset not acknowledged.
- **S4:** M2 mismatch, missing ACs and the 24-month contradiction.
- **S5 and S6 traceability:** the failing lines are "extending card data visibility to the adviser channel" and "enriching the card API response". Neither describes card controls adoption.
- **S5 and S6 scope:** see 1-H1 and 1-H2.

**Categories E–H**
- **E (Architecture):** I couldn't check `architecture-guardrails.md` or the ADRs. The E findings use discovery constraints C1 and C2 only.
- **F, G, H (Fixture hygiene):** N/A, as no touched test files are listed.

## VERDICT

**Review FAILED ❌ (Run 1):** 4 HIGH, 10 MEDIUM and 5 LOW findings. S5 and S6 breach approved scope, and PIN reset is missing.

- **S1 and S2:** can go to /test-plan once their MEDIUM findings are fixed or acknowledged in /decisions.
- **S3 and S4:** no HIGH findings, but fix 1-M1 first.
- **S5 and S6:** blocked.
- **Epic 2:** incomplete until 1-H4 is resolved.

**Pipeline state not updated.** The per-story review files, `pipeline-state.json`, `workspace/state.json`, timing records and capture log still need to be written.

**Decisions needed**
1. Should S5 and S6 be removed? I recommend yes, as both belong to other teams.
2. Should PIN reset be added as its own story or formally descoped? I recommend a separate story, because its security needs differ from freeze and unfreeze.

Once you've decided, I can draft the PIN reset story and replacement ACs for S1–S4 for you to apply before the re-review.