# Definition of Done: credit.fairness-eval-1 (demographic parity evaluation script)

**PR:** #251, merged
**Verdict: COMPLETE WITH DEVIATIONS**
**Release ready: No**, until follow-ups 1 and 2 are closed

This ran in eval mode on the inline artefacts. I ran no commands or tests, saved no artefact and did not update pipeline state.

## AC coverage

| AC | Status | Evidence | Verification strength |
|----|--------|----------|-----------------------|
| AC1: JSON output per group and dimension | ✅ | T1, S1 | integration-real-code |
| AC2: breach gives exit 1 and failing groups on stderr | ✅ | T2, T3, S2 | integration-real-code |
| AC3: all within threshold gives exit 0 | ✅ | T4, S3 | integration-real-code |

The strength tags assume the tests run the real script. The claims concern local script behaviour, so no live external check is needed. The UI-evidence gate does not apply.

## Out-of-scope check

✅ No violations reported in the PR diff summary or out-of-scope check: no retraining, CCCFA affordability scoring, Gini/ROC-AUC/KS metrics, real-time inference or database storage. The AU APRA comment is a compliance deviation (D1), not implemented scope.

## Test plan coverage

- All 7 planned tests (T1–T7) are implemented and pass (`7 passed in 0.42s`).
- **CI:** the run output does not show whether it came from CI. Confirm the CI run for PR #251.
- **CSS-layout gaps:** none.

## Constraints and NFRs

| Item | Status | Evidence |
|------|--------|----------|
| NFR-1: FMA max-min gap | ✅ | T5 (0.70 − 0.55 = 0.15) |
| NFR-2: deterministic stdout | ✅ | T6 and the stated sort by dimension, then group |
| C1: configurable threshold | ✅ | T7, S4 (raising the config to 0.10 lets a 0.06 gap pass) |
| C2: audit trail | ⚠️ Partly evidenced | See D2 |

No compliance sign-off is included in the material supplied.

## Deviations

**D1: AU APRA comment in `config/fairness-config.json`**
- Compliance required the comment (listing unapproved thresholds 0.03 and 0.04) to be removed **before merge**.
- PR #251 is merged, and nothing supplied shows the comment was removed. Treat it as still present until checked.
- **Possible runtime fault:** standard JSON does not allow comments. If this is a `//` or `/* */` comment, Python's `json` parser will reject the file and the script will fail with the committed config. The tests could still pass if they use their own temporary config. If the "comment" is a `_comment` field, the file will parse.
- The record says D1 does not affect AC pass/fail. That holds only if the committed file parses, so check it first. If it doesn't, AC1–AC3 fail in real use and this verdict becomes **INCOMPLETE**.

**D2: C2 is not fully verified**
- C2 requires **all gap values** and the threshold on stderr on **every run**.
- T3 covers the failing group and threshold. S5 shows that stderr is non-empty and includes the threshold on passing and failing runs.
- Neither shows that all gap values are logged, including those for passing dimensions.
- I chose to add a follow-up test rather than accept the gap, because this is an audit requirement.

## Metric signal

No metric context was supplied, so no metric was assessed and no signal or deferral is recorded.

## Follow-up actions

1. **Check the merged config.** Confirm the AU APRA comment is gone; if not, remove it in a new PR and tell the compliance team it was merged. Then run the script against the committed config.
2. **Verify C2.** Add a test asserting that every gap value and the threshold appear on stderr for both passing and failing runs. Fix the script if it fails.
3. **Confirm CI** passed for PR #251.
4. **Suggested, not required by the ACs:** test a gap exactly equal to the threshold. Floating-point subtraction can push an exact 0.05 gap slightly above 0.05 and wrongly fail it.

## Summary

| Measure | Result |
|---------|--------|
| ACs satisfied | 3/3, subject to the D1 config check |
| Deviations | 2 (D1, D2) |
| Test gaps | 1 (C2 all-gap-values assertion); all planned tests are implemented |
| Verification strength | 0 unit, 3 integration-real-code, 0 live-verified, 0 production-observed |
| UI-evidence gate | N/A, no browser-observable ACs |
| Source issue closure | Not checked, no source issue supplied |

Hold `/release` until the config and audit-trail follow-ups are closed. If this is the feature's last story, run `/trace` before releasing.