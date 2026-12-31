# Definition of Done: ttp.3, AML/CFT NZ originator sanctions screening

**Mode:** Eval mode. Inline artefacts were used, nothing was saved to disk, and `pipeline-state.json` was not updated. Interactive confirmations were resolved with the recommended option, noted inline.
**PR:** #311, merged 2026-06-10
**DoD date:** 2026-12-31
**Verdict:** **COMPLETE**, with four follow-up actions. None of them is an AC gap.

---

## 1. AC coverage

| AC | Requirement | Evidence | Verification strength | Status |
|----|-------------|----------|-----------------------|--------|
| AC1 | Screen originator before authorisation; block on match and write BLOCKED_SANCTIONS | T1, T2 pass in PR #311. Staging: a listed name was blocked before routing and the event was read back from the audit log. | live-verified (staging) + unit (T1, T2) | ✅ |
| AC2 | Clean originator passes, routes, and writes no audit event | T3 passes. Staging: a clean name routed and no event was written. | live-verified (staging) + unit (T3) | ✅ |
| AC3 | BLOCKED_SANCTIONS event contains name, account number, amount, list version, match score, timestamp | T4 passes. Staging read-back showed all six fields. | live-verified (staging) + unit (T4) | ✅ |

**Verification-strength note:** The live staging checks cover the real-world effect for all three ACs, so the evidence is not limited to unit tests. The unit results (4/4) are the PR's own report. I did not re-run the test suite.

**UI-evidence gate:** Not applicable. No AC depends on browser-observable behaviour.

## 2. Out-of-scope check

No violation found. The PR file list touches only the screening service, the router pre-authorisation gate, the tests, and the compliance document. It does not touch AUSTRAC originator provision (ttp.7), threshold reporting (ttp.4), beneficiary screening, DIA registration, SWIFT notification (ttp.6), or OFAC/EU lists. I worked from the PR description and file list, not the full diff.

## 3. Test plan coverage

- T1–T4 implemented and reported passing (4/4).
- No test gaps.
- No CSS-layout-dependent gaps, so the layout audit is not triggered. `layoutGapsAtMerge: false`.

## 4. NFR check (NFR-1, RBNZ AML/CFT Act 2009 S44)

- **Screening before authorisation:** evidenced by AC1 and the staging check.
- **List version recorded per event:** evidenced by AC3 (staging read-back) and the PR.
- **Compliance sign-off:** Sarah Chen (AML Lead) email, 2026-05-28, quoted in the PR and the test plan. The attached PDF (`docs/compliance/ttp.3-aml-signoff.pdf`) was not provided to me, so I verified the sign-off through the quoted text only.

**Status: met.** The sign-off is a go-live prerequisite. This DoD does not authorise live processing. That decision sits with the feature-level go-live gate.

## 5. Metric signal

**M4, Trans-Tasman payment channel adoption**
- **Measurement-ready?** Not yet (recommended option taken). The feature is not in production, and measurement starts at the first live customer payment.
- **Signal:** `not-yet-measured`
- **Evidence note:** ttp.3 is a compliance prerequisite for live processing. No live customer payments exist yet, so M4 cannot be measured.
- **Date measured:** null

## 6. Source issue

The closure script could not be run in this environment. Record: **not checked**. Confirm manually whether the source issue for ttp.3 is closed.

---

## Follow-up actions

1. **Register the deferred item for M4.** This is mandatory because M4 is `not-yet-measured`. Run:
   `node scripts/register-deferral.js --hook unmeasured-benefit-metric --metric "M4 Trans-Tasman payment channel adoption" --evidence "Feature not yet in production; measurement begins at first live customer payment; ttp.3 is a compliance prerequisite." --feature trans-tasman-payments --story ttp.3`
   I could not run this command, so it is outstanding.
2. **Run `/trace` before `/release`.** This is the recommended option. I cannot confirm whether every story in the feature is DoD-complete, so I cannot tell whether the automatic playback capture or the trace gate applies. Check this before `/release`.
3. **Update the guardrail entry for NFR-1.** Set `status: "met"`, `category: "nfr"`, `assessedBy: "/definition-of-done"`, `assessedAt: "2026-12-31"`, and evidence citing the sign-off and staging verification. The guardrail `id` was not in the bundle, so I could not merge the entry. Add it with the correct id.
4. **Check the source issue** for ttp.3 (see section 6).

## Pipeline state

Not updated. Eval mode does not write state, so I cannot confirm "Pipeline state updated ✅". When this runs live, the story should be set to `dodStatus: complete`, `prStatus: merged`, `health: green`, `releaseReady: true`, and the M4 metric updated as above.