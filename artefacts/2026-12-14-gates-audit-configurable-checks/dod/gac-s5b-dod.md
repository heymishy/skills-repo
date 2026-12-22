# Definition of Done: Mark a piece of work's status on the diagram, select a gate on it, and link it from every stage screen (gac-s5b)

**PR:** https://github.com/heymishy/skills-repo/pull/1242 | **Merged:** 2026-12-22 (merge commit e671f5ef9)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s5b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s5b-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s5b-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

`releaseReady` is not set for this story: it was not asked for. The deviations are: the Node test file has 38 tests of which 9 (T32 to T35 and T37 to T41) were added by the independent reviewer after the plan, and the plan's T15 and T28 are not in the file by design; the browser spec has 11 cases where the plan listed 7; AC9 (Acceptance Criterion 9: layout at 390, 767, 768, 769 and 1,100 pixels) is evidenced by the automated browser spec but the owner's manual 768 pixel review has not been run; and one low review finding (L1) is open for that manual review.

---

## AC Coverage

Layers: the Node story file `tests/check-gac-s5b-work-picture.js` (38 passing; the review groups its tests by criterion) and the browser spec `tests/e2e/gac-s5b-work-picture.spec.js` (11 cases: E1 to E7, the geometry cases at 1,100, 1,099, 768, 769 and 390 pixels, and R1 to R4, real-route cases). Where the plan or review gives a range for a group, the range is stated and no finer mapping is claimed.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: the wide picture and the vertical track both mark each stage with the same state phrase as the ordered list, and the list is kept. Planned tests T1 to T3 (Test 1 to Test 3); the review found these assert the criterion. | `integration-real-code` | None |
| AC2 | ✅ | Criterion: a distinct shape for every phrase of the exported vocabulary, the phrase as visible text, and a key. Planned tests T4 to T6; the review's mutations of shared shapes, a missing entry, a key missing a phrase and a mark drawn without its shape were killed (the last by added T32). Added T34 (long phrase stays inside both pictures) and T35 (the key on the work page). | `integration-real-code` | T32, T34 and T35 added by the reviewer after the plan; the builder's tests accepted a label box as a shape |
| AC3 | ✅ | Criterion: `?gate=` selects the gate, shows the gate panel, and shows this work's recorded results under it; a gate with no checks shows the state phrase only. Planned tests T7 and T8 (rendering) and T9 (real handler); added T35 pins that the stage name in the results block is escaped. | `integration-real-code` | T35 added after review |
| AC4 | ✅ | Criterion: an unknown gate id gives the not-found notice and selects nothing; Escape closes the panel, returns focus and returns the address to `/gates/work/<journey id>`. Planned tests T10 and T11 and browser case E3; the review added T38 (the Escape return address for ten hostile ids, including `//evil.example`, `https://evil.example`, `javascript:`, backslashes, a quote break-out, CRLF, `%2F%2F`, `</script>` and `../`) and T39 (ten hostile and repeated `gate` values through the real handler: nothing selected, nothing echoed). | `integration-real-code` | T38 and T39 added after review; the return address is never read from a request |
| AC5 | ✅ | Criterion: `/gates` with no piece of work is unchanged, the plain pictures are byte-identical, and Escape on `/gates` still returns to `/gates`. Planned tests T12 to T14; added T33 pins the plain size (1,150 by 950, narrow gaining exactly 13 rows of 30 pixels only when marked). The reviewer rendered both pictures from master's copy and the branch copy with four no-status values: 16 of 16 comparisons identical. Plan test T15 (the existing gates view and gate panel test files pass) is run by the verification script, not in the story file. | `integration-real-code` | T33 added after review; T15 left to the verification script; the byte comparison with master was done by the reviewer by hand because a test must not compare files with origin/master |
| AC6 | ✅ | Criterion: the stage review page, stage view page and live session page each hold one `Status of this work` link, built through the exported `statusLink(journeyId)`. Planned tests T16 to T19 (the spy on the export, two journeys giving two different addresses); added T41 (the review and view pages name their own journey). The three `journey.js` edits sit inside existing lines 835, 1114 and 3327, so no line cited by `governance/check-list.json` moved: `tests/check-gac-s1-check-list.js` 56 of 56 and `scripts/check-gate-list.js` passed in the review. | `integration-real-code` | T41 added after review |
| AC7 | ✅ | Criterion: the page shown after a stage is confirmed (the gate notice) holds the same link, and the Continue link is unchanged. Planned tests T20 and T21; the notice route passes the journey id (review mutation M46 killed). | `integration-real-code` | None |
| AC8 | ✅ | Criterion: an unsafe journey id is encoded in the link, and a page with no journey id has no link and no error. Planned tests T22 to T24; added T40 (the live session page of a session without a journey id shows no link and no error). | `integration-real-code` | T40 added after review |
| AC9 | ⚠️ | Criterion: at 1,100 pixels and wider the wide picture shows and the track is hidden; below 1,100 the track shows and the wide picture is hidden; no sideways scroll at 390; phrases visible and not clipped. Covered by the browser spec (E1 to E7 geometry at 390, 768, 769, 1,099 and 1,100 pixels, and four real-route cases R1 to R4). The spec asserts the computed layout at 769 pixels and pins `.ws-meta` at 768 (block) and 769 (inline), which closes the review finding L5 of gac-s5a. The review ran two layout mutations: M12 (the 769 breakpoint moved to 770) failed E5, and M13 (the 1,099 breakpoint moved to 999) failed E2. The spec checks that phrases are inside the picture, not that they are clear of lines. | `automated visual test` (geometry and text, no screenshot baselines, as classified at definition of ready); owner's manual 768 pixel review not run | The owner's manual 768 pixel review (verification script scenario 5, owner confirmation C7) is not run; low finding L1 is open for it; the spec ran on Windows only (the capability matrix entry says so) |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Nine tests added after the plan, by the independent reviewer:** T32 to T35 and T37 to T41 (T36 was dropped because its subject, mutation M40, is unobservable). They kill the survivors listed under Test Plan Coverage.
2. **Plan tests T15 and T28 are not in the Node file by design.** T15 (the existing gates view and gate panel test files pass) is left to the verification script. T28 (design tokens checked against `origin/master`) was skipped by the builder because a test must not compare files with origin/master; it was run by hand, and `scripts/check-design-tokens.js --base origin/master` passed for all six edited source files in the review.
3. **Browser spec has 11 cases, not the 7 planned:** E1 to E7 and R1 to R4 (real-route cases that only read pages).
4. **Builder deviation 6:** the work page now builds its picture with the real artefact names (read from the repository's own governance file) instead of an empty list, so it matches the gates view. The review found no regression, no tenant data and nothing the work page shows that depends on them (finding L4, accepted).
5. **Marked size differs from plain size by design:** with a status the wide picture is 25 pixels taller and narrow rows 30 pixels taller, and a `WIDE_MARK_AT` table moves some wide marks off their default spot (chosen from a screenshot of the worst case). With no status the output is byte-identical to master.

## Test Plan Coverage

**Tests from plan implemented:** the plan listed 38 tests (31 Node, 7 browser). Built: 29 Node tests by the builder (T15 and T28 absent by design), plus 9 added by the reviewer, giving 38 Node tests, plus 11 browser cases (49 in all).
**Tests passing:** the Node file 38 of 38 (I re-ran it on master after the merge: 38 passed, 0 failed, about 2 seconds; the review recorded 0.7 s). The browser spec 11 of 11 as recorded in the review (15 seconds, Windows); I did not re-run it. The pull request checks all passed (listed below).

**Red-first:** before the build the Node file had 6 passing (guards) and 23 failing of 29; the spec had 10 failing and 1 passing (a guard) of 11.
**Independent review:** PASS WITH FINDINGS, no high or medium finding. Four low findings: L1 (marks cross dashed connectors or box edges in the dense wide inner loop, for example `Passed, checks not recorded` under Verify and `Not part of the web journey` under Build; each mark has its own filled box and a bounding-box test at 390, 768, 1,100 and 1,400 pixels found no mark text overlapping other text; accepted for the owner's manual 768 pixel review, **open**), L2 (survivors fixed by added tests), L3 (unobservable mutants accepted), L4 (builder deviation 6 accepted).
**Mutations:** 51 tried; 38 killed by the builder's tests (including both layout mutations by the spec), 8 survived and were killed by added tests, five are equivalent or unobservable (M19, M26, M31, M40, M49).
**Escape return address:** it cannot leave the site: it is never read from a request; it is `/gates/work/` plus the encoded journey id after the route's id check, and the script builder only accepts `^\/[A-Za-z0-9_%\/-]*$`, else `/gates`.
**Tenant check:** the gac-s5a tenant check holds on the new paths; another organisation's journey, an ownerless journey and an unknown id give one identical 404 on `?gate=` (T37).
**Linux check:** WSL, Node 20, branch merged with current master: gac-s5b 38, gac-s5a 50, gates view 50, gate panel 36, capability matrix 8, check list 56, gate list OK; 60 neighbour test files pass one at a time (slowest 44 seconds).
**Full suite in a disposable clone merged with master:** 977 files, 3 failed: `check-pcr-s1-test-runner`, `check-rb-s3-harness-agnostic-instructions` and `check-p3.5-validate-trace` (known load-related timing tests).
**Pull request checks (`gh pr checks 1242`), all passed:** Core browser tests; Cross-tenant isolation spec (20 repeats, zero tolerance); Lint, typecheck, test, build; Playwright E2E smoke tests; Run assurance gate; Scenario A E2E (staging); Scenario B E2E (staging); Validate traceability chain; Watermark gate.

**Not run:** the owner's manual 768 pixel review (the owner must run it; it also covers L1); a screen reader pass; a Linux or CI browser run beyond the pull request checks; staging.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Security: encoded journey id; no new input read except the gate id, never echoed | ✅ | AC8 and AC4: ids encoded; T38 and T39 with hostile values; the gate id is only matched against the picture's own list. |
| Accessibility: shapes and words, not colour, carry the state; link reachable by keyboard | ⚠️ | AC2: shape plus text plus key, tested. The link is a real anchor in the navigator bar. No screen reader pass was run. |
| Performance: no query beyond gac-s5a; picture drawn well under the 1 second asserted | ✅ | Node file runs in about 2 seconds in total on master; no new query in the review. |
| Audit: none beyond gac-s5a | ✅ | Display only (ADR-013, Architecture Decision Record 13). |

## Metric Signals

No metric value is measured by this change. It supports Metric 3 (a person who did not build it can understand the view) and Metric 4 (people open the view and come back), which need real use of the status page and the link; none has been recorded.

## Follow-ups

- The owner's manual 768 pixel review, including the marks that cross dashed lines (L1).
- A screen reader pass; a Linux or CI browser run of the spec beyond the pull request checks.
- Downstream story gac-s17b (command line work) is unchanged.
