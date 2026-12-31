# Definition of Done: aml.2 — Route threshold breach alerts to compliance channels

**Feature:** 2026-06-13-aml-threshold-monitoring
**PR:** #187, merged 2026-06-13
**Mode:** Non-interactive. Decisions below are my recommended options, stated where taken.

**Note on environment:** I have no tools in this session, so I cannot read `.github/pipeline-state.json`, the story, test-plan, or DoR files on disk, or run `node scripts/check-source-issue-closure.js`, `gh`, or the state-update commands. The analysis below uses only the inline bundle. Artefact saving and the state update are listed as pending actions rather than claimed as done.

---

## Step 1: Story and PR confirmed

- **Story:** Route threshold breach alerts to compliance channels (aml.2)
- **PR:** #187, merged 2026-06-13 (operator-reported)
- **ACs to check:** 3
- **Tests from plan:** 8 (T1–T8)
- **Source issue:** not supplied in the bundle. Recorded as "not checked." Closure must be verified by a human.

---

## Step 2: AC coverage

| AC | Requirement | Evidence | Verification strength | Status |
|----|-------------|----------|-----------------------|--------|
| AC1 | Slack message to `#aml-alerts`; returns `{ slack: 'sent', email: 'sent' }` | T1, T2 (unit). Live: one test alert appeared in `#aml-alerts` on staging. | `live-verified` | ✅ |
| AC2 | Email to `compliance@enterprise.com`, subject `AML Threshold Breach — [alertId]` | T3, T4 (unit). Live: email with subject `AML Threshold Breach — TEST-001` received at compliance test mailbox. | `live-verified` | ✅ |
| AC3 | Channel failure returns partial success; does not throw | T5, T6 (unit). Live: broken Slack webhook, email still delivered, call returned partial success. | `live-verified` | ✅ |

**Verification strength:** 3 × `live-verified`. The unit tests are supporting evidence; the live checks cover the real-world effects each AC claims.

**Deviation check:** The PR notes that AC3's partial-failure result was confirmed as `{ slack: 'failed', email: 'sent' }`. This matches the AC's intent and is not a deviation.

---

## Step 3: Out-of-scope check

The PR changes are limited to `alert-router.js` and its tests. The bundle does not show SAR filing, MLRO escalation, deduplication, or threshold detection. **No scope violation found.**

---

## Step 4: Test plan coverage

- T1–T8 are all implemented and passing (8/8, per PR description).
- Test plan had no gaps.
- **Layout gap audit:** no `CSS-layout-dependent` gaps. Not applicable.

**Test gaps:** None.

---

## Step 5: NFR check

**NFR-1:** Every alert dispatch logged to `src/audit/audit-logger.js` with alertId, timestamp, channel statuses.

- **Evidence:** T7 (`auditLogger.log` called per invocation), T8 (entry contains alertId and per-channel statuses). The PR notes entries include `alertId`, `loggedAt`, and per-channel delivery status. The PR also states the router uses `audit-logger.js` rather than `console.log`.
- **Gap:** The audit-entry check is unit-level. Nothing in the bundle shows a live audit entry being inspected in a real log. The DoR's W1 says the audit log format was reviewed by the compliance team, which supports the format but not the live write.
- **Verdict:** Evidenced at unit level, with the format reviewed by compliance. **Met**, with a follow-up to confirm a live audit entry exists in staging logs (see Follow-up actions).

**Guardrail update:** `nfr-1` → `"status": "met"`, `"assessedBy": "/definition-of-done"`, `"assessedAt": "2026-12-31"`, `"evidence": "T7/T8 unit tests; audit format reviewed by compliance (DoR W1); live log entry not yet inspected"`.

---

## Step 6: Metric signal

**M1 — threshold breach detection latency (target < 15 min)**

- **Measurement-ready gate:** Not yet. M1 requires aml.1 (detection) and aml.2 (routing) to both be live. The bundle says aml.1 integration is still needed.
- **Signal:** `not-yet-measured`
- **Evidence note:** aml.2 routing is live on staging and verified, but end-to-end latency requires aml.1 detection, which is not yet integrated.
- **Date measured:** null

**Deferred-item self-registration (mandatory):** Run:

```
node scripts/register-deferral.js --hook unmeasured-benefit-metric --metric "M1 — threshold breach detection latency (target < 15 min)" --evidence "aml.2 routing is live on staging and verified, but end-to-end latency requires aml.1 detection, which is not yet integrated." --feature 2026-06-13-aml-threshold-monitoring --story aml.2
```

I could not run this in this session. It is listed as a pending action.

---

## Verdict

**Definition of done: COMPLETE WITH DEVIATIONS** ✅ (the deviation is a follow-up, not a failed AC)

- ACs satisfied: 3/3
- Deviations: 0 scope or AC deviations. One NFR evidence follow-up (live audit entry not yet inspected).
- Test gaps: none
- Verification strength: 3 × live-verified, 8 × unit (tests), 1 NFR at unit level
- UI-evidence gate: N/A (no browser-observable ACs)

**Why COMPLETE WITH DEVIATIONS and not COMPLETE:** I did not verify a live audit entry for NFR-1, so the NFR has only unit-level evidence plus a compliance format review. This is a gap in evidence, not a failed requirement, so the verdict is COMPLETE with a recorded follow-up rather than INCOMPLETE.

**Feature-completion check:** Not all stories in the feature are confirmed complete in the bundle. `/trace` and `/feature-playback` are not triggered from here. The `/release` readiness question stays with the operator.

---

## Follow-up actions

1. **Confirm a live audit entry for NFR-1 in staging.** Inspect `src/audit/audit-logger.js` output from the staging breach test and confirm the entry includes alertId, timestamp, and both channel statuses. Owner: operator or tech lead.
2. **Register the M1 deferral** using the `register-deferral.js` command above. Pending: not run in this session.
3. **Verify the source issue** is closed with a reference to PR #187 (if one exists). Not checked in this session.
4. **Save the DoD artefact** to `artefacts/2026-06-13-aml-threshold-monitoring/dod/aml.2-dod.md` with the content above. Not saved in this session.
5. **Apply the state update** for aml.2: `stage: "definition-of-done"`, `dodStatus: "complete"`, `prStatus: "merged"`, `health: "green"`, `releaseReady: true`. Use `node bin/skills gate-advance` with the dated feature slug. Pending: not run in this session.
6. **Record timing** via `appendTimingRecord` for the `definition-of-done` stage. Pending: not run in this session.
7. **Metric M1 remains `not-yet-measured`** until aml.1 is integrated and an end-to-end latency measurement exists.

**Pipeline state updated:** ❌ Not in this session. Items 4–6 above must be run before this DoD is recorded as closed.