# Definition of Done: List the work in a connected repository's state file and open it on the status page (gac-s17b)

**PR:** https://github.com/heymishy/skills-repo/pull/1245 | **Merged:** 2026-12-22 (16:59 UTC; merge commit dbd7c3921)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s17b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s17b-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s17b-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

`releaseReady` is not set for this story: it was not asked for. This is the last story of the gates audit feature that is built here. One acceptance criterion, AC10 (Acceptance Criterion 10: layout at 390 and 768 pixels), is NOT verified: it is a recorded risk (RISK-ACCEPT, a risk accepted on the record) with a manual script, awaiting the owner's manual review (owner confirmation C6). The owner was also asked to check the cells of the evidence table (owner confirmation C4) and has not answered; that is an open item, not an agreement. The outcome is COMPLETE WITH DEVIATIONS because AC10 is unverified, planned verification was not run (list below), tests were built beyond the plan, and the contract list was exceeded (three files outside it).

The change adds a page that lists the features and stories recorded in a connected repository's own pipeline state file and a status page for one story of it, showing a stage as passed only where the file holds evidence. It reuses the existing reader (`fetchPipelineState`) with the signed-in person's own token, makes no write call and keeps no cache.

---

## AC Coverage

Layer: AC1 to AC9 are asserted by the plain Node story file `tests/check-gac-s17b-repo-work.js` (64 tests: 48 built by the builder, R1 to R16 added by the independent reviewer) with doubles of the two wired adapters in the real response shapes. Four browser cases in `tests/e2e/gac-s17b-repo-work.spec.js` test only refusals, the shell and the unreadable notice; they carry no layout assertion. Test numbers below are those the independent review gives for the built file; where the review gives a range, the range is stated, and the plan's own numbering (39 planned tests) differs.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: the list shows every feature with name, track and stage and each story with its name and stage and a link to its status page; at most 200 stories with a count of the rest; one `role="status"` block when no product has a repository. Passes (T1 to T5). | `integration-real-code` | None |
| AC2 | ✅ | Criterion: a story's status page shows the stages of the gates picture with the state phrase decided only by the evidence table, `Current` for the story's stage, and the recorded checks. Passes (T6 to T8). | `integration-real-code` | `Current` is shown as a separate line, not as the state phrase, and the picture marks do not show the current stage (deviation 3 of the pull request, review finding L1) |
| AC3 | ✅ | Criterion: a stage without evidence reads `Not recorded as passed` even when it is the story's stage or an earlier one; a stage with evidence and no `gateChecks` entry reads `Passed, checks not recorded`. Passes (T9 to T11); a record that fails the copied C30 rules shows every stage with evidence as `Results could not be read` (T42 and R5). | `integration-real-code` | The evidence table cells (owner confirmation C4) are unanswered by the owner; see Open items |
| AC4 | ✅ | Criterion: on a feature whose track is `short`, Review reads `Not applicable (short track)`. Passes (T14 and T15). | `integration-real-code` | None |
| AC5 | ✅ | Criterion: a missing file, invalid JSON, a file with no `features` list, a version other than "1", a file over 20,000,000 reported bytes (refused before decoding), a timeout of 8 seconds or a failed fetch gives one `role="alert"` block naming the reason, with no stage shown as passed. Passes (T17 to T22). | `integration-real-code` | The 8 second limit is tested through the injectable timer, not by a real wait |
| AC6 | ✅ | Criterion: a repository the sign-in cannot see reads `not found or not visible to this sign-in` and the page always says private repositories and organisation restrictions are untested. Passes against a double (T23 and T24). | `integration-real-code` | A real private repository or one behind an organisation restriction was NOT run (see Not run) |
| AC7 | ✅ | Criterion: a product of another organisation, a non-UUID id, and an unknown feature or story give one identical plain 404 `Not found` and the state file is not read. Passes (T25 to T29 and T47, with R9 to R12 added by the reviewer). | `integration-real-code` | None |
| AC8 | ✅ | Criterion: markup, very long text, wrong types and a story called `__proto__` are shown as escaped text cut to 200 characters, a wrong type counts as missing, and the page does not fail. Passes (T30 to T33; R4, R6 and R7 added by the reviewer). | `integration-real-code` | None |
| AC9 | ✅ | Criterion: the gates view holds one link `Work in the connected repository` only for a product with a connected repository; nothing else on the gates view changes. Passes (T34 and T35), and the existing gates view test files named in the plan passed when run alone in the review. | `integration-real-code` | None |
| AC10 | ⚠️ NOT VERIFIED | Criterion: no sideways scroll and no clipped phrase at 390 and 768 pixels with 200 stories of long names. No automated layout assertion exists, by decision: it is a recorded risk (RISK-ACCEPT) with a manual script step (verification scenario 8) (owner confirmation C6), because the list reuses markup and styles that gac-s5a's automated test covers at these widths. Awaiting the owner's manual review. | manual (not run) | Not verified; recorded risk |

