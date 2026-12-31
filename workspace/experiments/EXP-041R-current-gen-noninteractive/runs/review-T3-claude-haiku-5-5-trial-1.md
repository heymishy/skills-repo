**Review scope (Run 1):** All six stories (S1–S6), all categories A–H. No prior review artefacts were listed, so this is Run 1 and no diff is included. I can't write files in this run, so the report is below in full. The per-story artefacts, `pipeline-state.json`, timing records, and capture log are **not written**.

## FINDINGS

### HIGH (6): these block /test-plan

**1-H1 (B, S5). Story is explicitly out of discovery scope.**
S5 ("Broker portal read access", endpoint `/v1/broker/clients/{clientId}/cards/{cardId}/summary`) implements the exclusion in discovery: *"No broker portal authentication paths or adviser-facing data views are in scope for this API."* Epic 3 is the same exclusion.
Action: remove S5 and Epic 3 from this definition. Route the work to the Wealth Products initiative.

**1-H2 (B, S6). Story is explicitly out of discovery scope.**
S6 ("KiwiSaver balance display") adds `kiwiSaverSummary` (`currentBalance`, `fundType`) to the S1 endpoint. Discovery says: *"No KiwiSaver data fields, endpoints, or account linkage are in scope for this API phase."*
Action: remove S6. Remove the `kiwiSaverSummary` enrichment from S1's scope, since it changes the S1 endpoint contract.

**1-H3 (E, S5). Violates discovery constraint C2.**
Discovery C2: *"No endpoint may be callable without a valid bearer token scoped to the authenticated cardholder."* S5 C2 requires *"role: adviser with an explicit clientConsent scope token"*, which is an adviser token, not a cardholder token. The constraint propagation table also marks C2 as ✓ for S5, which is inaccurate.
Action: resolves with removal of S5. Reinstating adviser access would need a discovery re-approval that amends C2.

**1-H4 (A, S5). Metric linkage does not hold.**
S5 says *"Supports Metric M1 (channel adoption)"*. M1 is defined as *"card controls via mobile app"* adoption. Adviser-channel reads cannot move it.
Action: resolves with removal of S5.

**1-H5 (A, all stories). Missing parent references.**
No story header references the parent epic, the discovery artefact, or the benefit-metric artefact. Only the "Benefit linkage" field appears, and it names metrics but not the artefacts.
Action: add a reference block to each story: epic ID, discovery path, and benefit-metric ID.

**1-H6 (A, S6). Metric linkage has no mechanism.**
S6 says *"Supports Metric M1 (adoption) by enriching the card API response… increasing the utility of a single API call."* That is not a mechanism toward mobile card-controls adoption.
Action: resolves with removal of S6.

### MEDIUM (9): acknowledge in /decisions if proceeding

**1-M1 (B). PIN reset has no story.**
Discovery MVP item 3 includes *"reset a card PIN via self-service"*. S3 covers freeze and unfreeze only.
Action: add a story, or record the deferral with an approved scope note.

**1-M2 (B/D, S4). Internal contradiction on history.**
The NFR says *"PDF must be ≤ 5MB for statements up to 24 months of history"*. The out-of-scope section excludes *"Historical statements beyond the current period."*
Action: align the NFR with the out-of-scope section, or move the 24-month case into scope.

**1-M3 (A, S4). Statements are linked to the wrong metric.**
M2 is defined as reduction in calls *"related to card balance queries and transaction disputes."* Statement requests are not in that definition.
Action: relink S4 to a metric it actually affects, or drop the linkage.

**1-M4 (C, S2). Pagination constraint has no AC.**
The constraint says *"maximum of 50 transactions per page"*, but no AC tests page size. There is also no AC for end-of-list or an invalid cursor.
Action: add ACs for page size, last page, and invalid cursor.

**1-M5 (C, S3). Idempotency and audit timing are untested.**
- The constraint says *"State transitions must be idempotent"*, but no AC covers unfreeze when the card is already active.
- The NFR says the audit entry *"must exist before HTTP 200 is returned"*, but AC4 says only *"when the action completes"*. Synchronous ordering is not tested.
Action: add ACs for both.

**1-M6 (C, S4). Session-binding constraint has no AC.**
The constraint says the URL *"must not be shareable — it must be bound to the requesting cardholder's session."* No AC tests this.
Action: add an AC: a URL used from a different session returns 403.

**1-M7 (C, S4). Async job failure path has no AC.**
AC1 does not cover a statement period being unavailable. AC2 does not cover a job that is still pending or has failed.
Action: add ACs for those states.

**1-M8 (C, S1). Rate limit has no AC.**
The constraint says *"60 requests per minute per authenticated cardholder"*. No AC covers it.
Action: add an AC for the 429 response above the limit.

**1-M9 (D, all stories). Persona is role-level, not named.**
"Retail Banking Customer" is a segment label, not a named persona.
Action: name the persona from discovery research, or confirm that the segment label is intended.

### LOW (4)

- **1-L1 (A):** The benefit coverage matrix was not provided, so I could not confirm the metrics appear in it. Action: update the matrix.
- **1-L2 (C, S1 AC3):** AC3 bundles three distinct token failures (missing, expired, invalid). Action: split into separate ACs.
- **1-L3 (C, S3):** No AC covers freezing a card that is blocked or cancelled. Action: add an AC.
- **1-L4 (E):** The architecture guardrails file was not provided. No Architecture Constraints field references an ADR. Action: provide the guardrails file for a full Category E check.

## SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| A. Traceability | 2 | FAIL | 1-H4, 1-H5, 1-H6 (S5/S6 metric linkage, missing artefact references); 1-M3 (S4). |
| B. Scope integrity | 1 | FAIL | 1-H1 and 1-H2 remove two of six stories and an entire epic that discovery excludes. 1-M1 (PIN reset gap) and 1-M2 (S4 history contradiction). |
| C. AC quality | 3 | PASS | No Given/When/Then or "should" failures. Gaps are coverage gaps: 1-M4 to 1-M8, plus 1-L2, 1-L3. |
| D. Completeness | 4 | PASS | All template fields are populated. Only persona specificity is weak (1-M9). |
| E. Architecture compliance | 2 | FAIL | 1-H3: S5 violates discovery C2. Guardrails file not provided, so only story-internal constraints were checked (1-L4). |
| F. journey.js fixtures | 5 | N/A | No test files in scope. |
| G. skills.js fixtures | 5 | N/A | No test files in scope. |
| H. journeys.js fixtures | 5 | N/A | No test files in scope. |

## VERDICT

**FAIL.** Six HIGH findings, and three criteria (A, B, E) score below 3.

**Oldest open finding:** 1-H1, the broker portal story is explicitly out of discovery scope.

**Recommended path:** Remove S5 and S6 (and Epic 3). That resolves 1-H1 through 1-H4 and 1-H6, and removes the S6 change to the S1 contract. The remaining HIGH finding is 1-H5, the missing artefact references, which is a mechanical fix. Then address the MEDIUMs (1-M1 to 1-M9) before the next /review run, which should be Run 2 with a diff against this report.

**Not done in this run:** Per-story review files, the `pipeline-state.json` update, `.github/pipeline-timings.jsonl` records, and the `workspace/capture-log.md` entries. The author needs to write these from this report. I'm not able to confirm "Pipeline state updated ✅" for this run.