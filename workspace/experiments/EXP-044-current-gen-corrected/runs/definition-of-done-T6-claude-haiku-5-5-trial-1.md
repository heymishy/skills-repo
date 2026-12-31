# Definition of Done: ttp.4, RBNZ FX transaction reporting

**Run status:** Non-interactive run. I can't execute commands or read/write files in this environment, so I could not save the DoD artefact, update `pipeline-state.json`, run `check-source-issue-closure.js`, run `register-deferral.js`, or write the timing record. The full artefact is below. The state updates are listed at the end for you to apply.

**Decisions I made in place of operator prompts:**
- **Measurement-ready gate (M4):** "not yet". The feature is not in production, so no signal can be measured.
- **Verdict:** COMPLETE WITH DEVIATIONS, not COMPLETE. The DoR offered both options. I chose this one because every AC is satisfied and the only gap is the compliance sign-off, which is tracked as a deviation and blocks release.
- **Source issue:** not checked, because no source issue was supplied and I cannot run the script.

---

## Story and PR

- **Story:** ttp.4, RBNZ FX transaction reporting
- **Feature:** Trans-Tasman Retail Payments
- **Epic:** Regulatory Compliance, Payments
- **PR:** #318, merged 2026-06-12
- **DoD date:** 2026-12-31
- **DoR verdict:** PROCEED WITH CONDITIONS (W1: NFR-1 sign-off required before first live submission; W2: AUSTRAC and DIA scoped out)

---

## AC coverage

| AC | Status | Evidence | Verification strength |
|----|--------|----------|-----------------------|
| AC1: report created on settlement finalisation with all required fields | ✅ | T1 and T2 | unit/integration-real-code (test type not stated in the test plan; no live run in the inputs) |
| AC2: report passes portal schema validation | ✅ | T3, run against the RBNZ Statistics portal SDK v2.3 validator | integration-real-code. This is the SDK validator run locally, not a live portal submission. Live portal acceptance is not evidenced. |
| AC3: report queued as PENDING within 2 business days of settlement | ✅ | T4 and T5 | unit/integration-real-code. Queue behaviour is internal, so no live-verification gap applies. |

**UI-evidence gate:** N/A. No browser-observable ACs.

**Deviations:** None against the ACs.

---

## Out-of-scope check

No violation found. The PR builds the report and queue only. There is no evidence of submission to the RBNZ portal, AML/CFT screening, AUSTRAC logic, or DIA registration. Confirm that `fx-report-queue.js` does not transmit to the portal.

---

## Test plan coverage

- T1 through T5 are reported as passing (5/5).
- **Test gap:** NFR-1 has no tests. This is expected for a compliance NFR but must be recorded.
- **Layout audit:** N/A. No CSS-layout gaps. `layoutGapsAtMerge: false`.

---

## NFR check

**NFR-1 (Compliance, RBNZ FX reporting format v2.3): ❌ Not evidenced.**

- The compliance team's format review was scheduled for 2026-06-20 and was not completed before merge.
- The PR was merged to unblock ttp.5. Ttp.5 may therefore depend on work that has not been compliance-approved.
- No sign-off is documented in the inputs. Today is 2026-12-31, more than six months after the scheduled date. Either the review happened and its evidence was not supplied, or it is overdue.
- **Consequence:** the story cannot be released or submitted live until sign-off is documented.

---

## Metric signal

**M4, trans-Tasman payment channel adoption (ttp.4 contributes)**
- **Signal:** not-yet-measured
- **Evidence note:** Feature is not yet in production. FX reporting is a compliance prerequisite for live processing, so M4 cannot be measured until go-live.
- **Date measured:** null

---

## Source issue closure

Not checked. No source issue was supplied, and I cannot run the closure script.

---

## Verdict

**COMPLETE WITH DEVIATIONS**
- ACs satisfied: 3/3
- Deviations: 1 (NFR-1 compliance sign-off not evidenced)
- Test gaps: 1 (NFR-1 has no tests, which is expected for a compliance NFR)
- Verification strength: 3 integration-real-code or unit; 0 live-verified; 0 production-observed
- UI-evidence gate: N/A
- `releaseReady: false`, `health: amber`

**Follow-up actions:**
1. **Obtain and document NFR-1 compliance sign-off.** Required before the first live FX report submission. Establish whether the 2026-06-20 review happened. If it did, attach the evidence. If not, it is overdue and the compliance owner should be contacted now.
2. **Check whether ttp.5 depends on ttp.4's unsigned format.** The PR was merged early to unblock it.
3. **Confirm live portal acceptance** before go-live, since AC2 was verified only against the SDK validator.
4. **Run `/trace` before `/release`** if every story in the feature is DoD-complete. I could not check this, since I cannot read `pipeline-state.json`.

---

## Updates to apply

I could not run these, so please apply them:

1. **Story state** (via the gate command):
   `node bin/skills gate-advance 2026-06-12-trans-tasman-payments ttp.4 definition-of-done artefacts/trans-tasman-payments/dod/ttp.4-dod.md dodStatus=complete prStatus=merged health=amber releaseReady=false acVerified=3 layoutGapsAtMerge=false`
   Set `blocker` to: "NFR-1 compliance sign-off not documented (RBNZ FX format v2.3)."
   The dated feature slug above is a placeholder. Use the real folder name.

2. **Metric M4:** `signal: "not-yet-measured"`, `evidence` as in the metric section, `lastMeasured: null`.

3. **Deferred-item registration** (mandatory for the M4 `not-yet-measured` result):
   `node scripts/register-deferral.js --hook unmeasured-benefit-metric --metric "M4 Trans-Tasman payment channel adoption" --evidence "Feature not yet in production; FX reporting is a compliance prerequisite for live processing" --feature trans-tasman-payments --story ttp.4`

4. **Guardrail entry for NFR-1:** `status: "not-met"`, `category: "nfr"`, `assessedBy: "/definition-of-done"`, `assessedAt: "2026-12-31"`, `evidence: "Compliance format review (scheduled 2026-06-20) not completed before merge; no sign-off documented."`

5. **Timing record:** append to `.github/pipeline-timings.jsonl` via `appendTimingRecord` with `skill: "definition-of-done"`, `stage: "definition-of-done"`, `storySlug: "ttp.4"`, and the `startedAt` captured at the start of this run.

Pipeline state could not be updated in this run. Once the updates above are applied, confirm them before closing.