Not satisfied or not verified: AC10 only.

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Three files outside the contract's list, judged acceptable by the independent reviewer:** three mark shapes (`open-square`, `slash`, `bar`) in `src/web-ui/modules/gates-svg.js` (a test requires one distinct shape per vocabulary phrase); a browser spec `tests/e2e/gac-s17b-repo-work.spec.js` with four cases and one entry in `tests/e2e/capability-matrix.json` (the contract said no browser spec; superseded by the need for real-route cases for the browser coverage ratchet). The review asks that the contract wording be corrected by an amendment note.
2. **A third new phrase, `No code check at this stage`:** it is in the story's evidence table though the touchpoint line lists two new phrases. The reviewer found the builder right.
3. **`Current` as a separate line (deviation 3):** AC3 says a stage with no evidence reads `Not recorded as passed` even if it is the story's stage, so the pointer cannot be the state phrase. Side effect: the picture marks do not show which stage is current (review finding L1, accepted; suggested for a later story or an owner note).
4. **`Passed with failed checks (warns only)` is inferred (deviation 4):** only passing advances are recorded, so a recorded `fail` means the gate passed with a check that warns; a hand-edited file could mislabel it (finding L2, accepted).
5. **An extra blob parse on the large-file fallback (deviation 5):** done so that no file text reaches the logs; 27 to 31 ms on a scratch copy of this repository's own 2,457,237 byte state file (the whole page 38 to 51 ms before the fix below, about 100 ms of processor time across the three parses).
6. **The 64 built tests exceed the plan's 39:** 48 were built (the plan's count was exceeded by the builder) and the reviewer added R1 to R16 after finding gaps; the four browser cases are also not in the plan, which said no browser test.

## Test Plan Coverage

**Tests from plan implemented:** 39 planned (Node only, no browser test), 64 Node tests built (48 by the builder plus R1 to R16 by the reviewer) and 4 browser cases built.
**Tests passing:** 64 of 64 Node tests (1.4 s alone) and 4 of 4 browser cases (5.4 s) in the review; all pull request checks passed (list below).

