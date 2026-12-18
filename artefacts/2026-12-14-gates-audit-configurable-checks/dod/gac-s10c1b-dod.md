# Definition of Done: Apply an organisation's raised thresholds on the command line, advisory for its own rules (gac-s10c1b)

**PR:** https://github.com/heymishy/skills-repo/pull/1212 | **Merged:** 2026-12-19 (merge commit b3f2c66ae6932e5dedcb70abca30b01bb006ad15)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c1b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c1b-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10c1b-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md` (every section of that template is present below)
**Date:** 2026-12-19

**Outcome:** COMPLETE WITH DEVIATIONS

**RELEASE RULE (read first): `releaseReady` is recorded as `true` for this story, deliberately.** The story is command line only: it adds the loader `src/enforcement/working-copy-rules.js` and changes the two command line call sites, and it does not touch the web, the rule file reader on GitHub, or the refusal that gac-s10b1c1, gac-s10b1c2 and gac-s10c1a deliver. With no `governance/tenant-rules.json` in the checkout the platform values apply and the only visible change is two informational lines in the returned `stderr` (the frozen verdict replay, AC12, proves every verdict is unchanged). It does not depend on the held web release pair, so I chose not to hold it with them. This is a judgement for the owner to overrule: the command line is advisory by design, the manual smoke step against real GitHub does not apply to it (it makes no network call), and the one open interpretation (the AC9 and AC11 output order, below) is recorded as non-blocking. The `releaseReady` value of gac-s10b1c1, gac-s10b1c2 and gac-s10c1a was not changed by this record; they remain held and are the owner's decision.

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. I re-ran `tests/check-gac-s10c1b-cli-thresholds.js` on merged master (with `NODE_PATH` pointing at the main checkout's `node_modules`): 76 passed, 0 failed. I also re-ran `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` (96 passed, 0 failed), `tests/check-cli-outer-loop.js` (33 passed, 0 failed), `tests/check-gav-s1-gate-advance-validation.js` (57 passed, 0 failed), `tests/check-gac-s1-check-list.js` (56 passed, 0 failed) and `node scripts/check-gate-list.js` (OK, 124 entries match the sources). The tests drive the real `gateAdvance` in `src/enforcement/cli-gate-advance.js`, the real `bin/skills validate` and the real loader, against a mini-repository built in temporary folders at run time. No criterion is tagged `production-observed` or `live-verified`. Test names are those printed by the test file.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: raised file (4 and 4), story A, `gate-advance` `definition-complete` refused, state unchanged, returned `stderr` contains `DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3`. Tests T1 and T2 pass; control T4 (the same story advances with no file). The orchestrator also ran the command line recipe in a clone against `tests/fixtures/gac-s10c1a/definition-one-story.md`: no file exit 0; raised to 4 exit 11 with `minimum 4 ACs required, found 3`. | `integration-real-code` and a command line run in a clone | None |
| AC2 | ✅ | Criterion: story B at `dor-signed-off` refused with `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`, state unchanged. Tests T3 and T50 pass; control T5. | `integration-real-code` | None |
| AC3 | ✅ | Criterion: `bin/skills validate <path> definition-of-ready` fails with the same detail text, on a real process. Tests T28, T54 and T62 pass. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: the five non-threshold gates (`discovery-approved`, `benefit-metric-active`, `test-plan-complete`, `branch-complete`, `definition-of-done`) give the same result with the file missing, a folder at the path, or malformed: fifteen rows, one assertion each. Tests T6 to T20 pass; T69 shows these gates never read the rule path while the threshold gates read it once. | `integration-real-code` | None |
| AC5 | ✅ | Criterion: `branch-complete` is called with the same `context` as before the story and its result is unchanged. Test T21 passes; T22 shows the definition-of-ready gate gets no context and the settings travel in the fifth parameter of `validate`. The review's mutation M2 (settings via `context`) was caught. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: with no file the returned `stderr` contains the exact line `No rule file in this working copy; the platform values apply. The web judges the default branch file.` Tests T23, T24 and T25 pass (both sites). In the clone run the no-file case gave exit 0 with this line. | `integration-real-code` and a command line run in a clone | None |
| AC7 | ✅ | Criterion: with a valid file the returned `stderr` contains `Organisation rules judged: working copy governance/tenant-rules.json hash <hash>.`, on pass and on fail. Tests T26 to T29 pass. | `integration-real-code` | None |
| AC8 | ✅ | Criterion: the LF and CRLF forms of one fixture print equal hashes, equal to the gac-s10a1 hash of the LF form. Tests T30, T31 (byte order mark form) and T32 (different content gives a different hash) pass; N3 shows the printed hash is the value the shared interpreter records. | `integration-real-code` | None |
| AC9 | ✅ with an interpretation (see Scope Deviations) | Criterion: a folder at the path, and a stubbed permission error, fail closed with a non-zero exit code, the state file unchanged, and the message `Rule file governance/tenant-rules.json could not be read: not-a-file.` or `... read-failed.`. Tests T33, T34 and T35 pass. In the clone run a folder at the path gave exit 8 with `could not be read: not-a-file.` | `integration-real-code` and a command line run in a clone | See interpretation below |
| AC10 | ✅ | Criterion: a malformed file fails closed, non-zero exit, state unchanged, no platform value substituted, with the gac-s10a1 reason text and no file text echoed. Tests T36 to T44 pass (seven malformed classes, the definition-of-ready gate, and site 4); N2 shows no raw file text appears. In the clone run a malformed file gave exit 8 with `malformed and was not applied: not valid JSON.` The review's mutations M3 and M4 (falling back to platform values) were caught. | `integration-real-code` and a command line run in a clone | None |
| AC11 | ✅ with an interpretation (see Scope Deviations) | Criterion: every threshold gate prints the exact sentence `Advisory: the command line judges your working copy file; the web judges the default branch file.` with a valid file, with no file, on a failure, and when failing closed. Tests T45 to T56 (twelve combinations across both sites) and T56a (both fail-closed states at both sites) pass; T57 shows both informational lines come before the validator text and never go to stdout; T70 shows nothing is written with `process.stderr.write`. In the clone run another gate printed no organisation lines. | `integration-real-code` and a command line run in a clone | See interpretation below |
| AC12 | ✅ | Criterion: with no file, the frozen fixture `tests/fixtures/gac-s10a-old-verdicts.json` replays to the recorded verdicts at site 3 (T58 failing entries, T59 passing entries reach `advance` and write nothing) and at site 4 in process (T60), and five entries through the real `bin/skills` process (T61). | `integration-real-code` | None |
| AC13 | ✅ | Criterion: the web's recorded check and the command line give the same failing check name and detail, both naming 4. Test T62 passes. | `integration-real-code` | None |
| AC14 | ✅ | Criterion: `node scripts/check-gate-list.js` and the tests that run it pass with `governance/check-list.json` updated. Tests T63 to T67 pass, with negative control T65 (a blank line added at the top breaks the quoted lines); I re-ran the script on merged master: OK, 124 entries match. Two entries moved from `cli-gate-advance.js` line 217 to 221. | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

No scope was added or dropped. One interpretation was made in the build and is awaiting the owner's view (the owner was told it is non-blocking and it is flagged in the PR): AC9 says the returned `stderr` is exactly the message for an unreadable file, while AC11 says the advisory sentence is also printed when failing closed. The build satisfies both by printing the advisory sentence and then the message line, so the message is the last line rather than the only content. A reader who holds AC9's "exactly" to mean the whole output would want the advisory sentence removed from the refused runs; a reader who holds AC11 to mean every threshold gate would want it kept. The tests pin the kept form (T33, T34 and T56a).

Files touched: `src/enforcement/working-copy-rules.js` (new), `src/enforcement/cli-gate-advance.js`, `bin/skills`, `governance/check-list.json`, the story test file, two rule file fixtures, the implementation plan and the implementation review record. Not done, as the story's out of scope says: the web (gac-s10c1a, gac-s10c2), CI (gac-s10c3), the view, the floors and parsing, and making the command line enforce an organisation's rules for `definition-complete`.

---

## Test Plan Coverage

**Tests from plan implemented:** the test plan listed 73; the test file prints 76 assertions (the extra are the loader and non-functional checks and T56a). I recorded 76 of 76 in the pipeline state.
**Tests passing:** 76 / 76 re-run on merged master. The merged pull request's checks passed. The independent review's run of the full suite in a disposable clone: 952 files, 2 failed, both known load-related timing tests: `check-rb-s3-harness-agnostic-instructions` passes alone; `check-pcr-s1-test-runner` fails at about 770 to 810 ms against a 749.8 ms limit, and master's own code fails identically in the same clone, so this is machine speed, not the change. I did not re-run the full suite after the merge.

| Test group | Implemented | Passing | Notes |
|------------|-------------|---------|-------|
| T1 to T5 (AC1 to AC3) | ✅ | ✅ | Controls T4, T5 |
| T6 to T22 (AC4, AC5) | ✅ | ✅ | Fifteen rows plus the context checks |
| T23 to T32 (AC6 to AC8) | ✅ | ✅ | Hash equal across LF, CRLF and byte order mark forms |
| T33 to T44 (AC9, AC10) | ✅ | ✅ | Folder, stubbed permission error, seven malformed classes |
| T45 to T57, T70 (AC11) | ✅ | ✅ | Both sites, valid, none and refused |
| T58 to T62 (AC12, AC13) | ✅ | ✅ | Frozen verdict replay; web and command line equality |
| T63 to T67 (AC14) | ✅ | ✅ | Negative control T65 |
| T68, T69, L1, L2, N1 to N3 | ✅ | ✅ | No network, read counts, loader states, no raw text |

**Mutation checks:** the independent review ran 12 mutations and all 12 were caught (no survivors); findings were four LOW, none needing action.

**Command line check in a clone (by the orchestrator, against `tests/fixtures/gac-s10c1a/definition-one-story.md`):** no file exit 0; raised to 4 exit 11 `minimum 4 ACs required, found 3`; malformed exit 8 `malformed and was not applied: not valid JSON.`; a folder at the path exit 8 `could not be read: not-a-file.`; another gate printed no organisation lines. This was run in a clone, not on real GitHub; no real GitHub is involved because the command line makes no network call.

**Gaps and limits (stated plainly):**
- Process: the tests were written after the code, not red-first. The 12 mutation checks stand in for the missing failing-first step; they show the tests can fail, not that they failed first.
- The test builds its mini-repository in temporary folders at run time, and only two rule file fixtures are committed, so the fixtures a reader sees on disk are fewer than the cases run.
- CI does not judge the command line's organisation rules; and the command line judges the working copy, not the default branch (the advisory sentence says so). A stricter organisation minimum at the definition stage is enforced only on the web, as the story recorded.
- I did not re-run the full suite after the merge.

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Performance: one local file read | ✅ | N1 (exactly one read of the rule path in a threshold gate run); T69 |
| Security: no network call; no raw file text printed | ✅ | T68 (nothing reaches the network); N2 and L1 (no raw file text) |
| Accessibility | Not applicable | Command output |
| Audit: the printed hash can be compared with the web's recorded hash | ✅ | N3, T30 |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Metric 2 (the diagram matches what actually runs) | ✅ | Once an organisation commits a rule file and the command line prints its hash | The command line now agrees with the web for the same file (T62); CI follows (gac-s10c3) |
| Metric 5 (tenants use the configurability) | ✅ | When a tenant commits a rule file that raises a minimum and a person runs `gate-advance` or `validate` | |
| Tier 3 metric (no edit takes effect below a platform floor) | ✅ | Floors come from the loader in the checkout (gac-s10a2); a file below a floor is refused as malformed | |

---

## Outcome

**COMPLETE WITH DEVIATIONS** (all 14 ACs satisfied; "with deviations" for the AC9 and AC11 output order interpretation awaiting the owner's view, and the process notes above).

**Follow-up actions:**
- The owner to give a view on the AC9 and AC11 interpretation (advisory sentence, then the message line). Non-blocking; the change is a one-line removal if the owner prefers the message alone.
- The owner decides `releaseReady` for gac-s10b1c1, gac-s10b1c2 and gac-s10c1a; this record changes none of them. This story is recorded `true` on the reasoning above and the owner may revert it.
- Carry forward: nothing outside the web enforces `definition-complete` for an organisation's own raised minimum (gac-s10c3 reports only the definition-of-ready checks); this risk is recorded in decisions.md.

---

## DoD Observations

1. The pcr-s1 test-runner timing test (`check-pcr-s1-test-runner`) fails on this machine at about 770 to 810 ms against a 749.8 ms limit, on master's own code identically; the limit is tighter than this machine currently allows. `check-rb-s3-harness-agnostic-instructions` fails only under load and passes alone.
2. The test plan counted 73 tests and the file prints 76 assertions; the pipeline state records the real count, 76.
3. The entries in `governance/check-list.json` that cite `cli-gate-advance.js` move whenever lines are added above the cited call (217 to 221 here); the gate-list check catches this, as designed. The file and `cli-gate-advance.js` use CRLF line endings, which programmatic edits must keep.

---

## Operator Verification Prompt

```
Review this Definition of Done artefact for gac-s10c1b.
Check:
1. Does every AC row have a concrete evidence reference (test name, observable behaviour, or CI run)?
2. Are any ACs marked satisfied with no evidence, or deferred without a recorded trigger?
3. Does the metric signal row name a real measurement event, or just say "TBD"?
4. Are any scope deviations or follow-up actions that should block release not flagged?
5. Is the outcome verdict (COMPLETE / COMPLETE WITH DEVIATIONS / INCOMPLETE) consistent with the AC and deviation rows?
Report findings as HIGH / MEDIUM / LOW.
```
