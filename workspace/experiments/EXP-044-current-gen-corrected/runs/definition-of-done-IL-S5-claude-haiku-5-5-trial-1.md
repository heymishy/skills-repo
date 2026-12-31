# Definition of Done: crm.4, Enforce transcript PII retention policy

**Verdict: COMPLETE WITH DEVIATIONS ⚠️**

This run used eval mode: the inline bundle was treated as the entry-condition evidence, the interactive confirmation was skipped, and no artefact file was saved and no pipeline state was updated. I have no tools in this session, so I could not run `gh`, `scripts/check-source-issue-closure.js`, or `npm test`. I relied on the pasted test output and PR summary.

**PR:** #221, merged. **ACs to check:** 3. **NFRs:** NFR-1. **Tests from plan:** 8 of 8 passing per the pasted run.

---

## AC coverage

| AC | Status | Verification strength | Evidence |
|----|--------|-----------------------|----------|
| AC1: PII fields redacted to `[REDACTED]` for records > 90 days; non-PII preserved | ⚠️ Deviation | `unit` | T1, T2, T3 pass. T1 redacts a record at exactly 90 days, so the implementation uses ≥ 90, not the AC's "> 90". |
| AC2: Records > 365 days purged entirely | ⚠️ Deviation | `unit` | T4, T5 pass. T4 purges a record at exactly 365 days, so the implementation uses ≥ 365, not "> 365". |
| AC3: Audit entry per acted-upon record (`recordId`, `action`, `timestamp`, `triggerAgeDays`) | ✅ | `unit` | T6, T7, T8 pass. |

**Deviation (AC1, AC2): threshold boundary.** The AC wording says strictly greater than 90 and 365 days. NFR-1 and the tests say exactly 90 and 365 days are acted on. The NFR and the tests agree with each other, but both disagree with the AC text. The implementation matches the NFR. The AC text needs to be corrected, or the difference needs a RISK-ACCEPT in `/decisions`. Recommended option: the story owner confirms that the inclusive boundary is intended, then amends the AC wording to "≥ 90 days" and "≥ 365 days". Non-interactive run, so I have not made that decision.

**Scenario S4 (thresholds not configurable):** PASS, consistent with C4 (PIA-2026-14).

**Verification-strength note:** All evidence is `unit`, against the in-memory `transcript-store` and `retention-audit-store`. The tests prove the logic. They do not prove durable storage or behaviour under a real schedule. The UI-evidence gate does not apply, because no AC is browser-observable.

---

## Out-of-scope check

No violations found in the diff summary. The consent workflow, Cosmos DB migration, CRM attachment redaction, configurable thresholds, and CRM adapter changes are all absent. Scheduling (crm.5) is intentionally not included.

---

## Test plan coverage

All 8 planned tests (T1–T8) are implemented and passing.

**Test gap (observation, not a failure):** No test confirms that a record below threshold (89 or 364 days) writes no audit entry. AC3 says "per acted-upon record", so this negative case is implied but unverified.

**CI status:** The run output is pasted without a CI link. Confirm it is green in CI.

**CSS-layout gap audit:** Not applicable. No `CSS-layout-dependent` gaps in the plan. `layoutGapsAtMerge: false`.

---

## NFR check

**NFR-1 (Privacy Act 2020):**
- **Thresholds:** Evidenced. 90 and 365 are compiled-in constants, and the boundary tests T3 and T5 cover 89/364.
- **Compliance sign-off:** Not evidenced. The bundle does not show a PIA or legal sign-off reference for the Privacy Act obligations. Status: ⚠️ not evidenced. Either add the sign-off reference or record the NFR as `not-met` in guardrails.
- **Field list:** The PII field set (`customerName`, `accountNumber`, `rawTranscript`) comes from the AC. It was not checked against the PIA.

---

## Metric signal

**Not assessed.** The bundle has no metric context, so I cannot tell which feature metrics list crm.4 as a contributing story. If the story has metrics, record them as `not-yet-measured` with an evidence note, or measure them. This is a follow-up action.

---

## Follow-up actions

1. **Resolve the threshold boundary (AC1, AC2).** The story owner confirms inclusive semantics and amends the AC text, or logs a RISK-ACCEPT in `/decisions`. *(Blocks clean COMPLETE.)*
2. **Obtain Privacy Act compliance sign-off (NFR-1).** Add the PIA or legal reference, or mark `not-met`.
3. **Confirm the retention job is scheduled (crm.5).** Until it is wired, the policy is not enforced in production. Confirm crm.5 is tracked and that release is gated on it.
4. **Confirm audit durability.** The audit store is in-memory, so entries are lost on restart. Confirm this is acceptable before any production reliance, or raise a follow-up for persistent storage.
5. **Add a negative audit test.** Assert that a 89-day or 364-day record writes no audit entry.
6. **Confirm CI is green** for the PR #221 test run.
7. **Supply metric context** and assess the signal for any metric that lists crm.4.
8. **Source issue closure:** not checked, because no commands could be run. Run `node scripts/check-source-issue-closure.js` and record the result.
9. **Feature-level checks not run:** the feature-completion trace check and automatic playback capture depend on all sibling stories being complete, which I could not verify.

---

## State that would be written (not saved in eval mode)

- Story `stage: "definition-of-done"`, `dodStatus: "complete"`, `prStatus: "merged"`
- `releaseReady: false`, `health: "amber"`, with the threshold-boundary deviation in `blocker`
- `layoutGapsAtMerge: false`, `layoutGapsRiskAccepted: false`
- Guardrail NFR-1 `status: "not-assessed"` until the compliance sign-off is provided

Pipeline state was not updated and this artefact was not saved, per eval mode. The timing record was not appended for the same reason.