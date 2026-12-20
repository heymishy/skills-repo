# Definition of Done: Show platform and organisation settings side by side (gac-s10c4a)

**PR:** https://github.com/heymishy/skills-repo/pull/1219 | **Merged:** 2026-12-21 (merge commit 4194abc49)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c4a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c4a-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10c4a-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-21

**Outcome:** COMPLETE WITH DEVIATIONS

**RELEASE RULE (read first): `releaseReady` is recorded as `false` for this story.** It is released as a pair with gac-s10b2b1, gac-s10b2b2 and gac-s10c4b, as the stories say, and the staging check of the gates view is pending. **This story has not been driven in a browser.** Local test product ids such as `fake-product-N` are rejected by the view's UUID guard by design, so the evidence is in-process: the real artefact fetcher and resolver, a fake GitHub and the fake database gave a 200 response with the full table, the discovery row block `In force: your organisation`, the rejection, the not recognised list, the note, the hash fallback and the continuous integration (CI) note. The hash states beyond the fallback are proved by tests only. The 768 pixel structural review (verification scenario 14) is the owner's manual step; layout at 320, 767, 768 and 1024 pixels belongs to gac-s10c4b.

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. None of the rows below is `live-verified` or `production-observed`. I re-ran on merged master (with `NODE_PATH` pointing at the main checkout's `node_modules`): `tests/check-gac-s10c4a-gates-settings.js` 53 passed, 0 failed (0.8 seconds alone); `tests/check-gac-s1-check-list.js` 56 passed, 0 failed; `node scripts/check-gate-list.js` OK, 124 entries match. The edited merged test files `tests/check-gac-s2-gates-view.js` and `tests/check-gac-s10b2b1-gates-view-notices.js` pass on merged master on Linux (WSL) per the build record.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: with a readable valid file one table has the headings `Setting`, `Platform` and `Your organisation` and seven rows (two thresholds, then the five stage modes in order), each showing the platform value, the organisation value and which is in force. Passes in the story test file (T1 to T43, N1 to N4, R1 to R6 cover the table). | `integration-real-code` | None |
| AC1b | ✅ | Criterion: the raised fixture gives both thresholds 4 and `In force: your organisation` and every mode row `In force: platform`; the discovery-warn fixture gives the `modes.discovery` row `block` and `In force: your organisation`. Passes; the discovery row block was also seen in the in-process full-page run. | `integration-real-code` | None |
| AC2 | ✅ | Criterion: the definition-of-ready-warn fixture lists a rejection with the setting `modes.definition-of-ready`, the value `warn` and the platform mode `block`. Passes. | `integration-real-code` | None |
| AC3 | ✅ | Criterion: the unknown-keys fixture lists `foo`, `thresholds.foo` and `modes.deploy` under `Not recognised`. Passes. | `integration-real-code` | None |
| AC3b | ✅ | Criterion: 30 unknown keys of 200 characters show 20 entries of at most 100 code points, then `and 10 more not shown`. Passes. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: the note text equals the input after unescaping and markup is escaped in the page. Passes. | `integration-real-code` | None |
| AC5 | ✅ | Criterion: an organisation that has never confirmed a stage shows its settings and the hash line `No result recorded for this product yet`. Passes. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: a stored row whose hash equals the hash in force gives `Last recorded hash: <hash>, recorded <ISO 8601 time>`. Passes by test only. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: a stored row with a different hash shows `The rule file changed since the last confirmation.` with both hashes labelled. Passes by test only. | `integration-real-code` | None |
| AC8 | ✅ | Criterion: a null hash on the most recent row gives `Last recorded hash: recorded before rule files existed` and the hashes are not compared. Passes; seen in the in-process run (hash fallback). Shows no time after the phrase, as the DoR instructs; whether a time should show is an open owner question. | `integration-real-code` | Open owner question on showing a time |
| AC8b | ✅ | Criterion: a most recent hash of `none` with a file now in force shows the changed notice with `Last recorded hash: none`. Passes by test only. | `integration-real-code` | None |
| AC8c | ✅ | Criterion: for the resolver states `unreadable`, `no-repository` and `malformed` (file over 1 MB) with a stored real hash, the hash line shows `Last recorded hash` with that hash and time and the page holds neither the table nor the changed notice. Passes by test only. | `integration-real-code` | None |
| AC8d | ✅ | Criterion: when the hash query throws, the table and CI note show, the hash line reads `The last recorded hash could not be read.` and the status is 200. Passes. | `integration-real-code` | None |
| AC9 | ✅ | Criterion: the gac-s10a1 fixture lists the rejection `is above the acceptance criteria minimum of 4, so no story could meet it` and shows the Given/When/Then minimum 3 in force. Passes. | `integration-real-code` | None |
| AC10 | ✅ | Criterion: both minimums at 10 show the two separate notices ("Stories need 10 acceptance criteria ..." and "Stories need 10 Given/When/Then criteria ..."), with the effective-below-platform case also covered. Passes. | `integration-real-code` | None |
| AC11 | ✅ | Criterion: two organisations with different files each see only their own settings, and the resolver double is called once per page. Passes. | `integration-real-code` | None |
| AC12 | ✅ | Criterion: a second person whose own reachability check fails sees no note, organisation column or rejections cached for the first person, and sees the `Could not read` notice. Passes. | `integration-real-code` | None |
| AC13 | ✅ | Criterion: in both the table form and the stacked block form the headings and per row labels are text in reading order (not CSS `content`), the hooks are present and no state is conveyed by colour alone. Passes on the markup; rendering was not seen. | `integration-real-code` | Not seen in a browser |
| AC14 | ✅ | Criterion: every state of the view (readable file, no repository, unreadable, malformed, no product) contains the exact note `Continuous integration only reports organisation rules on a pull request; it does not block the pull request.` once. Passes. | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Two mechanical edits to merged test files, no assertion weakened.** `tests/check-gac-s2-gates-view.js`: the `topText` helper also stops at the settings block. `tests/check-gac-s10b2b1-gates-view-notices.js` T36: the no-pool expectation, plus an assertion that the legend follows the block.
2. **One added test, T43,** pins the default of `deps.latestRuleFileHash` to the real function (DoR build rule).
3. **AC8** shows no time after `recorded before rule files existed`, as the DoR instructs; an open owner question.
4. **Test count.** 53 assertions (T1 to T43, N1 to N4, R1 to R6) against 46 planned tests; R1 to R6 were added after the independent review.

## Test Plan Coverage

**Tests from plan implemented:** 53 assertions against 46 planned tests.
**Tests passing in CI:** 53 / 53, and all PR checks passed.

**Red-first:** before any source edit the story test file ran 3 passed, 44 failed.
**Independent review:** PASS, no high or medium finding. 86 mutations were tried: 73 caught; the 13 survivors were unpinned defensive or layout behaviour, closed by R1 to R6 with 14 variants re-run and caught.
**Full suite in a clone merged with master:** 958 files, 1 failed, the known timing test `check-pcr-s1-test-runner`.

**Gaps (tests not implemented):** None. Gaps in evidence: (1) not driven in a browser; (2) the hash states beyond the fallback are proved by tests only; (3) the 768 pixel structural review (verification scenario 14) is the owner's manual step; (4) the staging check of the gates view is pending.

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Security: another person's cached settings never shown to a person whose reachability check fails | ✅ | AC12 passes |
| Accessibility: headings and labels are text; state not conveyed by colour alone | Partly | AC13 passes on markup; not seen in a browser or at the 768 pixel review |
| Audit | Not applicable: no new recorded event | |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Metric 5 (tenants use the configurability) | ✅ | After release | An organisation can now see its settings next to the platform's |
| Tier 3 metric (no edit takes effect below a platform floor) | ✅ | After release | Rejections are listed with the platform value |

---

## Outcome

**COMPLETE WITH DEVIATIONS**

All 19 acceptance criteria are satisfied against the merged code and the 53 assertions. The deviations are two mechanical edits to merged test files and evidence limited to in-process and test runs: nothing was driven in a browser and the staging check is pending.

**Follow-up actions:**
1. Check the gates view on staging with a real UUID product, then decide `releaseReady` together with gac-s10b2b1, gac-s10b2b2 and gac-s10c4b.
2. Owner to do the 768 pixel structural review (verification scenario 14).
3. Owner to decide whether AC8 should show a time after `recorded before rule files existed`.

---

## DoD Observations

1. The harness did not move the story's `stage` on the `gate-advance` to `definition-of-done` (the eighth time); a separate `node bin/skills advance ... stage=definition-of-done` is needed. /improve candidate.
