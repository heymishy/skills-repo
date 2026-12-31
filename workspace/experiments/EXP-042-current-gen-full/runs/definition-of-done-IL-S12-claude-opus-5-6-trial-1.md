# Definition of Done: credit.fairness-eval-1

**Verdict: COMPLETE WITH DEVIATIONS ⚠️ (not release-ready)**

All 3 ACs are satisfied and all 7 tests pass. Release should wait on two things: the unapproved AU APRA comment in the merged config, and incomplete evidence for the C2 audit trail.

**Story:** Implement demographic parity evaluation script
**PR:** #251, merged per the operator (merge date not supplied)
**Assessed:** 2026-12-30
**Mode:** Inline bundle, so I saved no files and ran no commands. Findings rest on the supplied evidence; I did not inspect the code.

## AC coverage

| AC | Satisfied? | Evidence | Verification strength | Deviation |
|----|-----------|----------|-----------------------|-----------|
| AC1: JSON output per group per dimension | ✅ | T1, S1: stdout matches the schema with all five fields | `integration-real-code` | None |
| AC2: Breach gives exit code 1, failing groups on stderr | ✅ | T2, T3, S2: gender gap 0.20 > 0.05 gives exit 1 | `integration-real-code` | None |
| AC3: All within threshold gives exit code 0 | ✅ | T4, S3: exit 0, all `"pass": true` | `integration-real-code` | None |

- **Strength tags:** These are inferred from the tests checking exit codes, stdout and stderr. The ACs describe local script behaviour, so this evidence class is sufficient.
- **UI-evidence gate:** N/A, as no AC is browser-observable.

## Constraints and NFRs

| Item | Status | Evidence |
|------|--------|----------|
| NFR-1: FMA formula | ✅ Met | T5: max 0.70 − min 0.55 = 0.15 across three groups |
| NFR-2: Reproducibility | ✅ Met | T6: identical stdout across two runs, with sorted group order |
| C1: Configurable threshold | ✅ Met, subject to D1 | T7, S4: raising config to 0.10 changes the exit code |
| C2: Audit trail | ⚠️ Partly evidenced | See D2 |

## Deviations

### D1: Unapproved AU APRA thresholds in the merged config
The record says this comment **must be removed before the PR is merged**. PR #251 is now merged, and nothing supplied shows the comment was removed. I am treating it as a missed pre-merge compliance condition that is still open.

The record calls this minor, with no effect on the ACs. That depends on the comment's form:
- **Literal `//` or `#` comment:** This is invalid JSON, and Python's standard `json` parser would reject the file. The script could then fail on the shipped config, even if the tests pass using their own config.
- **`_comment`-style key:** The file parses, and the issue is limited to compliance confusion.

The evidence does not say which form was used, or whether any test loads the committed file.

### D2: C2 audit trail not fully evidenced
C2 requires **all gap values** and the threshold on every run. T3 checks only the failing group and threshold. S5 confirms that stderr is non-empty and includes the threshold on passing and failing runs, but not that every gap is logged.

This is an evidence gap, not a confirmed defect.

## Out-of-scope check

✅ No violations. The PR summary shows no retraining, CCCFA, Gini/ROC-AUC/KS, real-time inference or database work.

The AU APRA values are not on the out-of-scope list, but they are unapproved content and are covered by D1.

## Test plan coverage

- **Implemented and passing:** 7/7 (`pytest tests/test_evaluate_fairness.py -v`).
- **CI status:** Not confirmed. The output supplied does not say whether it came from CI.
- **Coverage gap:** No test is shown asserting all gap values in stderr on a passing run (D2).
- **CSS-layout-dependent gaps:** None.

## Metric signal

No metric context was supplied, so I cannot assign a signal or name a metric. If this story contributes to one, record it as `not-yet-measured` unless there is a result from real credit-decision data. Passing tests are not evidence of a fairness outcome.

## Source issue closure

Not checked, as no source issue was supplied.

## Follow-up actions

| # | Action | Suggested owner | Blocks release? |
|---|--------|-------|-----------------|
| 1 | Check the config on the main branch. If the AU APRA comment is still there, remove it in a follow-up PR and get compliance confirmation. | Engineering, Compliance | Yes |
| 2 | Run the script against the committed `config/fairness-config.json` and record that it parses and exits correctly. | Engineering | Yes |
| 3 | Add a test that every gap value and the threshold appear in stderr on both passing and failing runs. Fix the script if it fails. | Engineering | Yes |
| 4 | Confirm that the test suite passed in CI for the merged commit. | Engineering | Yes |
| 5 | Record the source and approval for the 0.05 "NZ FMA default" threshold, as the bundle gives none. | Compliance | Recommended |
| 6 | Identify the contributing metric, if any, and record its signal. | Product | No |

**Choices made for this non-interactive run:** I chose follow-up work over RISK-ACCEPT for D1 and D2, because both concern compliance and nobody was available to accept the risk.

## Completion summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> ACs satisfied: 3/3
> Deviations: 2 recorded
> Test gaps: 1 (C2 gap values)
> Verification strength: 0 unit / 3 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: N/A — no browser-observable ACs

**Pipeline state:** Not updated, as required for inline mode. The values to record are `dodStatus: "complete"`, `prStatus: "merged"`, `health: "amber"` and `releaseReady: false`, with D1 and D2 noted in `blocker`.

**Next step:** Do not run `/release` for this story until actions 1–4 are closed. I couldn't check whether the feature's other stories are complete. Once they are, run `/trace` before `/release`.