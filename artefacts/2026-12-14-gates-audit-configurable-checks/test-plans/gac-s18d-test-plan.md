## Test Plan: Show the checks an organisation has added in the gates view, labelled as the organisation's and apart from the platform's

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18d.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-22
**Review status:** PASS, run 2 (`review/gac-s18d-review-1.md`; run 1 had one HIGH, a rejected entry shown twice, fixed). Written by the same AI session as the story: not independent.

Tests are specifications written before the code; each is expected to fail until the story is built, except those marked as a control. Abbreviations: AC (Acceptance Criterion), REAL (a test that uses the real reader `interpretTenantRules` and the real resolver, with only the repository reader doubled), NFR (non-functional requirement). Runner: `npm test` runs every `tests/check-*.js` as plain Node; this file stays well under 30 seconds alone (pure rendering of in-memory objects).

**Proposed test files:**
1. `tests/check-gac-s18d-org-checks-view.js` (new, plain Node, `NODE_ENV=test`). It calls `buildSettingsView` and the new module directly with resolved objects (built by hand for the state cases, built by the real resolver and reader for T5, T27 and T28), as `tests/check-gac-s10c4a-gates-settings.js` and `tests/check-gac-s19-rule-text.js` do. The whole page cases (T21 to T23) call `renderGatesBody` with a settings string built both ways.
2. `tests/e2e/gac-s18d-org-checks.spec.js` (new, Playwright), the seam of `tests/e2e/gac-s19-rule-text-view.spec.js`; `tests/e2e/capability-matrix.json` gains one entry (hygiene H5).
3. Amended: none. `tests/check-gac-s10c4a-gates-settings.js` and `tests/check-gac-s10c4b-gates-states.js` are re-run unchanged (hygiene H4); if either asserts a rejection of a setting beginning `addedChecks` appears in the old list, the builder amends that assertion and says so in the pull request (none is expected: version 2 reading was added after they were written).

**Fixtures built in the test:** a resolved object in state `file` with two added checks (`security-section`, `heading-present` `Security`, `definition`, `warn`, message `Add a Security section`; `no-todo`, `text-absent` `TODO`, `definition-of-ready`, `block`, no message); the same with an empty `addedChecks`; a version 1 object; objects for each other state (`no-file`, `no-repository`, `unreadable`, `malformed`, `not-read-test-mode`) and `null`; rejections `addedChecks[2].type` (value `regex`) and `thresholds.acceptanceCriteriaMinimum` (value 1) together; a hostile entry (name `</b><script>x</script>` can never pass the reader, so hostile name text is placed directly in the resolved object, as a double that bypasses the reader must still be safe; hostile `text` and `message`, and a rejection setting holding markup and a control character).

## AC Coverage

| AC | Description | Tests | Type |
|----|-------------|-------|------|
| AC1 | block lists each check, labelled, with hash | T1 to T10 | unit |
| AC2 | no added checks | T11, T12 | unit |
| AC3 | no block in every other state | T13 to T16 | unit |
| AC4 | rejected entries once, in this block | T17 to T22 | unit, REAL |
| AC5 | hostile text and platform-looking names | T23 to T28 | unit, REAL |
| AC6 | two organisations | T29, T30 | integration, REAL |
| AC7 | layout at four widths | E1 to E5 | browser |
| AC8 | platform parts unchanged | T31 to T34 | integration |
| NFR | accessibility | N1 | non-functional |
| Hygiene | files and checks that must stay true | H1 to H6 | hygiene |

## Tests

**AC1.** T1: state `file` with two added checks: the block is headed `Your organisation's checks` and lists two rows. T2: each row shows the id `org-check:security-section`, the stage, the check type in words (`heading present`, `text absent`), the text it looks for, the mode and the message. T3: the row without a message shows `no message`. T4: a message that is the empty string shows `no message` (carry-forward). T5 (REAL): a version 2 file through the real reader and resolver gives the same rows as T1 and T2, in file order. T6: every row holds the words `organisation's check`. T7: the label is text in the row, and removing all colour classes leaves it (the string is present outside any attribute). T8: the block says `Hash of the file in force:` followed by the resolved `hash`. T9: the block says `These checks are judged when a stage is confirmed on the web.` (the fixed sentence; it says nothing about the command line or continuous integration, which gac-s18e covers when built). T9a: the block holds the fixed sentence `A check marked "not judged" did not run when the stage was confirmed, and it does not block, even if its mode is block.` exactly once, in its escaped form as written (the double quotes shown as `&quot;`), directly under the sentence of T9, and holds it only when the block appears (the same condition as the sentence of T9: it shows when the block lists added checks, and is absent in every state where T13 and T14 expect no block and in the empty list case of T11 and T12). T10: the block sits after the settings table and before the note and the rule file text in the settings block (string order).

