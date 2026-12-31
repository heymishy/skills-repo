**Run status:** This run has no file-write, shell, or script tools, so I could not save the artefact, update `.github/pipeline-state.json`, append the timing record, run `check-source-issue-closure.js`, or run `register-deferral.js`. The artefact and the state payloads are below as text. The operator needs to save and execute them.

**Non-interactive decisions:**
- Step 1 confirmation: yes. Story ttp.3 and PR #311 (merged 2026-06-10) are confirmed.
- AC1 evidence gap: create a follow-up story (option 1), not a RISK-ACCEPT. The gap affects a compliance control.
- Trace before release: yes, run `/trace` before `/release`.

---

# Definition of Done: ttp.3 — AML/CFT NZ originator sanctions screening

**Feature:** Trans-Tasman Retail Payments
**Epic:** Regulatory Compliance — Payments
**PR:** #311, merged 2026-06-10
**DoD date:** 2026-12-30
**Test plan:** artefacts/trans-tasman-payments/test-plans/ttp.3-test-plan.md
**DoR verdict:** PROCEED (W1 and W2 acknowledged)

## Source issue closure
Not checked. `check-source-issue-closure.js` could not be run in this session. Operator to run it and record the result here.

## AC coverage

| AC | Description | Tests | Verification strength | Status | Evidence |
|----|-------------|-------|----------------------|--------|----------|
| AC1 | Screen before authorisation; block and write BLOCKED_SANCTIONS on match | T1, T2 | `unit` (inferred from PR description; test file not inspected) | ⚠️ | 4/4 tests pass per PR. No evidence that the screening call reached the real RBNZ-approved sanctions endpoint, so the third-party effect is not verified (see Deviation 1). |
| AC2 | Clean originator passes; no BLOCKED_SANCTIONS event; routing proceeds | T3 | `unit` | ✅ | T3 passing per PR. |
| AC3 | BLOCKED_SANCTIONS event contains name, account, amount, list version, match score, timestamp | T4 | `unit` | ✅ | T4 passing per PR. Event schema includes list version per NFR-1. |

**ACs fully verified at live level:** 2 of 3. **ACs passing at code level:** 3 of 3.

## Deviations

**Deviation 1 (AC1): third-party integration not verified live.**
AC1's claim is that a match result is returned from the external sanctions service and that the payment is blocked. The only evidence is unit tests (T1, T2), which are presumed to use mocks. Passing unit tests show the code path runs. They do not show that the real RBNZ-approved list is queried correctly or that a real match blocks a payment. Per the evidence-class rule, AC1 is marked ⚠️, not ✅.

Follow-up action: create a follow-up story to run a live check of the sanctions-API integration in staging or sandbox. Confirm that a known test-list match returns a positive result, that the payment is blocked before routing, and that BLOCKED_SANCTIONS is written with all AC3 fields. This must be completed before live processing, and before the ttp go-live gate.

## Out-of-scope check
No violations found. The PR does not implement AUSTRAC beneficiary provision (ttp.7), threshold reporting (ttp.4), beneficiary screening, OFAC/EU lists, DIA registration, or the SWIFT notification.

## Test plan coverage
No gaps. T1–T4 cover AC1–AC3 as planned.

**Layout gap audit:** No `CSS-layout-dependent` gaps in the test plan. `layoutGapsAtMerge: false`.

**UI-evidence gate:** N/A. No browser-observable ACs.

## NFR check

**NFR-1 (Compliance — RBNZ AML/CFT Act 2009 S44):** Status: evidenced, with caveats.
- Sign-off is quoted in PR #311 from Sarah Chen (AML Lead), dated 2026-05-28, approving the implementation for live processing.
- The sign-off PDF (`docs/compliance/ttp.3-aml-signoff.pdf`) was not inspected in this run. Its contents are taken from the PR description.
- The sign-off predates the merge (2026-06-10). Nothing in the inputs confirms that the sign-off covers the exact merged build.

Follow-up actions:
- Confirm that the PDF content matches the quoted sign-off.
- Confirm that the sign-off covers the merged code (for example, the commit or version reviewed).

Guardrail status for NFR-1: `met`, with the caveats above recorded in evidence. The guardrail entry `id` was not supplied, so the operator must match it.

## Metric signal

**M4: Trans-Tasman payment channel adoption (monthly eligible payment volume)**
- Measurement-ready: not yet.
- Signal: `not-yet-measured`
- Evidence note: Feature not yet in production. M4 measurement begins at the first live customer payment. ttp.3 is a compliance prerequisite for live processing.
- Date measured: null

## Verdict

**COMPLETE WITH DEVIATIONS**

- ACs fully verified live: 2/3 (AC1 ⚠️)
- Deviations: 1 (AC1 third-party integration not verified live)
- Test gaps: none
- Verification strength: 3 `unit`, 0 `integration-real-code`, 0 `live-verified`, 0 `production-observed`
- UI-evidence gate: N/A

## Follow-up actions
1. Create a follow-up story for a live sanctions-API integration check in staging or sandbox. Must be completed before live processing. (Owner: to be assigned.)
2. Verify the AML sign-off PDF matches the quoted sign-off and covers the merged build.
3. Run `node scripts/check-source-issue-closure.js` and record the result.
4. Run `/trace` for the feature before `/release`. The trace has not been run since this story shipped.

---

## Completion output

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> ACs satisfied: 2/3 live-verified; 3/3 at code level
> Deviations: 1 recorded (AC1 third-party integration not verified live)
> Test gaps: none
> Verification strength: 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: N/A
>
> Follow-up actions: see the list above. Run `/trace` before `/release`.

---

## State updates (pending; not executed in this run)

**Story fields** (via gate command, with the dated feature slug for the artefact folder):

```
node bin/skills gate-advance <dated-feature-slug> ttp.3 definition-of-done artefacts/trans-tasman-payments/dod/ttp.3-dod.md dodStatus=complete prStatus=merged health=amber releaseReady=false layoutGapsAtMerge=false
```

Set `blocker` to: "AC1 live verification of sanctions-API integration outstanding (follow-up story required before live processing)."

**Epic status:** leave as is. Not all stories in Regulatory Compliance — Payments are confirmed complete.

**Metrics:** `metrics[M4].signal = "not-yet-measured"`, `metrics[M4].evidence = "Feature not yet in production; measurement begins at first live customer payment."`, `metrics[M4].lastMeasured = null`.

**Deferred-item registration** (from project root):

```
node scripts/register-deferral.js --hook unmeasured-benefit-metric --metric "M4 — Trans-Tasman payment channel adoption (monthly eligible payment volume)" --evidence "Feature not yet in production; M4 measurement begins at first live customer payment." --feature trans-tasman-payments --story ttp.3
```

**Guardrails:** set the NFR-1 entry to `status: "met"`, `assessedBy: "/definition-of-done"`, `assessedAt: "2026-12-30"`, with the evidence caveats above. Category: `compliance-framework`.

**Timing record:** append to `.github/pipeline-timings.jsonl` via `appendTimingRecord({skill: "definition-of-done", featureSlug: "trans-tasman-payments", storySlug: "ttp.3", stage: "definition-of-done", startedAt})`. Use the start time captured when this skill began, which was not recorded in this run.

**Pipeline state updated: NOT confirmed.** This run could not write state. The operator must execute the commands above.