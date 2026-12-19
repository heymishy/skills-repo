## Story: Report, in continuous integration, how a story fares against the base branch's rule file (advisory)

**Story ID:** gac-s10c3b
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]

## User Story

As a **sceptical lead engineer**,
I want to **have the continuous integration (CI) step report what the organisation's rules would say about each story of a pull request's feature, judged by the file on the branch it merges into, without blocking the pull request**,
So that **I can see in the log of the Assurance Gate check on the pull request when a story would fail our own rules, a pull request cannot quietly weaken the rules it is reported against, and nobody believes CI enforces what it only reports**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It extends the report CI already prints to cover the organisation's rules, with the version judged and its hash printed, and states plainly that this is advisory.

## Architecture Constraints

- **Split from gac-s10c3 (owner decision, 2026-12-19, items C1 to C4).** The base branch reader is gac-s10c3a (upstream; merged first). The gates view note moves to gac-s10c4a (C2). This story is the report.
- **Owner decision (decisions.md, 2026-12-18, option b).** CI is advisory for organisation rules, exactly as it already is for the platform's own rules: the H-gate step in `.github/workflows/assurance-gate.yml` (`node bin/skills validate --story <slug> --ci`, about line 180) has `continue-on-error: true`, and `checkHGates` returns exit 0 with `SKIP — dorStatus is signed-off for <slug>` (followed by `[skills-validate] Results: 9 passed, 0 failed`) for any story already signed off, which is the normal state while a pull request is open. Making that step blocking is a separate, larger governance decision and is not part of this feature. This story does NOT edit the workflow.
- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`). Settings travel in the fifth parameter of `validate` (gac-s10a2, as built in gac-s10c1b).
- **The report and where the lines appear.** `reportOrganisationRules(storySlug, repoRoot, readBaseBranchFile)` in `src/enforcement/governance-package.js`, called by `bin/skills` (`validate --story <slug> --ci`) after the existing `checkHGates` result. It reads the story's definition-of-ready artefact whether or not the story is signed off, found the same way `checkHGates` finds it (`artefacts/*/dor/<slug>-dor.md`; the lookup is extracted to a helper that both use, with no change in `checkHGates` behaviour), judges it by calling `validate(dorPath, 'definition-of-ready', repoRoot, undefined, settings)` (the platform floors always come from the platform install directory through `loadPlatformFloors`, never from the repository being judged) with `settings` from `judgeRuleBytes` (the base row) or `loadWorkingCopyRules` (the repair and local rows), or `undefined` for the platform values, and returns `{ stdout, stderr }` writing nothing to the process itself; all report lines are in the returned `stderr`, one per line, in the order stated, and `stdout` is empty; the report is built completely before anything is printed, so a fault prints only the single fault line; `bin/skills` prints both exactly as it does for `checkHGates`. When no definition-of-ready file is found for the slug, the report prints the single line `ADVISORY (organisation rules): no definition-of-ready file was found for <slug>; nothing was judged` and nothing else. The lines appear in the job log of the Assurance Gate check for each story of the resolved feature; the pull request comment is not changed. `checkHGates` itself is unchanged and its exit code is never changed by the report.
- **A fault in the report never changes the exit code (C4).** `bin/skills` wraps the call in `try`/`catch`; on any fault (the reader is unwired or throws, `git` cannot be started) it prints the single line `ADVISORY (organisation rules): the report could not be produced` and the exit code and other output are those of `checkHGates`.
- **One interpreter (6-M5).** `src/enforcement/working-copy-rules.js` (gac-s10c1b, merged) exports `loadWorkingCopyRules(repoRoot)` returning `{ state: 'none' }`, `{ state: 'unreadable', cls }`, `{ state: 'malformed', reason, hash }` or `{ state: 'valid', settings, hash }`. A new exported `judgeRuleBytes(bytes)` (the part of that function after the read) judges base bytes, so one function interprets every file. It returns the loader's four states with one extra field, `rejections` (the array from the interpreter, each `{ setting, given, floor, reason }`, empty when none), on `valid` only; `loadWorkingCopyRules` calls it and returns the same object minus `rejections`, so its results are unchanged. A `null` floor (a mode or the note) is printed as `none`.
- **Which file is judged.** The base bytes come from `readBaseBranchFile('origin/' + GITHUB_BASE_REF, 'governance/tenant-rules.json')` (gac-s10c3a); for a pull request into a release branch the printed ref says so. A reader outcome `too-large` is judged as malformed with the reason `the file is over 1 MB and cannot be read` (C3), never as `re-run this job`. The decision table (a repair rule approved by the owner: a malformed base holds no valid rules, so a valid head cannot weaken anything):

| Base file | Head (checked-out) file | Reported as |
|---|---|---|
| valid | any | judged by the base file; the head file is ignored, including a further raise |
| absent | any | platform values; a file added by the pull request is not applied until merged |
| malformed (including over 1 MB) | valid | judged by the head file (the repair pull request); the head's rejected settings are listed so a reviewer sees what changed |
| malformed (including over 1 MB) | malformed, absent or unreadable | reported failing; both states named with their reasons |
| not a file (a folder or a submodule) | any | reported failing; the state named like the head's `unreadable` state with class `not-a-file` |
| ref unavailable | any | reported failing with `re-run this job`; never reported as malformed |

  A repair pull request is judged only by itself, so reviewers must read the diff of the file. A local run (`GITHUB_BASE_REF` unset or empty) judges the checked-out file only (valid, malformed, absent, or a folder or link as `unreadable`); the report uses only the lines of this story, with ` (local run)` appended to each, and gac-s10c1b's own lines (printed by `skills validate <path> <gate>`) are not repeated.
- **Report lines (6-M3, 7-M1, 7-H2), exactly.** Every report starts with the version line `ADVISORY (organisation rules): judged <base|head|checked-out|none> <ref or path> hash <hash or none>`. The version line per row: valid base `judged base origin/<ref> hash <hash>`; absent base `judged base origin/<ref> hash none`; repair row `judged head governance/tenant-rules.json hash <head hash>`; both bad `judged none origin/<ref> hash <base hash, or none when the base was too large or not a file>`; not-a-file base `judged none origin/<ref> hash none`; ref unavailable `judged none origin/<ref> hash none`; a local run `judged checked-out governance/tenant-rules.json hash <hash or none>` followed by ` (local run)`. Then, as the row requires: `ADVISORY (organisation rules): the head file governance/tenant-rules.json was not applied; it takes effect once merged` (absent base, head file present); `ADVISORY (organisation rules): rejected in the head file: <setting>, <given>, <floor or none>` one line per rejection (repair row); `ADVISORY (organisation rules): FAIL base file <reason>; head file <reason>` (both bad), where a reason is `is malformed: <reason>`, `is absent` or `could not be read: <class>`, and a too-large base uses `is malformed: the file is over 1 MB and cannot be read`; `ADVISORY (organisation rules): FAIL base file governance/tenant-rules.json could not be read: not-a-file` (not-a-file base, one line, whatever the head holds); `ADVISORY (organisation rules): FAIL the base branch could not be read; re-run this job` (ref unavailable). On every row where something was judged (valid base, absent base, repair row, local run) the last line is about the acceptance criteria check (H2, hard check 2 of the definition of ready), taken from the `checks` array of the validator's result: when the H2 check failed, `ADVISORY (organisation rules): ` followed by the validator's own H2 FAIL text (the texts at `cli-outer-loop.js` lines 628, 674 and 691); when it passed, `ADVISORY (organisation rules): H2 PASS`; when it was not run, `ADVISORY (organisation rules): H2 not checked`. A failure of any other check (H1, H3 to H9) is never printed by the report. On the three failing rows (both bad, not a file, ref unavailable) nothing is judged, no H2 line is printed, and the `FAIL` line is the last line of the report. A local run whose checked-out file is malformed prints, after the version line, `ADVISORY (organisation rules): FAIL checked-out file is malformed: <reason> (local run)`; one that is a folder or link prints `ADVISORY (organisation rules): FAIL checked-out file could not be read: not-a-file (local run)`; in both cases the version line is `judged none governance/tenant-rules.json hash <hash or none> (local run)` and no H2 line follows. A valid or absent file continues to the H2 line. In a rejected line, `<given>` is printed as the JSON text of the value (`JSON.stringify`), so a line break or control character in the file's text appears as an escape and never as a new line; the interpreter has already cut it to a short length. A definition-of-ready file without a story reference header yields the owner-approved `H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked` (about 217 of 786 existing files), which is expected and not a defect. Only the hash, the reasons and, for a rejected setting, the short escaped value the interpreter recorded are printed, never other file text.
- **Small pins from the test plan.** A base file is present when any tree entry exists at the path, whatever its content (AC2's absent-base row applies only when the entry is missing); the old `ci.note` and the new sentence are separated by a single space; the report lines are in the returned `stderr` (the existing SKIP and Results lines are in `stdout`), so AC9's "after them" means after them in the printed output; an unreadable class other than `not-a-file` is named as the loader names it (for example `read-failed`).
- **Inputs that choose the file.** Only `GITHUB_BASE_REF` and the injected reader. A test sets a named list (`SKIP_RULE_FILE`, `CI`, `GITHUB_EVENT_NAME`, `GITHUB_HEAD_REF`) and asserts nothing changes.
- **The check list (6-M7).** `governance/check-list.json` cites no line of `governance-package.js` or `bin/skills`, so no cited line moves. The `ci.note` of each entry whose CI evidence is the H-gate step of `assurance-gate.yml` (14 entries at the time of writing, selected by that evidence, not by a fixed number; `ci.enforced` stays `false`) is extended to end with `The same step also prints an advisory report of the organisation's rules judged by the base branch file; it does not fail CI.`
- **Test repository for AC9 and AC10.** The tests run `bin/skills` in a temporary copy of the install that holds `bin`, `src/enforcement`, `scripts` (including `scripts/read-base-rules.js`), `governance`, `.github/pipeline-state.json` (for the signed-off story), `artefacts/f/dor/<slug>-dor.md` and the story copied to the path the fixture DoR names, and is a git repository with a base branch and a head, as gac-s10c3a describes. Tests that read committed files tolerate CRLF checkouts.
- **Fixtures.** The base file is `tests/fixtures/gac-s10c-tenant-rules-raised.json` (both minimums 4, together) and the story under report is story B (`tests/fixtures/gac-s10c1a/story-b.md`: 4 acceptance criteria of which 3 are in Given/When/Then form). Product constraints 2 and 5.
- **Touchpoints.** `src/enforcement/governance-package.js`, `src/enforcement/working-copy-rules.js`, `bin/skills`, `governance/check-list.json`, `tests/check-gac-s10c3b-ci-report.js` (new); tests that read committed files tolerate CRLF checkouts. The workflow and `checkHGates` behaviour are unchanged.

## Dependencies

- **Upstream:** gac-s10c3a; gac-s10a1 (`interpretTenantRules`), gac-s10a2 (`loadPlatformFloors`), gac-s10c1b (`working-copy-rules.js`) - merged
- **Downstream:** gac-s11, gac-s10c4a (its CI note is the web counterpart; independent otherwise)

## Acceptance Criteria

**AC1:** Given a base file with both minimums 4 and a head file that removes the raise, When the report runs on story B, Then the last line is `ADVISORY (organisation rules): H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`, and the first line is the version line `judged base origin/<ref> hash <the base file's hash>`.

**AC1b:** Given the same base file and a head file that raises further, When the report runs, Then the head's raise is not applied (same lines as AC1).

**AC2:** Given a base branch with no rule file and a head that adds the raised file, When the report runs on story B, Then the first line is `judged base origin/<ref> hash none`, the line `ADVISORY (organisation rules): the head file governance/tenant-rules.json was not applied; it takes effect once merged` is printed, and the last line is `ADVISORY (organisation rules): H2 PASS` (story B has 4 criteria, 3 in Given/When/Then form, and the platform minimums are 3 and 3).

**AC3:** Given a malformed base file and a valid head file that holds one setting below the platform floor, When the report runs, Then the first line is `judged head governance/tenant-rules.json hash <head hash>` and one `rejected in the head file: <setting>, <given>, <floor>` line is printed for that setting; and Given a head value holding a line break, Then it is printed on the one line, escaped.

**AC4:** Given a malformed base file and a malformed, absent or folder head file (one row each), When the report runs, Then it prints `FAIL base file is malformed: <reason>; head file <reason>` with `is malformed: <reason>`, `is absent` or `could not be read: not-a-file` for the head, and the first line is `judged none origin/<ref> hash <the base hash>`.

**AC5:** Given the base ref cannot be resolved, When the report runs, Then it prints `ADVISORY (organisation rules): FAIL the base branch could not be read; re-run this job` and does not say the file is malformed; and the `FAIL` line is the last line of the report.

**AC6:** Given a base file that is a folder or a submodule (one row each) and a malformed head, When the report runs, Then it prints `ADVISORY (organisation rules): FAIL base file governance/tenant-rules.json could not be read: not-a-file`; and Given a base file of 2 MB and a malformed head, Then it prints `FAIL base file is malformed: the file is over 1 MB and cannot be read; head file is malformed: <reason>` and does not say `re-run this job`; and Given a base file of 2 MB and a valid head, Then it is judged by the head (the repair row).

**AC7:** Given a local run (`GITHUB_BASE_REF` unset or empty) and a checked-out file that is valid, malformed, absent or a folder (one row each), When the report runs, Then it judges by the checked-out file, reports the failure for the malformed file and the folder, applies the platform values for the absent one, and every line ends with ` (local run)`; a malformed file and a folder print exactly the two `FAIL checked-out file ...` lines above, with no H2 line after them.

**AC8:** Given any run, When the first report line is read, Then it equals `ADVISORY (organisation rules): judged <base|head|checked-out|none> <ref or path> hash <hash or none>` with the real values per the table above, and names the base ref (for example `origin/release-1`); and for the three failing rows (both bad, not a file, ref unavailable) the first line is the one the table gives.

**AC9:** Given a signed-off story whose report final line is an H2 FAIL, When `skills validate --story <slug> --ci` runs, Then the exit code is 0 and the existing SKIP and Results lines are unchanged, with the report lines after them; and Given an unsigned story that `checkHGates` fails with exit 1, Then the exit code is still 1 whatever the report says.

**AC10:** Given the reader throws or `git` cannot be started, When `skills validate --story <slug> --ci` runs, Then the single line `ADVISORY (organisation rules): the report could not be produced` is printed (the report is built completely before anything is printed, so no half report precedes it) and the exit code and other output are those of `checkHGates`.

**AC10b:** Given an unsigned story slug with no definition-of-ready file, When `skills validate --story <slug> --ci` runs, Then `ADVISORY (organisation rules): no definition-of-ready file was found for <slug>; nothing was judged` is printed, the exit code is that of `checkHGates` (1 for a slug that is not signed off; a signed-off slug returns the SKIP result first) and the line `the report could not be produced` is not printed.

**AC11:** Given the named variables `SKIP_RULE_FILE`, `CI`, `GITHUB_EVENT_NAME` and `GITHUB_HEAD_REF` set in turn, When the report runs, Then the file judged and the result are unchanged.

**AC12:** Given `governance/check-list.json`, When `node scripts/check-gate-list.js` runs, Then it passes, and every entry whose CI evidence includes the `assurance-gate.yml` line that spawns `bin/skills validate --story` (14 entries at the time of writing; the test selects them by that evidence, not by a fixed number) has a `ci.note` that ends with `The same step also prints an advisory report of the organisation's rules judged by the base branch file; it does not fail CI.` and `ci.enforced` still `false`; no other entry changes.

**AC13:** Given a definition-of-ready file with no story reference header and a raised base file, When the report runs, Then the last line is `ADVISORY (organisation rules): H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked`.

**AC14:** Given `judgeRuleBytes` and `loadWorkingCopyRules`, When the same bytes are judged by each, Then the results are identical apart from the extra `rejections` field, and `checkHGates` returns the same result as before for a fixed set of stories.

## Out of Scope

- The base branch reader (gac-s10c3a); the gates view note (gac-s10c4a, owner decision C2).
- Editing `.github/workflows/assurance-gate.yml` or making the CI step blocking (a separate governance decision); changing the pull request comment; judging `definition-complete` in CI.
- The web and command line thresholds and modes (gac-s10c1a, gac-s10c1b, gac-s10c2); the settings display (gac-s10c4a, gac-s10c4b).
- Protecting the rule file with a code owners rule; fork pull requests; any override or bypass flag.

## NFRs

- **Performance:** One report per story adds well under 1 second to the CI step.
- **Security:** No network call; only the hash, the reasons and, for a rejected setting, the short escaped value the interpreter recorded are printed, never other file text.
- **Accessibility:** Not applicable (log lines).
- **Audit:** The first report line names the version judged and its hash.

## Complexity Rating

**Rating:** 2
**Reason:** A decision table over base and head states, a fixed set of lines and one shared interpreter function; the git reader is now a separate story.
**Scope stability:** Stable

## Review findings answered

Runs 1 to 3: carried from gac-s10c3 (see `stories/gac-s10c3.md`).
Run 8 (`review/gac-s10c3b-review-8.md`): 8-M1 (no H2 line on failing rows): the Report lines bullet and AC4 to AC6. 8-M2 (local run failing lines): the same bullet and AC7. 8-M3 (owner file pointer): the file now exists. 8-M4 (rejected value escaped): the JSON text rule, AC3 and the Security NFR.
Run 7 (`review/gac-s10c3b-review-7.md`): 7-H1 (count 21 is 14, selected by evidence): the check list bullet and AC12. 7-H2 (there is no `H2 PASS` line): the last line is taken from the `checks` array; AC1, AC2, AC13. 7-M1 (exact lines, version line per row): the Report lines bullet, AC4, AC6, AC8. 7-M2 (rejections thrown away by the loader): `judgeRuleBytes` returns `rejections`; AC3, AC14. 7-M3 (stream, local wording): all lines in `stderr`; AC7. 7-M4 (no DoR file): AC10b. 7-M5 (exit code cases, test repository): AC9, AC10. 7-M6 (the validate call): the report bullet. 7-M7 (behaviours beyond the approved decisions): listed for the owner in `reference/gac-s10-group2b-owner-confirmations.md`.
Run 6 (`review/gac-s10c3-review-6.md`) and owner decisions C1 to C4: 6-M2 (large file): AC6 and the table (C3). 6-M3 (no exact strings): the Report lines bullet and AC1 to AC8. 6-M4 (a fault changes the exit code): AC10 (C4). 6-M5 (third implementation, missing folder state): `judgeRuleBytes`, the table, AC7, AC14. 6-M6 (note in the wrong story): moved to gac-s10c4a (C2). 6-M7 (empty cited lines claim): AC12. 6-M8 (promise too large): the user story. 6-M9 (size): the split. 6-L1 (SKIP text): corrected. 6-L2 (AC1 holds two outcomes): AC1b. 6-L3 (DoR lookup): the shared helper. 6-L4 (header-less file): AC13. 6-L6 (upstream): corrected.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
