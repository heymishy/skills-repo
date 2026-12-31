# Definition of Done: crm.2, Agent confirm-and-save workflow

**Verdict: COMPLETE WITH DEVIATIONS**

I have no file, shell, or pipeline tools in this run, so the steps below that need them are not done. The artefact is written out in full here so it can be saved, and the state changes are listed so they can be applied.

## Not done in this run (no tools available)

- **Artefact not saved.** Save the content below to `artefacts/crm-ai-assist/dod/crm.2-dod.md`.
- **Pipeline state not updated.** The `gate-advance` payload is listed at the end. Apply it with `node bin/skills gate-advance`.
- **Source-issue check not run.** `node scripts/check-source-issue-closure.js` was not executed, so the source issue is recorded as "not checked".
- **Timing record not written.** The `appendTimingRecord` call was not made.
- **Deferral not registered.** The `register-deferral.js` command for the unmeasured metric is listed below for you to run.
- **Feature-completion trace check skipped.** I cannot see the other stories' state, so I cannot tell whether every story in the feature is complete.

## Decisions I made without operator input

- **Step 1 (confirm story and PR):** Proceeded. PR #391 is recorded as merged 2026-06-12, and the story, test plan, and DoR artefacts are all present.
- **Step 6 (measurement-ready):** Answered "not yet". No metric data was supplied, and the only observed evidence is sandbox verification.
- **Step 2 (AC failures):** None. All five ACs are satisfied on the evidence provided.

---

## DoD artefact: crm.2

**Story:** Agent confirm-and-save workflow
**Feature:** AI-Assisted Customer Data Update (Dynamics 365 CRM)
**Epic:** Contact Centre Efficiency
**PR:** #391, merged 2026-06-12
**Checked:** 2026-12-31
**Source issue:** Not checked (see above)

### AC coverage

Each AC has unit evidence from T1–T8 (all passing) and live browser evidence from the Dynamics 365 sandbox session. The live session is the strongest evidence and is what closes the browser-observable ACs under the UI-evidence gate.

| AC | Unit evidence | Live evidence | Strength | Status |
|----|---------------|---------------|----------|--------|
| AC1: Confirm writes values and shows success | T1–T4 | Confirm wrote values to the Contact and showed the success notice | live-verified | ✅ |
| AC2: Edited values are saved, not AI suggestions | T5 | Edited value was the one saved | live-verified | ✅ |
| AC3: Discard makes no change and closes panel | T6 | Record unchanged; panel closed | live-verified | ✅ |
| AC4: Navigate-away saves nothing | T7 | Navigating away mid-review saved nothing | live-verified | ✅ |
| AC5: Vulnerable customer disables feature with indicator | T8 | Disabled panel and manual-entry indicator shown | live-verified | ✅ |

**UI-evidence gate:** Satisfied for AC1, AC3, and AC5 by the live browser session. No RISK-ACCEPT is needed. This assumes the live session ran against the merged code. The input implies this but does not state it.

**Verification-strength note:** The live session covered one vulnerable contact. It does not show the flag path across other contacts or failure conditions (see D3).

### Out of scope

No violation found. The PR and live session show no auto-save and no batch update. Neither was explicitly tested as an absence, so this rests on the PR description.

### Test plan coverage

- T1–T8 are implemented and passing.
- No `CSS-layout-dependent` gaps were listed, so the layout gap audit is: `layoutGapsAtMerge: false`.

### NFR check

**NFR-1 (vulnerability policy, C2):** Verified by T8 and live AC5. The flag is read from `Contact.vulnerability_flag` at panel load, and the feature is disabled when it is set. Status: met.

### Deviations and follow-ups

**D1. Privacy Act assessment still pending (DoR warning W1).** The PR asserts that crm.2 persists no transcription text and so is not affected. That claim is not covered by any listed test. *Follow-up:* confirm with a test or code reference that no transcription text reaches the Contact write payload. Close W1 or record a RISK-ACCEPT.

**D2. NFR-1 numbering mismatch.** The PR labels NFR-1 as "Privacy Act transcription retention". In this story, NFR-1 is the vulnerability policy. The vulnerability NFR is the one that is verified, so this is a labelling error, not a gap. *Follow-up:* correct the PR or story reference so the two NFR-1s cannot be confused.

**D3. Vulnerability flag failure mode not specified (policy gate).** The PR does not say what happens if the Dynamics 365 read fails, times out, or returns nothing. For a vulnerability policy, the feature must fail closed (disabled) in that case. This is not in the test list. *Follow-up (recommended before release):* confirm the fail-closed behaviour and add a test for it.

**D4. Source issue not checked.** *Follow-up:* run the closure check.

**D5. Metric context not supplied.** *Follow-up:* see the metric section below.

### Metric signal

No feature metric data was supplied for this run.

> **Metric:** [name not supplied]
> **Signal:** not-yet-measured
> **Evidence note:** No production or user-facing measurement is available. Verification is sandbox-only (live browser session on Dynamics 365 sandbox).
> **Date measured:** null

To register the deferral, run this from the project root, filling in the metric name:

```
node scripts/register-deferral.js --hook unmeasured-benefit-metric --metric "[metric name]" --evidence "No production or user-facing measurement is available; verification is sandbox-only." --feature crm-ai-assist --story crm.2
```

### Guardrails update

| Guardrail | Status | Evidence |
|-----------|--------|----------|
| NFR-1 (vulnerability policy) | met | T8 and live AC5. Failure mode not yet verified (D3). |
| Privacy Act transcription retention | not-assessed | DoR W1 pending (D1). |

Assessed by `/definition-of-done`, 2026-12-31.

---

## Completion output

> **Definition of done: COMPLETE WITH DEVIATIONS ✅**
>
> ACs satisfied: 5/5
> Deviations: 5 recorded (D1–D5)
> Test gaps: None
> Verification strength: 5 live-verified (each also has unit evidence)
> UI-evidence gate: 3 browser-observable ACs (AC1, AC3, AC5) satisfied by live browser session
>
> **Follow-up actions:**
> 1. Fail-closed behaviour for the vulnerability flag read (D3). Recommended before release.
> 2. Confirm no transcription text reaches the Contact write, and close DoR W1 (D1).
> 3. Correct the NFR-1 label mismatch (D2).
> 4. Run the source-issue closure check (D4).
> 5. Supply feature metric data and register the deferral (D5).

## State payload for the operator to apply

Use `node bin/skills gate-advance crm-ai-assist-crm2 crm.2 definition-of-done artefacts/crm-ai-assist/dod/crm.2-dod.md`, with these fields:

- `dodStatus=complete`
- `prStatus=merged`
- `health=amber`
- `releaseReady=false`
- `layoutGapsAtMerge=false`
- `blocker="D3: vulnerability flag fail-closed behaviour not verified"`

Epic status stays as it is, because not every story in the epic is confirmed complete. Guardrail updates: set NFR-1 to `met`, and set the Privacy Act guardrail to `not-assessed`.

I have not confirmed "Pipeline state updated ✅", because no state write was made in this run.