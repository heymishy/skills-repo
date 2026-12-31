# Definition of Done: credit.fairness-eval-1

**Definition of done: COMPLETE WITH DEVIATIONS ⚠️ (not release-ready)**

All 3 ACs pass on the supplied evidence. Release should wait on two things:
- **The config comment (D1)** was due to be removed before merge. The PR is now merged, with no evidence it was removed.
- **The audit trail (C2)** is only partly proven.

**If the committed config fails to parse (see D1), this verdict becomes INCOMPLETE**, because the script could not run as shipped.

| Item | Value |
|---|---|
| Story | Implement demographic parity evaluation script |
| PR | #251, merged per operator (merge date not supplied) |
| Assessed | 2026-12-31, from inline evidence only; I did not run the code or inspect the repository |
| Test plan and DoR | Test plan summary supplied; DoR not included, assumed to exist and have passed |

## AC coverage

| AC | Status | Evidence | Verification strength |
|---|---|---|---|
| AC1: JSON output per group and dimension | ✅ | T1, S1: all five fields present | `integration-real-code`* |
| AC2: breach gives exit code 1, failing groups on stderr | ✅ | T2, T3, S2: gap 0.20 against threshold 0.05 exits 1 | `integration-real-code`* |
| AC3: all within threshold gives exit code 0 | ✅ | T4, S3 | `integration-real-code`* |

*Inferred from the exit-code and stdout/stderr checks, with no mocking mentioned. If the tests mock the script's internals, retag as `unit`.

This evidence class is adequate because the ACs concern the script's own output, not an external effect. The UI-evidence gate does not apply.

## Constraints and NFRs

| Item | Status | Evidence |
|---|---|---|
| NFR-1: FMA formula | ✅ | T5: 0.70 − 0.55 = 0.15 |
| NFR-2: reproducibility | ✅ | T6: identical stdout across two runs, with sorted output |
| C1: configurable threshold | ✅ | T7, S4: changing the config changes the exit code |
| C2: all gap values and threshold logged on every run | ⚠️ Partial | T3 checks only the failing group and threshold. S5 shows stderr is non-empty and includes the threshold on both run types. Neither shows **all gap values**, particularly on passing runs. |

## Test plan coverage

- All 7 planned tests were implemented and pass (7 passed in 0.42s).
- **Test gap:** no test asserts the full C2 requirement.
- The output is a pytest log with no CI run linked, so passing in CI is unconfirmed.
- No CSS-layout-dependent gaps apply.

## Out-of-scope check

✅ No prohibited functionality was reported. The AU APRA values in D1 are unapproved content, but they do not implement an out-of-scope item.

## Deviations

### D1: Unapproved AU APRA thresholds in the merged config (open)

The deviation record says the comment "must be removed before the PR is merged". That condition appears to have been missed.

I don't accept the "minor, does not affect AC pass/fail" assessment yet, for two reasons:

1. **Compliance:** unapproved thresholds (0.03, 0.04) appear to be in the merged config, against the Compliance team's instruction.
2. **Possible runtime failure:** standard JSON does not allow comments, and Python's `json.load` rejects `//` and `/* */`. The passing tests may use a separate fixture config, in which case they would not catch this. If the "comment" is a key such as `"_comment"`, or the script strips comments, parsing is fine.

### D2: C2 audit trail not fully evidenced (open)

The code may well comply, but the evidence does not show it.

## Decisions taken (non-interactive run)

| Prompt | Option taken | Reason |
|---|---|---|
| D1 handling | Follow-up fix, not RISK-ACCEPT | Compliance required removal |
| C2 test gap | Option 2: create a follow-up | An audit requirement should not rest on partial evidence |

## Metric signal

**Not recorded.** No metric context was supplied, so I cannot name a metric or assign a signal. Test results show the script works, not that a benefit metric has moved.

## Source issue closure

**Not checked.** No source issue was supplied.

## Follow-up actions

| # | Action | Suggested owner | Blocks release? |
|---|---|---|---|
| 1 | Check the merged `config/fairness-config.json`, remove the APRA comment if present, and get Compliance to confirm | Engineering and Compliance | Yes |
| 2 | Run the script against the **committed** config, and add a test that loads that file | Engineering | Yes |
| 3 | Add a test that stderr contains every gap value and the threshold on both passing and failing runs; fix the script if it fails | Engineering | Yes |
| 4 | Link the CI run for PR #251 | Engineering | No |
| 5 | Supply the metric context and record a signal | Product | No |
| 6 | Find out why a pre-merge compliance condition did not block the merge | Tech lead | No |

## Summary

- **ACs satisfied:** 3/3
- **Deviations:** 2 recorded, both open
- **Test gaps:** 1 (C2)
- **Verification strength:** 0 unit / 3 integration-real-code (inferred) / 0 live-verified / 0 production-observed
- **UI-evidence gate:** N/A, no browser-observable ACs

**Pipeline state:** not updated and no artefact saved, as this is an inline run. When recorded, use `releaseReady: false` and `health: "amber"`, with D1 and D2 in `blocker`.

**Next step:** close actions 1–3 and re-run `/definition-of-done`. I can't tell whether other stories in this feature are still open. Once all are DoD-complete, run `/trace` before `/release`.