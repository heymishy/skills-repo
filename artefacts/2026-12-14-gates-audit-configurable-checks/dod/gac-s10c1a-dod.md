# Definition of Done: Apply an organisation's raised thresholds to the definition checks on the web (gac-s10c1a)

**PR:** https://github.com/heymishy/skills-repo/pull/1211 | **Merged:** 2026-12-19 (merge commit ecfe9e4246ccd967eabdfe09777c6523914950e1)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c1a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c1a-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10c1a-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md` (every section of that template is present below)
**Date:** 2026-12-19

**Outcome:** COMPLETE WITH DEVIATIONS

**RELEASE RULE (read first): `releaseReady` is recorded as `false` for this story, deliberately.** The code is an independent behaviour change: with no organisation rule file nothing changes (the frozen verdict replay in AC10 proves it), and with a file raising the two minimums the web verdicts change at both call sites. I still hold it for three reasons. First, it only has an effect once an organisation's rule file is actually read, and that read, with the refusal on an unreadable or malformed file, is delivered by gac-s10b1c1 and gac-s10b1c2, whose `releaseReady` is `false` and is the owner's decision; marking this story true while they are false would describe a release that cannot be made. Second, the manual smoke step against real GitHub is still open. Third, the two tests added after the independent review (T53 and T54) were not re-run through the mutation checks. The owner can change this; the story's own release order says it follows promptly after the pair or ships with it.

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. I re-ran `tests/check-gac-s10c1a-web-thresholds.js` on merged master: 58 passed, 0 failed. I also re-ran `tests/check-gac-s10b1c2-relay-wiring.js` (33 passed, 0 failed), `tests/check-gac-s1-check-list.js` (56 passed, 0 failed) and `node scripts/check-gate-list.js` (OK, 124 entries match the sources). The tests drive the real handler in `src/web-ui/routes/journey.js`, the real recorder in `src/web-ui/modules/gate-check-results.js` and the real validator. No criterion is tagged `production-observed` or `live-verified`: the driven browser check (below) used a fake GitHub server. Test names are those printed by the test file.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: raised file, story A, definition stage (site 1): `ac-count` fails with `DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3` and the saved row fails. Test T1 passes (T2 adds the one-story consolidated file, AC7). In the driven Chrome check the Stage confirmed page showed exactly this warning. | `integration-real-code` and driven browser check against a fake GitHub server | None |
| AC2 | ✅ | Criterion: story A at definition of ready (site 1): H2 fails `H2 FAIL: minimum 4 ACs required, found 3`, row fails. Test T3 passes. In the driven Chrome check definition of ready was refused with this text. | `integration-real-code` and driven browser check | None |
| AC3 | ✅ | Criterion: story B at definition of ready (site 1): H2 fails `fewer than 4 ACs in Given/When/Then format (found 3)`, row fails. Test T4 passes; T40 to T43 cover the unequal minimum combinations. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: story B at site 2 gives HTTP 422 and the move on is refused. Test T5 passes; control T6 (the same story passes with no organisation file). | `integration-real-code` | None |
| AC5 | ✅ | Criterion: both sites receive the same `resolvedRules.settings` object, asserted with a spy by identity. Test T7 passes. The review's mutations that copied the object at either site were caught. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: a consolidated `definition.md` of two stories of three criteria each passes (6 meets 4). Test T8 passes. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: a consolidated file with one story of three criteria fails naming 4. Test T2 passes. | `integration-real-code` | None |
| AC8 | ✅ | Criterion: the warning notice page carries, as displayed text, `Set by your organisation's rule file; the platform minimum is 3.` Tests T9 to T15 pass (sentence present; floor read from the loader not hard-coded, T10; absent with no file, T11; absent for counts below the floor, T12; absent when the count passes, T13; absent for a non-threshold failure, T14; independent of site 2, T15), and T54 pins that the count floor is quoted for a count failure and the Given/When/Then floor for a Given/When/Then failure. In the driven Chrome check the sentence appeared on the Stage confirmed page. | `integration-real-code` and driven browser check | None |
| AC9 | ✅ | Criterion: `rules.appliedToVerdict` is true once settings were handed to a validator. Tests T16 to T19 pass (true after a failing check, after a passing check, not set by the resolver, true with no file too). T53 pins that only the threshold gates are handed the settings and the other stages leave the flag false. | `integration-real-code` | None |
| AC10 | ✅ | Criterion: with no organisation file the frozen fixture `tests/fixtures/gac-s10a-old-verdicts.json` replays to the recorded verdicts: every matching entry at site 1 (T20 definition of ready, T21 definition-complete) and a sample of 20 full confirms at site 2 (T22), with the sample rule itself enforced (T23). T44 to T46 show the rows for discovery, benefit-metric and test-plan are identical with and without the raised file. The control in the browser (rule file absent) was proven only with curl against a scratch fake server, not in the browser. | `integration-real-code` | None |
| AC11 | ✅ | Criterion: `node scripts/check-gate-list.js` and the tests that run it pass with `governance/check-list.json` updated. Tests T47 to T51 pass, with negative control T49 (a moved line is caught); I re-ran the script on merged master: OK, 124 entries match. The independent review's LOW finding on garbled note text was fixed. One line outside the contract was changed: `tests/check-gac-s1-check-list.js` had one expected string re-pointed to match the updated web notes (mechanical; accepted under the owner's standing delegation); it passes (56 of 56). | `integration-real-code` | None |
| AC12 | ✅ | Criterion: the 422 page and the JSON `detail` contain the same sentence. Tests T24 to T30 pass (JSON and page, stories A and B, floor from the loader, none with no file, none for a non-count failure). In the driven Chrome check the refusal page carried the sentence. | `integration-real-code` and driven browser check | None |
| AC13 | ✅ | Criterion: header-less definition-of-ready artefact with the raised file: H2 fails with the header text and the row fails. Tests T31 and T34 (a criteria-only file) pass. | `integration-real-code` | None |
| AC14 | ✅ | Criterion: the same artefact gives 422 at site 2. Test T32 passes. | `integration-real-code` | None |
| AC15 | ✅ | Criterion: one JSON server log line `org_thresholds_not_applied` with `stage`, `story` and `reason`. Test T33 passes (exactly one line, nothing sensitive in the logs); T34 logs once for a criteria-only file; control T37 (with a header, no event). | `integration-real-code` | None |
| AC16 | ✅ | Criterion: no organisation file and a header-less artefact: H2 does not run, the stage passes, no event. Tests T35 and T36 (a file that sets only a mode changes nothing) pass. | `integration-real-code` | None |

