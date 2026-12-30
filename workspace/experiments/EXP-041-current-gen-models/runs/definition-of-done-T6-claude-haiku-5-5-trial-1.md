# Definition of Done: ttp.4 (RBNZ FX transaction reporting)

**Verdict: INCOMPLETE ❌**

All three ACs are covered by the merged code and tests. The story cannot be closed as complete because NFR-1 (RBNZ format compliance) has no recorded evidence, and the compliance review date (2026-06-20) passed about six months ago with no outcome recorded.

Note: I have no tool access in this session, so I could not re-run tests, read the merged source, or check GitHub. Everything below rests on the PR #318 description, the test plan summary, and the DoR summary you supplied. Eval mode also skips saving the artefact and updating `pipeline-state.json`.

---

## AC coverage

| AC | Status | Evidence | Verification strength |
|----|--------|----------|-----------------------|
| AC1: Report created with all required fields on settlement run | ✅ | T1 (all fields present), T2 (settlement date, net amount, exchange rate, counterparty LEI) | unit (per test suite; not re-run) |
| AC2: Report passes RBNZ Statistics portal schema validation | ✅ | T3 against portal SDK v2.3 schema validator | unit (validator is the portal SDK; no live portal call) |
| AC3: Validated report queued as PENDING within 2 business days | ✅ | T4 (PENDING status), T5 (timestamp within SLA) | unit (per test suite; not re-run) |

No UI-observable ACs, so the UI-evidence gate does not apply. No layout-dependent test gaps.

---

## Out-of-scope check

No violation is evident from the PR description. The PR touches only `fx-report-generator.js` and `fx-report-queue.js`. It does not reference AML/CFT screening, AUSTRAC, DIA registration, SWIFT notification, or portal submission.

---

## Test plan coverage

T1–T5 are implemented and reported passing (5/5). No test gaps against AC1–AC3.

---

## NFR check

**NFR-1 (Compliance, RBNZ FX format v2.3): NOT EVIDENCED ⚠️**

- The compliance format review was not completed before merge. The PR notes say merge happened "to unblock ttp.5 dependency."
- The review was scheduled for 2026-06-20. Today is 2026-12-30, and no outcome is recorded anywhere in the inputs.
- The DoR (W1) allows this story to be INCOMPLETE until sign-off, or COMPLETE WITH DEVIATIONS with a tracked follow-up. I have taken the INCOMPLETE route because the sign-off gates live submission and the review is overdue.

**Deviation recorded:** the story was merged before its compliance gate was met. That is a process deviation, separate from the code quality.

---

## Metric signal

**M4: Trans-Tasman payment channel adoption**
- Signal: `not-yet-measured`
- Evidence note: feature not yet in production; FX reporting is a compliance prerequisite for live processing, so no adoption volume exists to measure.
- Date measured: null

---

## Source issue closure

Not checked. The `check-source-issue-closure.js` script needs tool access, which I don't have in this session.

---

## Follow-up actions

1. **Obtain NFR-1 compliance sign-off** (owner: compliance team). Confirm whether the 2026-06-20 review happened and was not recorded, or whether it still needs doing. Record the outcome in the NFR profile and `guardrails[]`. Live FX submission is blocked until this is done.
2. **Re-run this DoD** after sign-off, or accept COMPLETE WITH DEVIATIONS via a RISK-ACCEPT in `/decisions` if the team chooses to proceed without it.
3. **Register the metric deferral** (required by the skill for the `not-yet-measured` metric). Run from the project root:
   ```
   node scripts/register-deferral.js --hook unmeasured-benefit-metric --metric "M4 Trans-Tasman payment channel adoption" --evidence "feature not yet in production; FX reporting is a compliance prerequisite for live processing" --feature trans-tasman-payments --story ttp.4
   ```
4. **Re-run the test suite** (`tests/fx-report.test.js`) in CI to confirm the 5/5 result on the merged commit, since this DoD relies on the PR description.
5. **Set `layoutGapsAtMerge: false`** (no CSS-layout-dependent gaps in the test plan).

---

## Completion output

> **Definition of done: INCOMPLETE ❌**
>
> ACs satisfied: 3/3 (per PR and test plan; not re-run)
> Deviations: 1 (merged before NFR-1 compliance gate; PR notes confirm)
> Test gaps: none
> NFR gaps: NFR-1 unevidenced (compliance sign-off overdue since 2026-06-20)
> Verification strength: 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: N/A
>
> Follow-up actions: see list above. Pipeline state not updated (eval mode).