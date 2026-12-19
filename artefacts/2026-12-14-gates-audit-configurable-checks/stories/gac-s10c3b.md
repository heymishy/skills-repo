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
- **The report and where the lines appear.** `reportOrganisationRules(storySlug, repoRoot, readBaseBranchFile)` in `src/enforcement/governance-package.js`, called by `bin/skills` (`validate --story <slug> --ci`) after the existing `checkHGates` result. It reads the story's definition-of-ready artefact whether or not the story is signed off, found the same way `checkHGates` finds it (`artefacts/*/dor/<slug>-dor.md`; the lookup is extracted to a helper that both use, with no change in `checkHGates` behaviour), judges it with the organisation settings, and returns `{ stdout, stderr }` writing nothing to the process itself; `bin/skills` prints both exactly as it does for `checkHGates`. The lines appear in the job log of the Assurance Gate check for each story of the resolved feature; the pull request comment is not changed. `checkHGates` itself is unchanged and its exit code is never changed by the report.
- **A fault in the report never changes the exit code (C4).** `bin/skills` wraps the call in `try`/`catch`; on any fault (the reader is unwired, `git` cannot be started, the state file is unreadable) it prints the single line `ADVISORY (organisation rules): the report could not be produced` and the exit code and other output are those of `checkHGates`.
- **One interpreter (6-M5).** `src/enforcement/working-copy-rules.js` (gac-s10c1b, merged) exports `loadWorkingCopyRules(repoRoot)` returning `{ state: 'none' }`, `{ state: 'unreadable', cls }`, `{ state: 'malformed', reason, hash }` or `{ state: 'valid', settings, hash }`. A new exported `judgeRuleBytes(bytes)` (the part of that function after the read) judges base bytes, so one function interprets every file; `loadWorkingCopyRules` is changed only to call it, with unchanged results.
- **Which file is judged.** The base bytes come from `readBaseBranchFile('origin/' + GITHUB_BASE_REF, 'governance/tenant-rules.json')` (gac-s10c3a); for a pull request into a release branch the printed ref says so. A reader outcome `too-large` is judged as malformed with the reason `the file is over 1 MB and cannot be read` (C3), never as `re-run this job`. The decision table (a repair rule approved by the owner: a malformed base holds no valid rules, so a valid head cannot weaken anything):

| Base file | Head (checked-out) file | Reported as |
|---|---|---|
| valid | any | judged by the base file; the head file is ignored, including a further raise |
| absent | any | platform values; a file added by the pull request is not applied until merged |
| malformed (including over 1 MB) | valid | judged by the head file (the repair pull request); the head's rejected settings are listed so a reviewer sees what changed |
| malformed (including over 1 MB) | malformed, absent or unreadable | reported failing; both states named with their reasons |
| not a file (a folder or a submodule) | any | reported failing; the state named like the head's `unreadable` state with class `not-a-file` |
| ref unavailable | any | reported failing with `re-run this job`; never reported as malformed |

  A repair pull request is judged only by itself, so reviewers must read the diff of the file. A local run (no `GITHUB_BASE_REF`) judges the checked-out file only (valid, malformed, absent, or a folder or link as `unreadable`) with the wording of gac-s10c1b and the suffix ` (local run)` on every line.
- **Report lines (6-M3), exactly.** Every report starts with the version line `ADVISORY (organisation rules): judged <base|head|checked-out> <ref or path> hash <hash or none>`; for the failing rows where nothing was judged it reads `ADVISORY (organisation rules): judged none origin/<ref> hash none`. Then, as the row requires: `ADVISORY (organisation rules): the head file governance/tenant-rules.json was not applied; it takes effect once merged` (absent base, head file present); `ADVISORY (organisation rules): rejected in the head file: <setting>, <given>, <floor>` one line per rejection (repair row); `ADVISORY (organisation rules): FAIL base file <reason>; head file <reason>` (both bad); `ADVISORY (organisation rules): FAIL the base branch could not be read; re-run this job`; and a final `ADVISORY (organisation rules): <validator line>` carrying `H2 FAIL: ...` or `H2 PASS`. A definition-of-ready file without a story reference header yields the owner-approved `H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked` (about 217 of 786 existing files), which is expected and not a defect. Only the hash and reason are printed, never raw file text.
- **Inputs that choose the file.** Only `GITHUB_BASE_REF` and the injected reader. A test sets a named list (`SKIP_RULE_FILE`, `CI`, `GITHUB_EVENT_NAME`, `GITHUB_HEAD_REF`) and asserts nothing changes.
- **The check list (6-M7).** `governance/check-list.json` cites no line of `governance-package.js` or `bin/skills`, so no cited line moves. The `ci.note` of each entry whose CI evidence is the H-gate step of `assurance-gate.yml` (21 entries; `ci.enforced` stays `false`) is extended to end with `The same step also prints an advisory report of the organisation's rules judged by the base branch file; it does not fail CI.`
- **Fixtures.** The base file is `tests/fixtures/gac-s10c-tenant-rules-raised.json` (both minimums 4, together) and the story under report is story B (`tests/fixtures/gac-s10c1a/story-b.md`: 4 acceptance criteria of which 3 are in Given/When/Then form). Product constraints 2 and 5.
- **Touchpoints.** `src/enforcement/governance-package.js`, `src/enforcement/working-copy-rules.js`, `bin/skills`, `governance/check-list.json`, `tests/check-gac-s10c3b-ci-report.js` (new); tests that read committed files tolerate CRLF checkouts. The workflow and `checkHGates` behaviour are unchanged.

