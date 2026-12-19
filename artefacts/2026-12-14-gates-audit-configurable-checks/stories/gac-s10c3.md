**Superseded 2026-12-19 by gac-s10c3a (read the base branch file) and gac-s10c3b (the advisory report) (split after review run 6; owner-approved, items C1 to C4 in `reference/gac-s10-group2-owner-confirmations.md`). The gates view note moved to gac-s10c4a. Kept for history; do not build from this file.**

## Story: Report, in continuous integration, how a pull request fares against the base branch's rule file (advisory)

**Story ID:** gac-s10c3
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]

## User Story

As a **sceptical lead engineer**,
I want to **have the continuous integration (CI) step report what the organisation's rules would say about a pull request, judged by the file on the branch it merges into, without blocking the pull request**,
So that **I can see in the pull request when a story would fail our own rules, a pull request cannot quietly weaken the rules it is reported against, and nobody believes CI enforces what it only reports**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It extends the report CI already prints to cover the organisation's rules, with the version judged and its hash printed, and states plainly that this is advisory.

## Architecture Constraints

- **Owner decision (decisions.md, 2026-12-18, option b).** CI is advisory for organisation rules, exactly as it already is for the platform's own rules: the H-gate step in `.github/workflows/assurance-gate.yml` (`node bin/skills validate --story <slug> --ci`, about line 180) has `continue-on-error: true`, and `checkHGates` returns exit 0 with `SKIP: dorStatus is signed-off` for any story already signed off, which is the normal state while a pull request is open. Making that step blocking is a separate, larger governance decision affecting every pull request and is not part of this feature. This story reports what it finds, reads the base branch file with the existing pattern of `scripts/read-base-flag.js` (gic-s1) and does NOT edit the workflow.
- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`). Settings travel in the fifth parameter of `validate` (gac-s10a2).
- **The report.** `reportOrganisationRules(storySlug, repoRoot, readBaseBranchFile)` in `src/enforcement/governance-package.js`, called by `bin/skills` (`validate --story <slug> --ci`, about lines 22 to 24) after the existing `checkHGates` result. It reads the story's DoR artefact whether or not the story is signed off, judges it with the organisation settings, and prints lines that begin `ADVISORY (organisation rules):`. It never changes the exit code of `checkHGates`: a signed-off story still exits 0 with its SKIP. `checkHGates` itself is unchanged.
- **The base file reader.** A new script `scripts/read-base-rules.js`, following the contract of `scripts/read-base-flag.js`: `git rev-parse --verify --quiet origin/<GITHUB_BASE_REF>^{commit}` failing is `ref-unavailable` (exit 2, nothing printed, refusing to guess); `git cat-file -e <ref>:governance/tenant-rules.json` failing is `absent` (exit 1, nothing printed); `git show` failing after that is `ref-unavailable` (exit 2); otherwise exit 0 and the file bytes on stdout unchanged. The git call sits behind the injectable `readBaseBranchFile(ref, path)` (D37): its unwired default throws `Adapter not wired: readBaseBranchFile. Call setReadBaseBranchFile() with a real implementation before use.`, `bin/skills` wires the real one, the wiring is its own task, and the wiring test uses a real temporary git repository with two branches.
- **Which file is judged.** `GITHUB_BASE_REF` is always set in this workflow (it triggers only on `pull_request`; fork pull requests are out of scope); the cases without it are local runs. The reported ref is `origin/<GITHUB_BASE_REF>`: for a pull request into a release branch that differs from the default branch the web judges, and the printed ref says so. The decision table (a repair rule approved by the owner: a malformed base holds no valid rules, so a valid head cannot weaken anything):
- | Base file | Head (checked-out) file | Reported as |
|---|---|---|
| valid | any | judged by the base file; the head file is ignored, including a further raise |
| absent | any | platform values; a file added by the pull request is not applied until merged |
| malformed | valid | judged by the head file (the repair pull request); the head's rejected settings are listed so a reviewer sees what changed |
| malformed | malformed or absent | reported failing; both states named with their reasons |
| ref unavailable | any | reported failing with `re-run this job`; never reported as malformed |
- A repair pull request is judged only by itself, so reviewers must read the diff of the file.
- **The version line.** Every report starts with the exact line `ADVISORY (organisation rules): judged <base|head|checked-out> <ref or path> hash <hash or none>`.
- **Gates view and check list say so plainly.** The gates view (`handleGetGates` in `src/web-ui/routes/gates.js`, panel in `src/web-ui/modules/gates-panel.js`; rendered below the settings block of gac-s10c4a) shows the exact note `Continuous integration only reports organisation rules on a pull request; it does not block the pull request.` and the entries in `governance/check-list.json` that describe CI enforcement of the definition-of-ready checks keep `enforced: false` and say advisory. Their cited lines for `governance-package.js` and `bin/skills` are updated.
- **Inputs that choose the file.** Only `GITHUB_BASE_REF` and the injected reader. A test sets a named list (`SKIP_RULE_FILE`, `CI`, `GITHUB_EVENT_NAME`, `GITHUB_HEAD_REF`) and asserts nothing changes.
- **Fixtures.** The base file is `tests/fixtures/gac-s10c-tenant-rules-raised.json` (both minimums 4, together) and the story under report is story B (4 acceptance criteria of which 3 are in Given/When/Then form). Product constraints 2 and 5.

## Dependencies

- **Upstream:** gac-s10a1, gac-s10a2, gac-s10b1c1; gac-s10b2b (the view block it adds to); gac-s10c1b (the shared `validate` settings use)
- **Downstream:** gac-s11

## Acceptance Criteria

**AC1:** Given a base file with both minimums 4 and a head file that removes the raise, When the report runs on story B, Then it reports check H2 failing with `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`, judged by the base file, and a head that raises further is not applied.

**AC2:** Given a base branch with no rule file and a head that adds the raised file, When the report runs on story B, Then the platform values judge it and the head file is reported as not applied until merged.

**AC3:** Given a malformed base file and a valid head file, When the report runs, Then it judges by the head file and lists the head's rejected settings.

**AC4:** Given a malformed base file and a malformed or absent head file (one row each), When the report runs, Then it reports failing and names both states with their reasons.

**AC5:** Given the base ref cannot be resolved, When the report runs, Then it reports failing with `re-run this job` and does not say the file is malformed.

**AC6:** Given `scripts/read-base-rules.js` and an unresolvable ref, When it runs, Then it exits 2 and prints nothing.

**AC7:** Given the same script and a base without the file, When it runs, Then it exits 1 and prints nothing.

**AC8:** Given the same script and a `git show` failure after the file exists, When it runs, Then it exits 2.

**AC9:** Given a local run with no `GITHUB_BASE_REF` and a checked-out file that is valid, malformed or absent (one row each), When the report runs, Then it judges by the checked-out file, reports the failure for the malformed file and applies the platform values for the absent one, each labelled a local run.

**AC10:** Given any run, When the first report line is read, Then it equals `ADVISORY (organisation rules): judged <base|head|checked-out> <ref or path> hash <hash or none>` with the real values, and names the base ref (for example `origin/release-1`).

**AC11:** Given a signed-off story, When `skills validate --story <slug> --ci` runs, Then its exit code is unchanged (0 with the existing SKIP) and the report lines still print.

**AC12:** Given the named variables `SKIP_RULE_FILE`, `CI`, `GITHUB_EVENT_NAME` and `GITHUB_HEAD_REF` set in turn, When the report runs, Then the file judged and the result are unchanged.

**AC13:** Given the gates view, When it is opened, Then it contains the exact note `Continuous integration only reports organisation rules on a pull request; it does not block the pull request.`

**AC14:** Given `governance/check-list.json`, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with the CI entries still `enforced: false`, marked advisory, and the cited lines of `governance-package.js` and `bin/skills` updated.

**AC15:** Given the unwired `readBaseBranchFile`, When it is called, Then it throws the stated message; and Given `bin/skills` against a temporary git repository with different files on two branches, Then the wired reader returns the base branch's file.

## Out of Scope

- Editing `.github/workflows/assurance-gate.yml` or making the CI step blocking (a separate governance decision); judging `definition-complete` in CI.
- The web and command line thresholds and modes (gac-s10c1a, gac-s10c1b, gac-s10c2); the settings display (gac-s10c4a, gac-s10c4b).
- Protecting the rule file with a code owners rule; fork pull requests; any override or bypass flag.

## NFRs

- **Performance:** One `git show` adds well under 1 second to the CI step.
- **Security:** No network call; only the hash and reason are printed, never raw file text.
- **Accessibility:** The view note is plain text in the existing view.
- **Audit:** The first report line names the version judged and its hash.

## Complexity Rating

**Rating:** 3
**Reason:** A decision table over base and head states, a git reader with three failure modes, a D37 adapter and an advisory report that must never change an existing exit code.
**Scope stability:** Unstable

## Review findings answered

Run 1: 1-H2 (CI named as a surface): the table and AC1 to AC12.
Run 2 (`review/gac-s10c-review-2.md`): 2-H1 (deadlock on a malformed base file): the repair row, AC3, AC4, and the separate re-run state AC5. 2-M1 (`checkHGates` signature, `bin/skills`): the report function and AC15. 2-M2 (check-list): AC14. 2-L3 (workflow sets nothing new): out of scope and the owner decision. 2-L4 (which version was judged): AC10.
Run 3 (`review/gac-s10c3-review-3.md`): 3-H1 (CI can neither enforce nor reach the rules): the owner's option b, the advisory report, AC11, AC13, AC14, and the plain notes. 3-H2 (impossible Given/When/Then scenario): the fixtures paragraph with both minimums and story B, AC1 to AC3. 3-M1 (unbounded variable list): AC12. 3-M2 (repair pull request can also weaken): the repair note and AC3 listing rejected settings. 3-M3 (release branch): the ref paragraph and AC10. 3-M4 (git output ambiguity): the reader paragraph and AC6 to AC8. 3-M5 (size): kept as one advisory story of 15 ACs after merging the duplicates. 3-L1 (local runs): AC9 labels them. 3-L2 (AC3 follows AC1): merged. 3-L3 (line format): AC10. 3-L4 (forks): out of scope.
Answered rather than fixed: none. The report is advisory by the owner's decision.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
