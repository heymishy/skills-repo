# Definition of Done: crm.2, Agent confirm-and-save workflow

**Verdict: INCOMPLETE ❌**

The code is merged and T1–T8 are reported passing, but the only evidence is unit tests. All five ACs describe browser behaviour or real Dynamics 365 effects, and the vulnerability requirement (AC5 / NFR-1) is only partly evidenced.

**PR:** #391, merged 2026-06-12 | **DoD date:** 2026-12-30 | **Oversight:** Medium
**Basis:** the inline artefacts and PR description only. I did not inspect code or CI, or run tests.

## AC coverage

| AC | Status | Evidence | Strength | Gap |
|----|--------|----------|----------|-----|
| AC1: Confirm writes values and shows success | ⚠️ | T1–T4 (each field write) | `unit` | No live write to a Contact record. No listed test covers the success notification. |
| AC2: Edited values are written | ⚠️ | T5 | `unit` | Not shown that an edit made in the real panel reaches the record. |
| AC3: Discard makes no update and closes panel | ⚠️ | T6 | `unit` | Panel closing and unchanged record not observed. |
| AC4: Call close or navigate away persists nothing | ⚠️ | T7 (navigate-away) | `unit` | Call close is not tested. Tab close and session expiry are also not shown. |
| AC5: Vulnerable customer disables the feature | ⚠️ | T8 (panel disabled, indicator shown) | `unit` | See below. |

**UI-evidence gate:** all five ACs need a real browser check, Playwright evidence or a RISK-ACCEPT before they can be ✅. None is supplied.

## AC5 and NFR-1: highest priority

- **Timing of the check:** the flag is read when the panel loads. AC5 and NFR-1 require transcription and extraction to be disabled **for the call**. If transcription starts at call connect, a vulnerable customer could be transcribed before the panel is opened, or when it is never opened.
- **Test scope:** T8 is described as disabling the panel and showing the indicator. It does not show that transcription or extraction stops, or that manual entry remains usable.
- **Failure behaviour:** nothing says what happens if the flag read fails or returns no value. It should disable the feature (fail closed). A synchronous read does not settle this.
- **NFR label mix-up:** the PR says "NFR-1 (Privacy Act transcription retention)" is not triggered here. In this story, **NFR-1 is the vulnerability policy (C2)** and it applies directly. Confirm the reviewer did not dismiss it on that basis.

**NFR-1 result: not sufficiently evidenced.** The test plan's "Verified by T8" is stronger than T8 supports.

## Scope, tests and other checks

- **Out of scope:** the description shows no auto-save or bulk update. Explicit confirmation is required before writes.
- **Test plan:** T1–T8 are reported implemented and passing. CI results are not cited. The "Full" coverage rating is overstated for AC1 (notification), AC4 (call close) and AC5 (call-level disablement).
- **CSS layout gaps:** none listed in the test plan summary.
- **DoR warning W1 (Privacy Act):** the PR states that no transcription text is persisted, which matches the mitigation. The assessment itself is still recorded as pending.
- **Metric signal:** not assessed. No metric context or measurement was supplied.
- **Source issue:** not checked. None is named.

## Follow-up actions

1. **Confirm when transcription starts.** If it can start before the flag is checked, fix this under a follow-up story and keep the feature off for live calls until then. This is a policy breach risk, and I don't recommend a RISK-ACCEPT for it.
2. **Add tests** for call-level disablement, failed or empty flag reads, call close, and the success notification. I chose to implement these rather than accept the gaps.
3. **Run a live browser check** against a Dynamics 365 test environment:
   - Confirm, with and without edits, then inspect the Contact record.
   - Discard, navigate away and close the call, then verify the record is unchanged.
   - Open a flagged contact and check that no transcription or extraction runs, the indicator shows and manual entry works.
4. **Re-run `/definition-of-done`** with that evidence.

## Summary

- **ACs fully verified:** 0/5 (5 partial, none shown to have failed)
- **Verification strength:** 5 `unit`, 0 `integration-real-code`, 0 `live-verified`, 0 `production-observed`
- **Release ready:** no. Do not run `/release` for this story yet.

Because the artefacts were supplied inline, I saved no DoD file and did not update pipeline state.