**AC2.** T11: state `file`, `addedChecks` empty: exactly the sentence `Your organisation has added no checks.` and no table. T12: version 1 file (and a resolver object with `addedChecks` undefined, as before gac-s18c merged): the same sentence and no throw.

**AC3.** T13: states `no-file`, `no-repository`, `unreadable` and `malformed` produce no `Your organisation's checks` and no `Rejected entries`. T14: `not-read-test-mode` (in test mode) and `null` produce none. T15: an object with a state this view does not know produces none. T16: each of those still renders the settings block's own lead sentence exactly as before (compared with the output of the unchanged function for the same inputs).

**AC4.** T17: a rejection `addedChecks[2].type` is listed under `Rejected entries` with its setting, the value given (`regex`) and the reader's reason, and the block says `the rest of the file applies`. T18: that rejection appears exactly once in the whole settings string (the old `Rejected` list no longer holds it). T19: a rejection `thresholds.acceptanceCriteriaMinimum` still appears in the old `Rejected` list and not in this block. T20: a rejection whose setting is exactly `addedChecks` (the key is not an array) is shown in this block; one whose setting is `addedChecksX` is not treated as ours (the match is `addedChecks` followed by `[` or the end). T21: a `ciChecks[0].job` rejection stays in the old list and is not in this block. T22: the setting is cut at 100 characters by the reader and shown cut, escaped; the given value is escaped; no rejection of this block is shown with raw control characters.

**AC5.** T23: hostile `text` and `message` appear as `&lt;script&gt;` and the block holds no `<script`. T24: a hostile rejection setting and value (markup and a control character) are escaped, and the control character is not output raw. T25: a check named like a platform check, `no-todo`, is shown as `org-check:no-todo` (the prefix), and its row is inside the organisation's block only. T26: an entry whose name cannot build an id (a name that `buildOrgCheckId` refuses) is shown as escaped text and the page still renders. T27 (REAL): a file with a name that is a platform check id is passed through the reader, and the result shows exactly what the reader accepted and rejected (no extra logic in the view). T28 (REAL): the platform's own check ids are listed nowhere in this block.

**AC6.** T29 (REAL): two tenants with two different files, two resolver calls: each rendered block holds only its own names (the other's names are absent from the string). T30: the module holds no state between calls (calling for A, then B, then A gives A's block twice, byte for byte).

**AC8.** T31: `renderGatesBody` with a settings string built from a version 2 resolved object, and with one built from a no-file object, differs only inside the settings block (the text before `data-gv="settings"` and after the block's closing is byte for byte the same). T32: the diagram, the stage list and the check list markup in both are the same as the markup produced with no settings at all. T33: the settings string with added checks equals the no-checks string plus the new block, once the new block and the filtered rejection entries are removed (string subtraction). T34: `governance/check-list.json` and the picture built from it are unchanged by building the view (a deep-equal before and after).

**Non-functional.** N1: the block has a heading hierarchy that does not skip a level, every table has header cells with `scope`, and the mode and the label are words (string checks).

**Browser tests (`tests/e2e/gac-s18d-org-checks.spec.js`, AC7).** E1: the spec renders the real settings block with ten long entries and serves it through `page.route`; it requires neither `server.js` nor `playwright.config.js`. E2: at 320 pixels no row overflows the container (2 pixel tolerance) and each row is a block with its text labels visible. E3: at 767 pixels the same. E4: at 768 pixels the same (stacked at 768 and below), and at 1024 pixels the entries are a table whose columns share one row with nothing overflowing. E5: a 120 character unbroken text and a 200 character message wrap inside their cells at every width, and the rejected entries list wraps likewise.

**Hygiene.** H1: `node scripts/check-design-tokens.js <file> --base origin/master` exits 0 for `gates-org-checks.js` and `gates-settings.js`. H2: `node scripts/check-gate-list.js` exits 0. H3: no module of this story calls `fetch`, `http`, `https` or reads a file (text check of the new module). H4: `tests/check-gac-s10c4a-gates-settings.js`, `tests/check-gac-s10c4b-gates-states.js`, `tests/check-gac-s19-rule-text.js` and `tests/check-gac-s11a-rule-check.js` still pass (run, not copied). H5: `tests/e2e/capability-matrix.json` lists the new spec once. H6: `src/enforcement/tenant-rules.js` and `src/enforcement/added-checks.js` are unchanged.

## Gaps

None for the criteria. CSS layout (AC7) is classified: automated visual test (geometry assertions); Playwright has not yet run on this block. The resolver fields come from gac-s18c; until it merges, the tests that use the real resolver (T5, T27, T28, T29) cannot pass, so this story is built after gac-s18c (stated in the definition of ready). No adapter is added, so no wiring criterion; T29 is the differentiating test (two organisations, different blocks, through the real resolver).