**A deviation is any difference between implemented behaviour and the AC.** None found. The outcome is "with deviations" only because of the release reservation above and the open verification items below, none of which is a difference from an AC.

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

None. The merge touched the contract files: `src/web-ui/modules/gate-check-results.js`, `src/web-ui/routes/journey.js`, `governance/check-list.json`, the story test file, the fixtures (`tests/fixtures/gac-s10c-tenant-rules-raised.json` and `tests/fixtures/gac-s10c1a/`), the implementation plan and the implementation review record. One line outside the contract: `tests/check-gac-s1-check-list.js` (an expected string re-pointed; mechanical). Not done, as the story's out of scope says: the command line (gac-s10c1b), modes, CI and the view, reading and caching, recording columns, and the board Advance path's sentence (the board shows the warning without the organisation sentence, accepted in the story).

---

## Test Plan Coverage

**Tests from plan implemented:** 58 (the plan listed 56; two further tests, T53 and T54, were added after the independent review to close two surviving mutations)
**Tests passing:** 58 / 58 re-run on merged master. The merged pull request's checks passed. The independent review's run of the full suite in a disposable clone: 951 files, 3 failed, all load-related timing flakes: `check-p3.5-validate-trace` and `check-rb-s3-harness-agnostic-instructions` pass alone; `check-pcr-s1-test-runner` failed alone too (769 to 810 ms against a 749.8 ms limit) but master's own code in the same clone failed identically (769 to 817 ms), so this is machine speed, not the change. I did not re-run the full suite after the merge.

| Test group | Implemented | Passing | Notes |
|------------|-------------|---------|-------|
| T1 to T19 (AC1 to AC9) | ✅ | ✅ | Includes controls T6, T11 to T14 |
| T20 to T23 (AC10) | ✅ | ✅ | Frozen verdict replay; sample rule enforced |
| T24 to T37 (AC12 to AC16) | ✅ | ✅ | Includes controls T29, T35, T37 |
| T38 to T46 | ✅ | ✅ | Unequal minimum combinations; other stages unchanged |
| T47 to T52 (AC11, hygiene) | ✅ | ✅ | Negative control T49 |
| T53, T54 | ✅ | ✅ | Added after review; NOT re-run through the mutation checks |
| N1 to N4 (non-functional) | ✅ | ✅ | Performance, escaping, role alert, audit |

