# Definition of Done: Let a person label a sample of judged outputs, and keep how often the judge agrees (gac-s9b)

**PR:** https://github.com/heymishy/skills-repo/pull/1233 | **Merged:** 2026-12-22 (00:55:29 UTC; merge commit 4b1582825)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s9b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s9b-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s9b-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

The change adds a terminal command (`scripts/judge-labels.js`, with `sample`, `label` and `agreement`), its module `src/enforcement/judge-labels.js`, an empty tracked labels file `governance/judge-labels.jsonl`, and an extension of `scripts/check-eval-results.js` to check that file. There is no screen, no model call, no network and no key. The labelling output never prints the judge's verdict (the judge's pass or fail is read in one place only, the agreement computation) and the saved output's hash is checked before any text is shown. `releaseReady` is not set for this story: it was not asked for. The deviations are listed under Scope Deviations: ten tests were added after the plan by the independent reviewer, the wall-clock guard was widened, one file was omitted from the contract's file list, and two planned manual or real-data verifications were not run.

---

## AC Coverage

Layer: every row is asserted by the plain Node story file `tests/check-gac-s9b-judge-labels.js` (27 tests: the planned T1 to T15 (T1 to T15 are the test plan's test numbers), N1 (the wall-clock guard) and N2 (hygiene), plus R1 to R10 (the ten tests added by the independent reviewer)). The test plan's own mapping of criteria to tests is used; where the independent review says an added test also pins a criterion, that test is named. No criterion depends on browser layout.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: a sample of 30 judged runs from at least 5 skills is saved under a sample id with the seed, the same seed gives the same sample, and fewer than 30 eligible runs or fewer than 5 skills is refused with the shortfall named and nothing appended. Passes (T1, T2, T3; R4 added the round robin and the exact 30-run and 5-skill boundaries, other refreshes and non-corpus runs). | `integration-real-code` | R4 added after the plan: the boundaries and the round robin were not pinned by the planned tests |
| AC2 | ✅ | Criterion: the person sees only the skill, the case id and the output text, never the judge's verdict or scores, and the label is appended with name, date and output hash before the next item is shown. Passes (T4, T5). The reviewer read every print path and probed with outputs containing the words pass, fail, verdict and score. | `integration-real-code` | None |
| AC3 | ✅ | Criterion: an output whose hash does not match its run line is refused with the item named, no label is saved and the text is not shown. Passes (T6; R1 added that the refusal prints nothing of the output, the verdict or the scores and asks nothing; R2 added the output path guard). | `integration-real-code` | R1 and R2 added after the plan: the hash-refusal path printing and the path guard had no test |
| AC4 | ✅ | Criterion: with 30 labelled items from at least 5 skills one agreement record is appended with the agreement, sample size, skills, labeller names and date; a stand-in with 24 of 30 agreeing gives 0.8. Passes (T7, T12; R8 added that a second agreement is refused). | `integration-real-code` | R8 added after the plan |
| AC5 | ✅ | Criterion: agreement asked for with fewer than 30 labelled items, or fewer than 5 skills, is refused saying what is missing and appends nothing, and the verdict was never printed by an earlier command. Passes (T8, T9). | `integration-real-code` | None |
| AC6 | ✅ | Criterion: an item that already has a label is refused and the earlier label is unchanged. Passes (T10; R5 added that the label step itself, not only the command, refuses a second label and a changed output). | `integration-real-code` | R5 added after the plan |
| AC7 | ✅ | Criterion: the labels file passes the check only if every line is valid and earlier lines are unchanged; a label without a sample, an agreement without 30 labelled items, or an edited earlier line fails naming the line. Passes (T11, T13; R6 added the checker's own rules: a carriage return, a repeated label, a bad labeller name and a wrong ratio; R7 added the comparison with the base ref through a real git repository; R10 added the line-feed guard before appending). | `integration-real-code` | R6, R7 and R10 added after the plan. The checker does not recompute `agreed` from the run lines or compare a label's hash with the run line (accepted low finding L2; the story's AC7 does not require it) |
| AC8 | ✅ | Criterion: control characters and terminal escape sequences are removed from what is printed, and a labeller name outside the allowed characters is refused. Passes (T14, T15; R3 added slash, line break and inner control characters in names; R8 added an unknown-sample error text with no control characters; R9 added trimming of the saved name and case-insensitive answers). | `integration-real-code` | R3, R8 and R9 added after the plan |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Ten tests added after the plan, 17 built tests became 27.** The independent reviewer ran 50 mutations (small deliberate faults put into the code to see whether the tests notice); 23 survived the builder's 17 tests, and the ten added tests R1 to R10 killed all 23. Three further mutants are equivalent (no test can tell them from the original). The 17 built tests are T1 to T15 plus N1 and N2; the plan listed T1 to T15, N1 and N2 as well.
2. **The wall-clock guard (N1) was widened from 25 seconds to 60 seconds in the pull request.** The file takes 8 to 14 seconds alone (the story's target is under 10 seconds alone; quiet runs took 8.1 to 8.3 seconds, and one run while other agents were working took 13.8 seconds) and would have failed a 25 second guard under full-suite load. The 60 second figure is only a hang guard; the runner kills a file at 120 seconds. The story's under-10-seconds target is met only when the file runs quietly alone. A run for this assessment on master took 15.6 seconds on a busy machine, which is above the story target.
3. **`governance/judge-labels.jsonl` was named by the story but omitted from the contract's file list.** It was built (new, tracked, empty, append-only, LF endings) and the review confirmed it. The contract's list is the authoring gap; the story is correct.
4. **One planned verification was not run.** Manual verification scenario 5 (a real terminal session: typing at a real terminal, Ctrl-D and Ctrl-C) was not run. The reviewer ran the piped input path (normal and empty answers, end of input, CRLF and no final line feed) and found no bug, which covers end of input but not a live terminal. The owner must run scenario 5.
5. **No real data was used.** Everything used made-up run lines and output files in temporary folders. The real sample needs a real refresh, which is the separate step gac-s8c; the owner runs that.
6. **Accepted low findings, open for the owner (review record L1 to L4).** L1 (23 survivors) was fixed by R1 to R10. L2: the checker does not recompute `agreed` from the run lines and does not compare label hashes with the run lines, so a hand-written agreement line with a consistent but wrong count would pass the check; a small later story if wanted. L3: the output path guard allows any file under the repository root, not only the refresh folder, and does not resolve symbolic links; this matches gac-s8a, and tightening is a one-line change if wanted. L4: the file took 13.8 seconds alone once under load against the story's 10 second target (see deviation 2). Cosmetic only: when input is piped the next line starts on the prompt line.

## Test Plan Coverage

**Tests from plan implemented:** 17 built (T1 to T15, N1 and N2), plus 10 added by the independent reviewer (R1 to R10) = 27. `testPlan.totalTests` should be set to the built count, 27.
**Tests passing:** 27 / 27. Re-run on merged master for this assessment (Windows, with the repository's `node_modules`): `tests/check-gac-s9b-judge-labels.js` 27 passed, 0 failed (15.6 seconds on a busy machine).
**CI on the pull request** (read with `gh pr checks 1233`): all nine checks passed: Core browser tests, Cross-tenant isolation spec (20 times repeat), Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A E2E (staging), Scenario B E2E (staging), Validate traceability chain, Watermark gate (eval regression detection). The story's own test file is not added to CI or `package.json` by this story, as the pull request states.

**Red-first:** before the code the file ran 1 passed (the vacuous time guard) and 16 failed.
**Independent review:** PASS WITH FINDINGS (separate agent). No high or medium finding; four low findings (see Scope Deviations 6). 50 mutations: 24 killed by the builder's tests, 23 survived and were then killed by R1 to R10, three equivalent.
**Linux check** (WSL, node 20, branch merged with current master): gac-s9b 27, gac-s8a 34, check list 56, gate list OK.
**Full suite in a disposable clone merged with master:** 969 files, 3 failed: `check-pcr-s1-test-runner`, `check-p3.5-validate-trace` and `check-rb-s3-harness-agnostic-instructions`, none in this story's files and all known load-related timing tests (per the pull request body).
**Other runs in the review:** `tests/check-gac-s8a-eval-refresh.js` 34 passed; `node scripts/check-eval-results.js --base origin/master` exit 0 (labels file not on the base: noted, not an error).

**Gaps (tests not implemented):** None against the plan. Gaps in evidence: manual scenario 5 and real refresh data (see Scope Deviations 4 and 5).

---

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Performance: the test file under 10 seconds alone | Partly | 8.1 to 8.3 seconds quiet; 13.8 and 15.6 seconds on a busy machine. The guard was widened to 60 seconds (Scope Deviations 2). |
| Security: no credentials, text cleaned for the terminal, no tenant data, no network | ✅ | N2 (network functions replaced by throwers, nothing under `src/web-ui/` requires the module, every sampled case file starts with `skills/`); T14, T15, R3, R8. Known limit: L3, the path guard allows any file under the repository root. |
| Accessibility: command line text only, no colour-only meaning | ✅ | Plain prompts, reviewed in the review record; no screen. |
| Audit: labelling records who and when; labels and agreement append-only | ✅ | Label lines carry labeller, date and hash; append-only checked by T11, R6, R7, R10. The labeller is a typed name, not a signed-in identity (stated in the story). |

## Metric Signals

No metric signal is recorded for this story. It produces the human labels and the agreement figure by which Meta Metric 1 (the judge's scores can be cited, target at least 90 percent agreement, proposed) is measured, but no real sample has been drawn or labelled, so no measured value has moved yet.

## Follow-ups

- Owner: run manual verification scenario 5 at a real terminal.
- Owner: run the real refresh (gac-s8c) and then draw and label the real sample.
- Owner decision, optional: a small later story for the checker to recompute `agreed` and compare label hashes (L2), and tightening the output path guard to the refresh folder (L3).
