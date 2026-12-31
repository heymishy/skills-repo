# Definition of Done: crm.2, Agent confirm-and-save workflow

**Verdict: INCOMPLETE.** Merged PR #391 contains unit-level evidence for all five ACs and the NFR, but three ACs and the vulnerability-policy NFR lack the live or UI evidence this skill requires. Nothing was found to contradict the ACs.

**Run notes:** This run was non-interactive and I had no tools, so I could not read the diff, run the test suite, check the DoR file, or run `check-source-issue-closure.js`. Every finding below comes from the artefacts and PR description supplied in the bundle. Where I took a recommended option instead of asking, I say so.

---

## AC coverage

| AC | Evidence (from bundle) | Verification strength | Status |
|----|------------------------|-----------------------|--------|
| AC1 | T1–T4 field-write tests (address, phone, email, employment status) | `unit` | ⚠️ |
| AC2 | T5 edit-override test | `unit` | ⚠️ |
| AC3 | T6 discard test: no CRM mutation | `unit` | ✅ |
| AC4 | T7 navigate-away test: no pending write | `unit` | ✅ |
| AC5 | T8 vulnerable-flag test: panel disabled, indicator shown | `unit` | ⚠️ |

**Why AC1 and AC2 are ⚠️:** Both claim that Dynamics 365 receives the confirmed values. Unit tests against a mocked write call prove the payload is correct but not that the Contact record changed. AC1 also claims a success notification is shown, which is browser-observable. The UI-evidence gate applies, and no Playwright evidence or RISK-ACCEPT is recorded.

**Why AC3 and AC4 are ✅:** Their claims are the absence of a write call, which the unit tests observe directly at the boundary. No external effect is being asserted.

**Why AC5 is ⚠️:** Three gaps stack here.
- The vulnerability flag is read from the real Dynamics 365 `Contact.vulnerability_flag` field, but only a mocked flag was tested.
- The manual-entry indicator is browser-observable and has no UI evidence.
- This is the policy gate for NFR-1, so the evidence gap matters more than it would for a normal AC.

**Verdict on ACs:** 2 of 5 ✅, 3 of 5 ⚠️, 0 ❌.

---

## Out-of-scope check

- **Auto-save:** The PR describes explicit agent confirmation, and nothing in the bundle suggests auto-save. This is not verified against the diff.
- **Batch or bulk updates:** Not mentioned in the PR. Not verified against the diff.
- **Scope deviations recorded:** None found.

---

## Test plan coverage

- T1–T8 are implemented and reported passing. The PR says they are unit tests.
- No `CSS-layout-dependent` gaps are listed in the test plan, so the layout audit does not apply.
- Coverage is complete at the unit level. Integration-level and live coverage are absent (see follow-ups).

---

## NFR check

**NFR-1 (vulnerability policy, C2):** Evidenced by T8 at unit level only. Not evidenced against a live Dynamics 365 record or a browser. Status: ⚠️, and the policy gate is not verified end-to-end.

**Documentation discrepancy:** The PR notes say "NFR-1 (Privacy Act transcription retention) is not triggered here; it is scoped to the crm.1 transcription story." The story's NFR-1 is the vulnerability policy, not Privacy Act retention. The two NFR-1 references do not match. This should be corrected in the PR record or the NFR profile.

**DoR warning W1 (Privacy Act assessment pending):** Still open. The DoR says it is "mitigated by design" because crm.2 writes no transcription text. That claim rests on unit-level evidence and has not been verified. This DoD does not close W1.

---

## Metric signal

The bundle does not include a metric context section, so I cannot name the feature metric or check its `contributingStories` link to crm.2.

**Recorded as `not-yet-measured`.** Evidence note: merged in PR #391 (2026-06-12); no staging or production sessions have been run, so no measurement is possible yet. Date measured: null.

The metric should be named and linked to crm.2 when the metric context is supplied.

---

## Source issue closure

Not checked. The script could not be run in this environment.

---

## Follow-up actions

1. **Live verification of AC1 and AC2 (Dynamics 365):** Confirm in a sandbox that a confirmed or edited value appears on the Contact record. Evidence class needed: `live-verified`.
2. **UI verification of AC1 and AC5:** Provide Playwright evidence of the success notification and the manual-entry indicator, or log a RISK-ACCEPT in `decisions.md` naming the gap.
3. **Live verification of AC5 and NFR-1:** Confirm that a real vulnerable-flagged Contact disables the panel. This is the policy gate and should be treated as blocking.
4. **Correct the NFR-1 reference** in the PR record or NFR profile so the vulnerability policy and Privacy Act retention are not conflated.
5. **Resolve DoR warning W1** (Privacy Act assessment) before crm.1 relies on the same path.
6. **Name the feature metric** and link it to crm.2 so the metric signal can be captured in a later run.

I took the recommended option for each gap: create a follow-up rather than accept the risk. Nothing was accepted as RISK-ACCEPT.

---

## Completion output

> **Definition of done: INCOMPLETE ❌**
>
> ACs satisfied at required evidence strength: 2/5 (AC3, AC4)
> ACs with ⚠️ pending live or UI evidence: 3/5 (AC1, AC2, AC5)
> Deviations: 1 documentation discrepancy (NFR-1 reference in PR notes)
> Test gaps: None at unit level; live and UI coverage absent
> Verification strength: 5 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: 2 ACs need a real browser check, Playwright evidence, or RISK-ACCEPT before ✅ (AC1, AC5)
> Metric: crm.2 recorded as `not-yet-measured` (no metric context supplied)
>
> **Follow-up actions:** see the six items above.
>
> **Eval mode:** No artefacts saved and `pipeline-state.json` not updated. For a non-eval run, the state write would set `dodStatus: "incomplete"`, `releaseReady: false`, `health: "amber"`, with the blocker recorded as the live-verification gap on AC1/AC2/AC5 and NFR-1.