**Red-first:** 0 passed, 19 failed (then an abort on missing handlers).
**Independent review:** PASS WITH FINDINGS (a separate agent of the same model family as the story author, so not a human review). One MEDIUM finding, M1, found and fixed by the reviewer: the bounds walk on a 19.8 MB file of zeros inside the size limit used about 981 MB and blocked the event loop for 2.6 s, crashing a process with a 512 MB heap; now 136 MB and 0.27 s, covered by test R2 in a child process with a 300 MB heap. Five LOW findings: L1 (the `Current` mark is not on the picture, accepted), L2 (`warns only` inferred, accepted), L3 (dead code: `tooMany` and `MAX_STORIES` computed in `listWork` and unused; the story count is bounded only by the node bound; noted for later removal), L4 (two equivalent mutants in the forbidden key check and the required key check of the web copy of rule C30; noted), L5 (the `authGuard` check on the two routes is a text check of `server.js`, not a signed-out request; accepted as the pattern of earlier stories).
**Mutations:** about 75 one-at-a-time mutations; every survivor of the first round was killed by the reviewer's R1 to R16; three equivalent mutants remain (M08, M28 and M38).
**Agreement with rule C30:** the web copy of the `gateChecks` rules (the integrity script is not imported into the web process) is compared with the real script on a table of 35 cases by test T48; it passes.
**Linux check (WSL, Node 20, branch merged with current master):** gac-s17b 64, gac-s5a 50, gac-s5b 38, gac-s22 94, capability matrix 8, check list 56, gate list OK (from the pull request body).
**Full suite in a disposable clone merged with master:** 981 files, 2 failed: `check-pcr-s1-test-runner` and `check-p3.5-validate-trace` (known load-related timing tests that pass alone), neither in this story's files (from the pull request body).
**Pull request checks (`gh pr checks 1245`, all pass):** Core browser tests, Cross-tenant isolation spec (20x repeat), Lint typecheck test build, Playwright end to end smoke tests, Run assurance gate, Scenario A end to end (staging), Scenario B end to end (staging), Validate traceability chain, Watermark gate.

**Not run (by whom it must be run):**
- A real connected repository, and a private repository or one behind an organisation approval or single sign-on restriction: the owner (AC6 is proved only against doubles).
- The real token against GitHub: the owner; every read used doubled adapters.
- A staging timing of the real 2.4 MB state file against the 2 second target (owner answer C5, no cache until timed): the owner on staging (verification scenario 8).
- The manual review at 390 and 768 pixels (AC10, owner answer C6): the owner.
- The browser coverage ratchet: visible only in CI; the pull request checks passed, but the ratchet result itself was not separately inspected for this record.
- A signed-out request against a running server for the two new routes (only a text check of `server.js` exists, finding L5): the owner or a later story.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Security: tenant isolation | ✅ | AC7: one identical 404 for another organisation, a bad id and unknown ids; the state is not read. Tested against doubles only. |
| Security: viewer's own token only, no token or file text in logs | ✅ | No token means no call (mutation M12 killed); the token is never logged (T37, G11); only class names are logged; the blob text is not logged (R8). |
| Security: hostile file bounded | ✅ | Size limit 20,000,000 reported bytes, depth, node and feature bounds; finding M1 fixed and tested (R1 to R3); probes with nesting to 1,000,000 levels and prototype keys behaved. |
| No write call by the platform | ✅ | T45 and mutation G12. |
| Performance (2 second target on staging) | Not established | Measured 5 to 7 ms for the listing and 27 to 51 ms for parsing on a local copy of the real file; the staging time was not run (C5). |
| Design tokens | ✅ | `check-design-tokens.js` passes for all five changed source files in the review. |
| Layout at 390 and 768 pixels | Not verified | AC10, recorded risk. |

## Metric Signals

No metric signal is recorded for this story: Metric 2 (the diagram matches what actually runs) and Metric 4 (people open the view and come back) can be read only from use, and the page has not yet been used by a person outside the tests.

## Open items

1. **Owner confirmation C4 (the evidence table cells) is unanswered.** The owner was asked to check these cells and has not answered; nothing below is agreed: discovery counts `complete` as passed while `clarified` and `not-required` read `Not recorded as passed`; branch complete counts `draft` as passed; test plan `written` means written, not passing; the definition stage reads passed from a `storyCount` of at least 1 that can be set by hand.
2. **AC10 RISK-ACCEPT** needs its entry in `decisions.md` and the owner's manual review at 390 and 768 pixels (see below).
3. Review findings L1 to L5 above stay open as noted or accepted; no follow-up story is written for them.
4. The contract amendment note for the browser spec and the three files outside the list (review request) is not written.

## Follow-ups

- A post-deployment smoke action item for AC10 in `workspace/state.json` pendingActions (the definition of ready asked for one at sign-off).
- Optionally, a later story to show the current stage on the picture (L1) and to remove the dead code (L3).
