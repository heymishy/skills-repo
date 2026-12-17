# Definition of Done: Workflow input hardening (wfh-s1)

**PR:** https://github.com/heymishy/skills-repo/pull/1204 | **Merged:** 2026-12-18 (merge commit f485e7741)
**Story:** artefacts/2026-12-18-workflow-input-hardening/stories/wfh-s1.md
**Test plan:** artefacts/2026-12-18-workflow-input-hardening/test-plans/wfh-s1-test-plan.md
**DoR artefact:** artefacts/2026-12-18-workflow-input-hardening/dor/wfh-s1-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge
**Date:** 2026-12-18

**Outcome:** COMPLETE WITH DEVIATIONS

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. The scripts were run locally with bash; the first run on a hosted runner is the pull request's own checks.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: the commit message, head branch name and values from earlier steps reach the scripts through environment variables. Evidence: the new test reads each changed step; both independent reviews parsed the workflow files and confirmed the entries are on the right steps | `integration-real-code` | None |
| AC2 | ✅ | Criterion: ordinary values give the same outputs. Evidence: the second reviewer ran 69 ordinary cases old against new with zero differences in output file, stdout or exit code | `integration-real-code` | None |
| AC3 | ✅ | Criterion: special-character values are handled as plain text. Evidence: new test and reviewer runs with quotes, dollar signs, backticks, newlines, backslashes, percent signs, braces and spaces; only the expected output keys were written | `integration-real-code` | One minor residual noted by both reviews in an unchanged line; judged outside the story |
| AC4 | ✅ | Criterion: the test fails on a pasted free-text event value and passes on the repository. Evidence: red run on the old workflows (24 failures), green on the new | `integration-real-code` | None |
| AC5 | ✅ | Criterion: the existing tests that read the two workflows still pass. Evidence: all nine pass | `integration-real-code` | None |
| AC6 | ✅ | Criterion: values from earlier steps reach scripts through environment entries. Evidence: as AC1; ordinary values identical | `integration-real-code` | None |
| AC7 | ✅ | Criterion: an end-of-options marker before the branch name argument. Evidence: ordinary names give the same result; a value starting with a dash is read as the value (checked under node 22; the workflow's own node version was not run) | `integration-real-code` | Not run under the workflow's node version |
| AC8 | ✅ | Criterion: the widened scan reports each kind of pasted value and passes on the repository. Evidence: 36 sample workflows reported by the reviewer, no false failures on 8 samples, 22 single-line reverts each made the test fail | `integration-real-code` | A few forms are not scanned (quoted keys, an inline mapping form, other actions' script inputs); none is used by any workflow |

---

## Source Issue Closure

No source issue.

## Scope Deviations

The owner approved adding `governance/check-list.json` to the contract for pinned line numbers; a further 19 stale pins were re-pointed afterwards as an accuracy-only change under the owner's standing instruction on mechanical contract additions. The story was widened once with the owner's agreement (values from earlier steps, the end-of-options marker, the wider scan) and the owner signed off the widened scope.

## Process Deviations

The artefacts first named more detail than the wording rule allows and were trimmed before the pull request. Two independent reviews: PASS and PASS (not independent of the model).

## Test Plan Coverage

90 tests pass. Full suite in a disposable clone: 942 files, 3 failed, none a code fault (two pass alone; `check-pcr-s1-test-runner` is the load-sensitive timing test). The pull request's own checks ran the workflows for the first time.

## NFR Status

None identified.

## Follow-ups

- Look at the pull request's workflow runs for anything that behaved differently from the local comparison.
- The test shells out to bash; a Windows machine without Git Bash first on the path may use another shell.
- A job-level environment value set from event text would pass the scan's allow-list; no workflow does this.
- Other places that substitute fixed or numeric values into script text are allow-listed with a reason each.

## Metrics

Places where an event value is substituted into workflow script text: none that the test flags; the test now holds that.
