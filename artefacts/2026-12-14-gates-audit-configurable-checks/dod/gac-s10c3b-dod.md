# Definition of Done: Report the organisation rule file in continuous integration (advisory) (gac-s10c3b)

**PR:** https://github.com/heymishy/skills-repo/pull/1218 | **Merged:** 2026-12-21 (merge commit 9e9af6fd8)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c3b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c3b-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10c3b-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-21

**Outcome:** COMPLETE WITH DEVIATIONS

**RELEASE RULE (read first): `releaseReady` is recorded as `true` for this story, and also for gac-s10c3a (it had been held `false` only because its reader is inert without this report).** The reason: the report is advisory only, it never changes the exit code of `skills validate --story --ci`, and it has now been seen working in a real continuous integration (CI) job: the Assurance Gate log of PR 1218 shows the new report lines for each story (`ADVISORY (organisation rules): judged base origin/master hash none`, then `H2 PASS`), which proves in the real job that `GITHUB_BASE_REF` is set and `origin/<base>` resolves (verification scenario 13). The owner can overrule both settings; this is an assessment, not an approval of any promotion.

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. Evidence here is `integration-real-code`, plus one `live-verified` observation of the report lines in the real CI log of PR 1218. I re-ran on merged master (with `NODE_PATH` pointing at the main checkout's `node_modules`): `tests/check-gac-s10c3b-ci-report.js` 78 passed, 0 failed (7.5 seconds here, about 5 seconds alone); `tests/check-gac-s1-check-list.js` 56 passed, 0 failed; `node scripts/check-gate-list.js` OK, 124 entries match the sources.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: with a base file whose both minimums are 4 and a head file that removes the raise, the last line is the `H2 FAIL` line (found 3) and the first line is the version line of the base file. Passes in the story test file. | `integration-real-code` | None |
| AC1b | ✅ | Criterion: a head file that raises further is not applied; the lines are the same as AC1. Passes. | `integration-real-code` | None |
| AC2 | ✅ | Criterion: a base branch with no rule file and a head that adds one gives `judged base origin/<ref> hash none` and the line that the head file was not applied and takes effect once merged. Passes; seen in the real CI log of PR 1218 as `judged base origin/master hash none`. | `integration-real-code`, `live-verified` | None |
| AC3 | ✅ | Criterion: a malformed base file with a valid head holding a below-floor setting is judged by the head, with one `rejected in the head file` line. Passes. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: a malformed base with a malformed, absent or folder head prints the `FAIL base file is malformed ... head file ...` line, one row each. Passes. | `integration-real-code` | None |
| AC5 | ✅ | Criterion: an unresolvable base ref prints the `FAIL the base branch could not be read; re-run this job` line as the last line, without saying the file is malformed. Passes (T49 pins it). | `integration-real-code` | None |
| AC6 | ✅ | Criterion: a base file that is a folder, a submodule or 2 MB prints the matching `FAIL base file ...` line. Passes. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: a local run (`GITHUB_BASE_REF` unset or empty) judges the checked-out file for valid, malformed, absent and folder rows. Passes. | `integration-real-code` | None |
| AC8 | ✅ | Criterion: the first line equals `judged <base\|head\|checked-out\|none> <ref or path> hash <hash or none>` with real values, naming the base ref. Passes; seen live in the CI log of PR 1218. | `integration-real-code`, `live-verified` | None |
| AC9 | ✅ | Criterion: with a signed-off story whose report ends in an `H2 FAIL`, the exit code is 0 and the SKIP and Results lines are unchanged; an unsigned story still exits 1. Passes. | `integration-real-code` | None |
| AC10 | ✅ | Criterion: if the reader throws or `git` cannot be started, the single line `ADVISORY (organisation rules): the report could not be produced` is printed, with exit code and other output unchanged. T50 and T35 prove the could-not-be-produced paths. | `integration-real-code` | Deviation: see Scope Deviations 1 (the unresolvable base ref case) |
| AC10b | ✅ | Criterion: an unsigned slug with no definition-of-ready file prints the `no definition-of-ready file was found ... nothing was judged` line, exit code that of `checkHGates`. Built to T51. | `integration-real-code` | None |
| AC11 | ✅ | Criterion: `SKIP_RULE_FILE`, `CI`, `GITHUB_EVENT_NAME` and `GITHUB_HEAD_REF` set in turn leave the file judged and the result unchanged. Passes. | `integration-real-code` | None |
| AC12 | ✅ | Criterion: `node scripts/check-gate-list.js` passes and every entry citing the `assurance-gate.yml` line that spawns `bin/skills validate --story` has a matching citation. The script reports OK with 124 entries matching; the story test selects the entries by that evidence. | `integration-real-code` | None |
| AC13 | ✅ | Criterion: a definition-of-ready file with no story reference header and a raised base file ends with the `H2 FAIL: the definition-of-ready artefact has no story reference header ...` line. Passes. | `integration-real-code` | None |
| AC14 | ✅ | Criterion: `judgeRuleBytes` and `loadWorkingCopyRules` give identical results for the same bytes apart from the extra `rejections` field, and `checkHGates` is unchanged for a fixed set of stories. Passes. | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **AC10 wording (deviation, explicit decision on the story wording still open).** The story says that if git cannot be started the report says `could not be produced`. The merged gac-s10c3a reader reports `ref-unavailable` for an unresolvable base instead, so the report prints `ADVISORY (organisation rules): FAIL the base branch could not be read; re-run this job` for that case, with the exit code unchanged (T49 pins it; T50 and T35 prove the `could not be produced` paths). The PR body stated this and recommended accepting it as built and editing the story wording. The owner merged the PR but gave no separate explicit answer on the deviation: the position is merged with the deviation stated in the PR body, and the decision on the story wording is still open. I do not claim approval.
2. **Plan example wrong.** The plan's below-floor example was wrong; the test uses 5 and 1.
3. **No-definition-of-ready line.** It has no `(local run)` suffix (T75).
4. **AC10b** was built to T51.
5. **Nested runs off by default** (`GAC_NESTED_CHECKS=1` turns them on); the suite already runs those files.
6. **Test count.** 78 assertions (the test plan listed 75 tests; the additions T73 to T75 came from the independent review).

## Test Plan Coverage

**Tests from plan implemented:** 78 assertions against 75 planned tests (the review added T73 to T75).
**Tests passing in CI:** 78 / 78, and all PR checks passed on the second CI run.

**Red-first:** before any source edit the story test file ran 12 passed, 63 failed.
**Independent review:** PASS WITH FINDINGS, no high finding. 30 mutations were tried: 26 killed, three survivors killed by T73 to T75 added after the review, one equivalent.
**CI history (honest record):** the first CI run of the PR failed (`Lint, typecheck, test, build`) on a new regression in the story's own test file. T66 compared `governance/check-list.json` against a frozen copy of the file and drifted when master moved (gac-s10b2b2 re-pointed 14 `journey.js` citations from line 2887 to 2904). It was reproduced on Linux (WSL) by merging master into the branch, and fixed by making T66 and T65 ignore the line and text of citations on files the story does not change (those lines are guarded by `scripts/check-gate-list.js`) and T71 find the workflow step by content; fix commit 73798a4ee. The second CI run passed all checks. Lesson now in every brief: never freeze a copy of a file other stories also edit, and run the story's tests on a merge with current master (on Linux via WSL) before opening a PR.
**Full suite in a clone:** 957 files, 3 failed, the three known timing tests.

**Gaps (tests not implemented):** None. Gaps in evidence: (1) the owner's decision on the AC10 wording is open; (2) the `H2 FAIL` and failure paths were proved by tests only; the real CI log showed the `none` and `H2 PASS` paths.

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Advisory only: exit code never changed by the report | ✅ | AC9 passes; the report is built completely before printing |
| Security: no file text and no network use | ✅ | N2 passes |
| Audit | Not applicable: no new recorded event | |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Metric 5 (tenants use the configurability) | ✅ | After release | The CI report now states which rule file was judged |
| Tier 3 metric (no edit takes effect below a platform floor) | ✅ | After release | A raise removed on a branch is reported against the base branch's file |

---

## Outcome

**COMPLETE WITH DEVIATIONS**

All 16 acceptance criteria are satisfied against the merged code and the 78 assertions, and the report was seen in a real CI job. The deviation is the AC10 wording, merged with the deviation stated in the PR body and the decision on the story wording still open. Follow-up actions: (1) owner to decide whether to accept the AC10 behaviour as built and edit the story wording; (2) the `gac-s10c1b` test file (87 to 107 seconds alone) remains a proposed follow-up to speed up, not started and not approved.

---

## DoD Observations

1. The harness did not move the story's `stage` on the `gate-advance` to `definition-of-done` (the seventh time); a separate `node bin/skills advance ... stage=definition-of-done` is needed. /improve candidate.
2. A story test that freezes a copy of a file other stories also edit will fail when master moves; the check-list file is the example. /improve candidate for the test-plan skill.
