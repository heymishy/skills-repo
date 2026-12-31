# Definition of Done: credit.fairness-eval-1

**Verdict: COMPLETE WITH DEVIATIONS**

Run in eval mode: the artefact is shown inline and was not saved, and `pipeline-state.json` was not updated.

**Entry conditions:** PR #251 is reported merged. The story, test plan, and DoR artefacts are taken as present and passed.

**Source issue:** Not checked. This run has no `gh` or script access.

## 1. AC coverage

| AC | Status | Evidence | Verification strength |
|----|--------|----------|-----------------------|
| AC1: JSON `{ "groups": [...] }` to stdout | ✅ | T1, scenario S1 | integration-real-code |
| AC2: gap > threshold → exit 1, failing groups to stderr | ✅ | T2, T3, scenario S2 | integration-real-code |
| AC3: all within threshold → exit 0 | ✅ | T4, scenario S3 | integration-real-code |

No ACs are browser-observable, so the UI-evidence gate does not apply. All evidence comes from running the script, not from production observation.

## 2. Constraints and NFRs

| Item | Status | Evidence |
|------|--------|----------|
| NFR-1: FMA gap = max − min per dimension | ✅ | T5, three-group case (0.70 − 0.55 = 0.15) |
| NFR-2: identical stdout on identical input | ✅ | T6, two runs compared; ordering is sorted by dimension, then group |
| C1: threshold read from `config/fairness-config.json` | ✅ | T7, scenario S4 (threshold raised to 0.10, exit code changes) |
| C2: stderr audit log with all gaps and threshold | ✅ | T3, scenario S5 |

## 3. Out-of-scope check

No violations reported: no retraining, CCCFA scoring, Gini/ROC-AUC/KS, database writes, endpoints, or real-time inference.

## 4. Test plan coverage

All 7 planned tests are implemented and pass (`7 passed in 0.42s`). No test gaps. No CSS-layout-dependent gaps, so the layout audit does not apply.

## 5. Deviations

**D1 (open, compliance-relevant): unapproved threshold content is in merged main.**
- The committed `config/fairness-config.json` contains a comment listing AU APRA threshold alternatives (0.03, 0.04).
- Compliance flagged this and asked for removal before merge. The PR has already merged, so the content is now on main.
- JSON does not allow comments. Tests pass, so either the loader tolerates them or the file differs from the description. This needs checking, because an unparseable config would break C1 in production.
- This is not an AC failure, and the script reads the threshold correctly. It is an unresolved compliance issue.

**Recommended action (not accepted as RISK-ACCEPT):** open a follow-up PR now that removes the comment. Confirm the config parses with the repo's loader. Get compliance to confirm the removal before `/release`. I have not recorded RISK-ACCEPT, because compliance has already rejected this content.

## 6. Metric signal

No metric context was supplied in the input. Metric signals were not assessed, and `pipeline-state.json` metrics were not written. This needs to be completed before `/release`.

## 7. NFR and guardrail status

- NFR-1 and NFR-2: met, with evidence above.
- Compliance sign-off for the FMA methodology is not evidenced in the inputs. Record it as `not-assessed` until someone confirms it.

## Outcome

| Field | Value |
|-------|-------|
| ACs satisfied | 3 / 3 |
| Deviations | 1 open (D1) |
| Test gaps | none |
| Verification strength | 3 integration-real-code, 0 live-verified, 0 production-observed |
| Layout gaps at merge | not applicable |
| `releaseReady` | **false** |
| `health` | **amber** |
| Blocker | D1: unapproved threshold comment on main |

**Follow-up actions**
1. Remove the AU APRA comment from `config/fairness-config.json` in a new PR. Confirm the config parses. Get compliance sign-off.
2. Complete the metric signal assessment.
3. Confirm compliance sign-off for the FMA methodology.
4. Re-run `/definition-of-done` or confirm D1 is closed before `/release`.

**Not done in this run:** the source-issue closure check, the automatic playback capture (feature-completion status unknown), the trace check, and the `pipeline-state.json` write. None of these can be confirmed from this run, so I am not reporting pipeline state as updated.