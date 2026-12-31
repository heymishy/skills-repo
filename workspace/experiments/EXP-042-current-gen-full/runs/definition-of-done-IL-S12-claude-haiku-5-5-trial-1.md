# Definition of Done: credit.fairness-eval-1

**Verdict: COMPLETE WITH DEVIATIONS**

Run mode: non-interactive, inline artefacts. Nothing was saved to disk and `pipeline-state.json` was not updated, per eval-mode rules. Entry conditions are taken as met by the bundle: PR #251 is merged, and the story, test plan, and DoR summaries were supplied inline. Source-issue closure was not checked because no `gh` or repository access is available in this run.

## Step 1: Story and PR

- **Story:** credit.fairness-eval-1, Implement demographic parity evaluation script
- **PR:** #251, merged
- **ACs to check:** 3 (AC1–AC3), plus NFR-1, NFR-2, C1, C2
- **Tests from plan:** 7 (T1–T7)

## Step 2: AC coverage

| AC | Requirement | Evidence | Verification strength | Status |
|---|---|---|---|---|
| AC1 | JSON `{ "groups": [...] }` to stdout with group, dimension, gap, threshold, pass | T1 PASS; S1 PASS | integration-real-code (inferred from the test description; the run environment was not inspected) | ✅ |
| AC2 | Any gap above threshold → exit 1; failing groups logged to stderr | T2 PASS; T3 PASS; S2 PASS | integration-real-code | ✅ |
| AC3 | All groups within threshold → exit 0 | T4 PASS; S3 PASS | integration-real-code | ✅ |

No AC is ❌.

## Step 3: Out-of-scope check

Clean. No retraining, CCCFA affordability, Gini/ROC-AUC/KS, real-time inference, database writes, or API endpoints. The threshold is read from config, not hardcoded.

## Step 4: Test plan coverage

All 7 tests passed in the supplied run (`7 passed in 0.42s`). No test gaps.

- **Layout gap audit:** N/A. The plan has no CSS-layout-dependent gaps.
- **UI-evidence gate:** N/A. No browser-observable ACs.

## Step 5: NFR check

| Item | Evidence | Status |
|---|---|---|
| NFR-1 (FMA gap = max − min per dimension) | T5 on a three-group case (0.70 − 0.55 = 0.15); the formula was verified | ✅ Met |
| NFR-2 (reproducibility) | T6: two runs with identical input produce identical stdout; ordering is sorted by dimension, then group | ✅ Met |
| C1 (threshold from config, not hardcoded) | T7 and S4: raising config to 0.10 flips the 0.06 gap to pass | ✅ Met, with the caveat in D1 |
| C2 (audit log on every run) | T3 and S5: stderr is non-empty on passing and failing runs and includes the threshold | ✅ Met |

## Step 6: Metric signal

No metric context was supplied in the bundle, and no `metrics` entries are linked to this story. Nothing was recorded. The operator should confirm whether this story contributes to any feature metric; if it does, the signal needs capturing in a follow-up run.

## Deviations

**D1: Compliance-sensitive content in the merged config (open, not resolved by merge).**

The deviation record says `config/fairness-config.json` contains a comment listing AU APRA threshold alternatives (0.03, 0.04). Compliance flagged these as premature, since AU APRA thresholds are not approved for use. The record says the comment must be removed before merge. PR #251 has since merged, so the comment is presumably on the main branch now. This does not change any AC result, but it is an unresolved compliance item.

There is also a technical inconsistency to check. JSON does not support comments. If the file contains a comment, a standard `json.load` would fail, yet T1–T7 pass. Either the parser is lenient, the comment was not in the file that was tested, or the deviation record is stale. Someone should open the file on main to confirm what is actually there.

## Completion output

> **Definition of done: COMPLETE WITH DEVIATIONS ✅**
>
> ACs satisfied: 3/3
> Deviations: 1 recorded (D1)
> Test gaps: none (7/7 passing)
> Verification strength: 0 unit / 3 integration-real-code / 0 live-verified / 0 production-observed (inferred, see AC table)
> UI-evidence gate: N/A, no browser-observable ACs
>
> **Follow-up actions:**
> 1. Open `config/fairness-config.json` on main and confirm whether the AU APRA comment is present. If it is, remove it in a follow-up PR and get compliance sign-off that the file is clean.
> 2. Confirm the file parses as valid JSON. If the comment is there, the config may be invalid for other consumers, and the test suite may be parsing it leniently.
> 3. Confirm whether this story contributes to any feature metric, and if so capture its signal.
> 4. Optionally, add a test that asserts the config file contains no threshold values other than the approved NZ FMA default, so this class of issue is caught automatically.