# Definition of Done: ttp.4 (RBNZ FX transaction reporting)

**Mode:** Non-interactive single pass. Confirmations are resolved with the recommended option, noted inline. Eval-mode inline bundle is treated as satisfying the entry condition. No artefacts are saved and `pipeline-state.json` is not updated, because I have no file or tool access in this run.

## Entry condition check

1. PR #318 is merged (2026-06-12). ✅
2. Story artefact: present (inline). ✅
3. Test plan: present (summary inline, file referenced). ✅
4. DoR artefact: present (summary inline; verdict PROCEED WITH CONDITIONS). ✅

## Step 1: Story and PR confirmation

- **Story:** RBNZ FX transaction reporting (ttp.4)
- **PR:** #318, merged 2026-06-12
- **ACs to check:** 3
- **Tests from plan:** 5 (T1–T5)
- **Recommended option taken:** proceed with the story as referenced.
- **Source issue:** no source issue was supplied in the bundle, so the closure check is not applicable here. Not checked: `gh` and `scripts/check-source-issue-closure.js` are unavailable in this run.

## Step 2: AC coverage

Evidence for AC1–AC3 is the PR description and test plan summary. I have not read the test file or the source. Those claims are therefore recorded at the **unit** verification tier, which is the strength the bundle actually shows. Nothing here is verified at live or production tier.

| AC | Status | Evidence | Verification strength |
|----|--------|----------|-----------------------|
| AC1 | ✅ (as claimed) | T1 (all required fields present), T2 (settlement date, net amount, exchange rate, counterparty LEI) | unit |
| AC2 | ✅ (as claimed) | T3: report validated against RBNZ Statistics portal SDK v2.3 schema | unit |
| AC3 | ✅ (as claimed) | T4 (PENDING status within SLA), T5 (timestamp within 2 business days) | unit |

**AC2 tier note:** the schema validator is the SDK's own schema, exercised through a unit test. That confirms the report conforms to the SDK's schema. It does not confirm the portal accepts a submission. That is not a browser or UI claim, so the UI-evidence gate does not apply.

**AC3 tier note:** the 2-business-day timing is a real-world SLA. Unit tests against a mocked clock do not prove it holds on a live queue. Strictly this is a verification-tier gap. I am recording it as a **deviation** rather than marking it ⚠️, because the test plan explicitly covers the timestamp.

No AC is ❌.

## Step 3: Out-of-scope check

The PR changes are limited to `fx-report-generator.js`, `fx-report-queue.js`, and `fx-report.test.js`. Nothing in the bundle shows AML/CFT screening, AUSTRAC, DIA registration, SWIFT notification, or manual portal submission being implemented. **No scope deviation recorded.**

## Step 4: Test plan coverage

- Tests T1–T5: 5 of 5 implemented, and the PR reports them passing. ✅
- **NFR-1 has no completed test or review.** This is recorded as a gap below.

**Layout gap audit:** no `CSS-layout-dependent` gaps are in the test plan. Not applicable.

## Step 5: NFR check

**NFR-1 (Compliance, RBNZ FX format v2.3):** ❌ **not evidenced.**

- The compliance format review was scheduled for 2026-06-20 and was not completed before merge.
- Today is 2026-12-30. The bundle gives no evidence that the review has since happened. Nothing supplied shows sign-off.
- The PR notes that sign-off must happen before the first live submission. Live submission status is not stated in the bundle.

**Recommended option taken:** record the NFR as not-evidenced, not as met. Do not mark the NFR profile Verified.

**Guardrail update:** NFR-1 → `status: "not-met"`, `assessedBy: "/definition-of-done"`, `assessedAt: 2026-12-30`, `evidence: "Compliance format review (scheduled 2026-06-20) not completed. No sign-off in artefacts."`

## Step 6: Metric signal

**M4 (Trans-Tasman payment channel adoption):**
- **Measurement-ready gate:** not yet. Feature not in production; the bundle states M4 is not measurable until full go-live.
- **Signal:** `not-yet-measured`
- **Evidence note:** Feature not yet in production. FX reporting is a compliance prerequisite for live processing. ttp.4 is infrastructure only, with no user-facing payment volume yet.
- **Date measured:** null

**Deferred-item registration:** the metric is `not-yet-measured`, so the skill requires `node scripts/register-deferral.js --hook unmeasured-benefit-metric --metric "M4 — Trans-Tasman payment channel adoption" --evidence "[evidence note above]" --feature trans-tasman-payments --story ttp.4`. I cannot execute it in this run. **Action needed:** run this command.

## Verdict

**Definition of done: COMPLETE WITH DEVIATIONS** ⚠️

- ACs satisfied: 3/3 as claimed (unit-tier evidence only)
- Deviations: 2
  1. **NFR-1 not evidenced.** Compliance format review and sign-off are outstanding, and the review date (2026-06-20) has passed without recorded completion.
  2. **AC3 timing not verified against a live queue.** The 2-business-day SLA is checked only with a mocked clock.
- Test gaps: NFR-1 has no test or review (known gap GAP-1)
- Verification strength: 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
- UI-evidence gate: N/A, no browser-observable ACs

**Why this is not COMPLETE:** the DoR made NFR-1 sign-off a precondition for live processing. Nothing shows it was obtained. A compliance gap on a regulatory reporting story should not close as clean.

**Why this is not INCOMPLETE:** all three ACs are covered at the tier the bundle supports, and the code is merged. The gap is the outstanding compliance sign-off, which the DoR anticipated and allowed to be tracked as a follow-up.

## Follow-up actions

1. **[Blocking for live submission] Obtain compliance team sign-off on RBNZ FX format v2.3 (NFR-1).** Record the sign-off in artefacts before the first live FX report is submitted. Owner: compliance team.
2. **Verify AC3 timing against a real or staging queue.** Confirm the 2-business-day SLA holds with real settlement dates, not only a mocked clock.
3. **Run the deferred-item registration command** for M4 (see Step 6).
4. **Decide whether to record a RISK-ACCEPT in `decisions.md`** if sign-off is delayed. This was the recommended option (sign-off tracked as a follow-up). It must be an explicit human decision.
5. **Correct the PR #318 notes if needed.** The merge was to unblock ttp.5. Confirm that ttp.5 does not depend on NFR-1 being signed off.

## State update (not executed in this run)

The following should be written when the artefact can be saved:

- ttp.4: `stage: "definition-of-done"`, `dodStatus: "complete"`, `prStatus: "merged"`, `health: "amber"`, `releaseReady: false`, `blocker: "NFR-1 compliance sign-off outstanding (RBNZ FX format v2.3)"`, `updatedAt: 2026-12-30`
- `layoutGapsAtMerge: false`, `layoutGapsRiskAccepted: false` (no CSS-layout gaps)
- M4: `signal: "not-yet-measured"`, `evidence: "[note above]"`, `lastMeasured: null`
- Epic "Regulatory Compliance — Payments": keep status as-is, because not all stories are confirmed complete from this bundle alone.
- Guardrail NFR-1: `not-met`, as above.
- Timing record: append to `.github/pipeline-timings.jsonl` via `appendTimingRecord` (non-fatal if it fails).

**Pipeline state:** not updated in this run. I cannot write files, so these changes must be applied by the operator or a follow-up run.