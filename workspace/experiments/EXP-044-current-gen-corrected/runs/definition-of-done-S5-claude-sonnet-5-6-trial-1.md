# Definition of Done: crm.2, Agent confirm-and-save workflow

**Verdict: COMPLETE WITH DEVIATIONS ⚠️ (not release-ready)**

**Feature:** AI-Assisted Customer Data Update, Dynamics 365 CRM
**PR:** #391, merged 2026-06-12
**DoD date:** 2026-12-31
**DoR:** PROCEED, Medium oversight, W1 acknowledged

Nothing observed contradicts an AC. However, AC4 and AC5 are only partly evidenced, and AC5 is a policy gate.

## AC coverage

| AC | Result | Evidence | Verification strength |
|----|--------|----------|----------------------|
| AC1: Confirm writes values and shows success | ✅ | T1–T4; sandbox check showed the record updated and the success notice | live-verified |
| AC2: Edited values are saved | ✅ | T5; sandbox check showed the edited value saved | live-verified |
| AC3: Discard makes no update | ✅ | T6; sandbox check showed the record unchanged and panel closed | live-verified |
| AC4: Closing the call or navigating away saves nothing | ⚠️ Partial | T7 and sandbox check cover **navigating away only** | live-verified (navigate-away only) |
| AC5: Vulnerable customer has the feature disabled | ⚠️ Partial | T8; sandbox check showed the disabled panel and manual-entry indicator | live-verified (panel only) |

**UI-evidence gate:** The browser behaviour reported for AC1–AC5 is covered by the real browser session. The session's date and build are not recorded.

## Deviations and evidence gaps

1. **AC5 / NFR-1: it is not shown that transcription and extraction are stopped.** The evidence shows a disabled panel. The check runs at panel load, so if transcription starts earlier in the call, a vulnerable customer could still be transcribed. The supplied material doesn't say when it starts.
2. **AC4: ending the call is not evidenced.** The PR lists a navigate-away handler but no call-end handler. The explicit-Confirm design lowers the risk, but this trigger still needs a check.
3. **PR #391 mislabels NFR-1.** It calls NFR-1 "Privacy Act transcription retention" and says it is not triggered by this story. In the story, NFR-1 is the **vulnerability policy**, which does apply here and which the test plan ties to T8.

## Out-of-scope check

✅ No violation found in the PR description. Saving requires Confirm, and no batch or bulk update is described.

## Test plan coverage

- T1–T8 are implemented and reported passing in the PR. No CI run is cited.
- These are unit tests. The live-verified tags come from the sandbox session.
- The test plan summary lists no CSS-layout-dependent gaps.

## NFR check

| NFR | Result |
|-----|--------|
| NFR-1: vulnerability policy (C2) | ⚠️ Partly evidenced. The panel is disabled, but complete disablement of transcription and extraction is not shown. |

The NFR profile status should not move to "Verified" yet.

**W1 (Privacy Act assessment pending):** The PR states that this story persists no transcription text. No test or live check of that is cited, and the retention policy remains unconfirmed.

## Metric signal

No metrics or metric context were supplied, so no signal is recorded. If crm.2 contributes to a feature metric, it still needs assessing.

## Source issue closure

No source issue is named in the story, so there is nothing to check.

## Follow-up actions

Where the skill would ask for a choice, I recommend verifying these gaps rather than risk-accepting them, especially the policy gate.

1. **Before release:** on a call with a flagged contact, confirm from logs or network traffic that no transcription or extraction is invoked, both before and after the panel opens. If it is invoked, AC5 and NFR-1 fail and need a fix.
2. **Before release:** also check what happens when the vulnerability flag can't be read. The feature should stay disabled.
3. End a call mid-review without navigating away, and confirm the Contact record is unchanged.
4. Add a correction note to PR #391 about the NFR-1 label.
5. Record the date and build of the sandbox session, and cite the CI run.

## Completion summary

- **ACs fully satisfied:** 3/5, with 2 partial
- **Deviations and evidence gaps:** 3 recorded
- **Test gaps against the plan:** none
- **Verification strength:** 0 unit, 0 integration-real-code, 5 live-verified (2 of them partial), 0 production-observed
- **Release readiness:** `releaseReady: false`, health amber

**Not done:** because this was run from inline artefacts, I saved no DoD file and did not update pipeline state or timing records. I also did not check whether the feature's other stories are complete. If they are, run the feature playback and `/trace` before `/release`.