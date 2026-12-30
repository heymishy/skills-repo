# Definition of Done: credit.fairness-eval-1

**Story:** Implement demographic parity evaluation script
**PR:** #251, merged (merge date not supplied)
**Assessed:** 2026-12-30
**Mode:** Inline artefacts. Nothing was saved, and `pipeline-state.json` was not updated.

## Verdict: COMPLETE WITH DEVIATIONS ⚠️

All three ACs are satisfied. **Don't treat the story as release-ready yet.** It is unconfirmed whether the compliance-flagged comment was removed before merge, and the audit trail (C2) is only partly evidenced.

## AC coverage

| AC | Result | Evidence | Verification strength |
|----|--------|----------|-----------------------|
| AC1: JSON output per group and dimension | ✅ | T1, S1 | `integration-real-code` |
| AC2: breach gives exit 1 and failing groups on stderr | ✅ | T2, T3, S2 | `integration-real-code` |
| AC3: all within threshold gives exit 0 | ✅ | T4, S3 | `integration-real-code` |

The strength tags assume the tests and scenarios run the real script, as the descriptions suggest. The test source was not supplied.

## Constraints and NFRs

No NFR profile was supplied, so this uses the story's NFRs and constraints.

| Item | Result | Evidence |
|------|--------|----------|
| NFR-1: FMA max minus min formula | ✅ | T5: 0.70 − 0.55 = 0.15 |
| NFR-2: deterministic output | ✅ | T6, and ordering sorted by dimension then group |
| C1: threshold read from config | ✅ | T7, S4 |
| C2: stderr logs **all** gap values and the threshold on every run | ⚠️ Partly evidenced | S5 shows stderr is non-empty and includes the threshold. T3 covers the failing group. Nothing shows that **all** gap values are logged, particularly on passing runs. |

## Deviations

**D1: AU APRA threshold comment in `config/fairness-config.json` (open, removal unconfirmed)**
- Compliance required the comment (alternatives 0.03 and 0.04) to be removed **before merge**.
- PR #251 is merged, and nothing supplied shows that it was removed.
- **Possible runtime problem:** standard JSON does not allow comments. If this is a literal `//` or `/* */` comment and the script uses `json.load`, it will fail on the committed config. The passing tests would not catch this if they use their own temporary configs.
- AC results are unaffected only if the committed config loads correctly.

## Scope and test coverage

- **Out of scope:** no violations. No retraining, CCCFA scoring, Gini/ROC-AUC/KS, real-time inference or database storage.
- **Test plan:** T1–T7 are all implemented, with 7 passing in 0.42s. The output doesn't show whether this was a CI run, so CI status is unconfirmed.
- **CSS layout gaps:** none. The UI-evidence gate does not apply.
- **Source issue:** none identified in the inputs, so closure was not checked.

## Observations (not scored as deviations)

- **Threshold boundary is untested.** In Python, `0.65 - 0.60` gives `0.050000000000000044`, which exceeds `0.05`. If the script compares raw floats, a gap exactly at the threshold could wrongly fail AC3.
- **Per-group `gap` is ambiguous.** AC1 asks for a gap per group, while NFR-1 defines it per dimension. Confirm that compliance understands what each row's `gap` and `pass` mean.

## Metric signal

No metric context was supplied, so no metric was assessed. My default is **not yet measurable**. No signal or deferral was recorded.

## Follow-up actions

1. **D1, before release:** check the config on the main branch with `python -m json.tool config/fairness-config.json`, and search it for "APRA". A `_comment` key would parse, so both checks are needed. If the text is there, remove it in a follow-up PR and tell compliance it was merged.
2. **C2, before release:** run the script against the committed config with passing and failing inputs. Confirm stderr lists every gap and the threshold, and add a test for this.
3. **CI:** confirm the seven tests passed in CI for PR #251.
4. **Boundary:** add a test where the gap equals the threshold, and fix the comparison if it fails.

## Summary

- **ACs satisfied:** 3/3
- **Deviations:** 1 (D1)
- **Test gaps:** none against the plan; C2 and boundary coverage are weak
- **Verification strength:** 0 unit, 3 integration-real-code, 0 live-verified, 0 production-observed
- **UI-evidence gate:** N/A
- **Release ready:** no, pending follow-ups 1 and 2

**Before `/release`:** whether every story in the feature is DoD-complete could not be checked from these inputs. If they all are, run `/feature-playback` and then `/trace` first.