**Mutation checks:** the independent review ran 14 mutations and 11 were caught; the three survivors became the three LOW findings, all fixed (note text; T53; T54). The mutation checks have not been re-run against T53 and T54, so it is not confirmed that those two tests now catch the three surviving mutations.

**Driven browser check (real application, fake GitHub server):** against a fake GitHub serving a rule file raising both minimums to 4: the definition stage with 3 acceptance criteria showed the Stage confirmed page with the warning `ac-count: DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3` and the sentence `Set by your organisation's rule file; the platform minimum is 3.`; definition of ready with 3 criteria was refused 422 with `H2 FAIL: minimum 4 ACs required, found 3` and the same sentence. Two limits: the control (rule file absent, both pass as before) was proven only with curl against a scratch fake server, not in the browser; and the definition-of-ready page showed no confirm button for the seeded session, so that confirm was submitted from the page with the session's anti-forgery token. It confirms the web path in a real browser; it does not confirm behaviour against real GitHub.

**Gaps (tests not implemented):** None against the plan. Unconfirmed by nature: any real GitHub read, which remains a manual smoke step.

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Performance: under 100 ms added when cached | ✅ | N1 (median of 21 runs; one resolve per confirmation) |
| Security: file-derived text escaped | ✅ | N2; the sentence number comes from the validator's fixed failure text, not from file text |
| Accessibility: existing notice keeps `role="alert"` | ✅ | N3 |
| Audit: settings handed to the validator are `rules.settings` | ✅ | N4, T7 |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Metric 2 (the diagram matches what actually runs) | ✅ | Once released and an organisation's file is read on a real confirmation | Now covered at the two web call sites; the command line and CI follow (gac-s10c1b, gac-s10c3) |
| Metric 5 (tenants use the configurability) | ✅ | After release, when a tenant commits a rule file that raises a minimum | This is the first point a file changes a verdict |
| Tier 3 metric (no edit takes effect below a platform floor) | ✅ | Floors are read from the loader and the sentence quotes them; the floor itself is enforced in gac-s10a1 | |

---

## Outcome

**COMPLETE WITH DEVIATIONS** (all 16 ACs satisfied, no AC deviation; "with deviations" because release is held and verification items remain open).

**Follow-up actions:**
- Re-run the mutation checks against T53 and T54 (owner: the delivery lead or a reviewer) to confirm they catch the surviving mutations.
- Do the manual smoke step against real GitHub before release, together with gac-s10b1c1 and gac-s10b1c2.
- The owner decides `releaseReady` for gac-s10b1c1, gac-s10b1c2 and this story; none is changed by this record except this story, recorded `false`.
- Consider repeating the control (no rule file) in a driven browser; it was proven only with curl.
- Recorded limit carried from the story: a raised criteria minimum at the definition stage on the web is judged against the consolidated `definition.md`, so it rarely fails for a multi-story feature; the per-story minimum bites at definition of ready. Nothing outside the web enforces `definition-complete` yet (gac-s10c1b).

---

## DoD Observations

1. The pcr-s1 test-runner timing test (`check-pcr-s1-test-runner`) failed alone on this machine at 769 to 817 ms against a 749.8 ms limit, on master's own code identically; the limit is tighter than this machine currently allows. Two further timing flakes (`check-p3.5-validate-trace`, `check-rb-s3-harness-agnostic-instructions`) fail only under load and pass alone.
2. The definition-of-ready page showing no confirm button for the seeded session meant the browser check could not click through that confirm; it is a seeding artefact, not a finding about the page.
3. The 14 entries in `governance/check-list.json` that cite `journey.js` move again whenever lines are added above the cited calls; the gate-list check catches this, as designed.

---

## Operator Verification Prompt

```
Review this Definition of Done artefact for gac-s10c1a.
Check:
1. Does every AC row have a concrete evidence reference (test name, observable behaviour, or CI run)?
2. Are any ACs marked satisfied with no evidence, or deferred without a recorded trigger?
3. Does the metric signal row name a real measurement event, or just say "TBD"?
4. Are any scope deviations or follow-up actions that should block release not flagged?
5. Is the outcome verdict (COMPLETE / COMPLETE WITH DEVIATIONS / INCOMPLETE) consistent with the AC and deviation rows?
Report findings as HIGH / MEDIUM / LOW.
```