## Dependencies

- **Upstream:** gac-s10c3a; gac-s10a1 (`interpretTenantRules`), gac-s10a2 (`loadPlatformFloors`), gac-s10c1b (`working-copy-rules.js`) - merged
- **Downstream:** gac-s11, gac-s10c4a (its CI note is the web counterpart; independent otherwise)

## Acceptance Criteria

**AC1:** Given a base file with both minimums 4 and a head file that removes the raise, When the report runs on story B, Then it reports `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)` in a final line beginning `ADVISORY (organisation rules):`, judged by the base file.

**AC1b:** Given the same base file and a head file that raises further, When the report runs, Then the head's raise is not applied (same lines as AC1).

**AC2:** Given a base branch with no rule file and a head that adds the raised file, When the report runs on story B, Then the platform values judge it and the line `ADVISORY (organisation rules): the head file governance/tenant-rules.json was not applied; it takes effect once merged` is printed.

**AC3:** Given a malformed base file and a valid head file, When the report runs, Then it judges by the head file and prints one `rejected in the head file` line for each of the head's rejected settings.

**AC4:** Given a malformed base file and a malformed, absent or folder head file (one row each), When the report runs, Then it prints `FAIL base file <reason>; head file <reason>` naming both states with their reasons.

**AC5:** Given the base ref cannot be resolved, When the report runs, Then it prints `ADVISORY (organisation rules): FAIL the base branch could not be read; re-run this job` and does not say the file is malformed.

**AC6:** Given a base file that is a folder or a submodule, When the report runs, Then it reports failing with the state named as `not-a-file`; and Given a base file of 2 MB, Then it reports it as malformed with the reason `the file is over 1 MB and cannot be read` and does not say `re-run this job`.

**AC7:** Given a local run with no `GITHUB_BASE_REF` and a checked-out file that is valid, malformed, absent or a folder (one row each), When the report runs, Then it judges by the checked-out file, reports the failure for the malformed file and the folder, applies the platform values for the absent one, and every line ends with ` (local run)`.

**AC8:** Given any run, When the first report line is read, Then it equals `ADVISORY (organisation rules): judged <base|head|checked-out> <ref or path> hash <hash or none>` with the real values, and names the base ref (for example `origin/release-1`); and for the two failing rows where nothing was judged it equals `ADVISORY (organisation rules): judged none origin/<ref> hash none`.

**AC9:** Given a signed-off story, When `skills validate --story <slug> --ci` runs, Then its exit code is unchanged (0 with the existing SKIP) and the report lines still print.

**AC10:** Given the reader throws or `git` cannot be started, When `skills validate --story <slug> --ci` runs, Then the single line `ADVISORY (organisation rules): the report could not be produced` is printed and the exit code and other output are those of `checkHGates`.

**AC11:** Given the named variables `SKIP_RULE_FILE`, `CI`, `GITHUB_EVENT_NAME` and `GITHUB_HEAD_REF` set in turn, When the report runs, Then the file judged and the result are unchanged.

**AC12:** Given `governance/check-list.json`, When `node scripts/check-gate-list.js` runs, Then it passes, and the `ci.note` of each of the 21 entries whose CI evidence is the H-gate step ends with the stated sentence while `ci.enforced` is still `false`.

**AC13:** Given a definition-of-ready file with no story reference header and a raised base file, When the report runs, Then the final line is the `H2 FAIL: the definition-of-ready artefact has no story reference header...` line.

**AC14:** Given `judgeRuleBytes` and `loadWorkingCopyRules`, When the same bytes are judged by each, Then the results are identical, and `checkHGates` returns the same result as before for a fixed set of stories.

## Out of Scope

- The base branch reader (gac-s10c3a); the gates view note (gac-s10c4a, owner decision C2).
- Editing `.github/workflows/assurance-gate.yml` or making the CI step blocking (a separate governance decision); changing the pull request comment; judging `definition-complete` in CI.
- The web and command line thresholds and modes (gac-s10c1a, gac-s10c1b, gac-s10c2); the settings display (gac-s10c4a, gac-s10c4b).
- Protecting the rule file with a code owners rule; fork pull requests; any override or bypass flag.

## NFRs

- **Performance:** One report per story adds well under 1 second to the CI step.
- **Security:** No network call; only the hash and reason are printed, never raw file text.
- **Accessibility:** Not applicable (log lines).
- **Audit:** The first report line names the version judged and its hash.

## Complexity Rating

**Rating:** 2
**Reason:** A decision table over base and head states, a fixed set of lines and one shared interpreter function; the git reader is now a separate story.
**Scope stability:** Stable

## Review findings answered

Runs 1 to 3: carried from gac-s10c3 (see `stories/gac-s10c3.md`).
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
