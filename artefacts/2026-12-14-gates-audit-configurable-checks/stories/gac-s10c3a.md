## Story: Read the rule file from the base branch for the continuous integration report

**Story ID:** gac-s10c3a
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]

## User Story

As a **sceptical lead engineer**,
I want to **have the continuous integration (CI) step able to read the organisation's rule file as it is on the branch a pull request merges into, in a way that says plainly whether the file is there, missing, not a file, too large or not reachable**,
So that **a pull request cannot quietly weaken the rules it is reported against, and a failure to read the base branch is never mistaken for a malformed file**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It supplies the one trusted source (the base branch's bytes) that the advisory report (gac-s10c3b) judges, with every failure named.

## Architecture Constraints

- **Split from gac-s10c3 (owner decision, 2026-12-19, item C1).** This story reads the base branch file; the report that judges it is gac-s10c3b, which depends on this story. CI is advisory for organisation rules (decisions.md, 2026-12-18, option b): this story does NOT edit `.github/workflows/assurance-gate.yml`.
- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`): this story reads bytes only and interprets nothing.
- **One implementation of the git calls (6-M1).** `scripts/read-base-rules.js` exports `readBaseFile(ref, path, cwd)` returning one of `{ outcome: 'bytes', bytes }` (a Buffer, never a decoded string, so the hash is the hash of the bytes), `{ outcome: 'absent' }`, `{ outcome: 'ref-unavailable' }`, `{ outcome: 'not-a-file' }` or `{ outcome: 'too-large' }`. Its command line `main` only maps that outcome to exit codes, following the contract of `scripts/read-base-flag.js` (gic-s1): exit 0 with the file bytes unchanged on standard output for `bytes`; exit 1 and nothing on standard output for `absent`; exit 2 and nothing on standard output for `ref-unavailable`; exit 3 for `not-a-file`; exit 4 for `too-large` (3 and 4 are added here; nothing on standard output). One line on standard error is permitted for exits 2, 3 and 4. The git calls: `git rev-parse --verify --quiet origin/<GITHUB_BASE_REF>^{commit}` failing is `ref-unavailable`; `git cat-file -e <ref>:<path>` failing is `absent`; `git cat-file -t <ref>:<path>` returning other than `blob` is `not-a-file` (a folder, or a submodule, which `cat-file -e` also accepts); `git cat-file -s <ref>:<path>` above 1048576 is `too-large` (a file over 1 MB; the interpreter itself judges any file over 10240 bytes malformed, so only files above 1 MB need the separate outcome, because the output limit of the git call would otherwise turn them into a false "re-run this job"); `git show <ref>:<path>` failing after all those is `ref-unavailable`. Output is read as bytes with a limit above the largest size allowed.
- **The injectable (D37, the injectable adapter rule).** `readBaseBranchFile(ref, path)` and `setReadBaseBranchFile(fn)` live in `src/enforcement/base-rules-reader.js` (new). The real implementation is `readBaseFile` with `cwd` set to the `repoRoot` the report is given. The unwired default throws `Adapter not wired: readBaseBranchFile. Call setReadBaseBranchFile() with a real implementation before use.` `bin/skills` wires the real one in one line; the wiring is its own task, separate from the module task; and the wiring test asserts behaviour (it returns the two different base files of a real temporary git repository), not that a reference was assigned.
- **Which ref.** `GITHUB_BASE_REF` is set in this workflow (it triggers only on `pull_request`; fork pull requests are out of scope); the ref is `origin/<GITHUB_BASE_REF>`, so a pull request into a release branch is read against that branch and the ref is returned to the caller. The cases without it are local runs and are the report's concern (gac-s10c3b).
- **Test repository.** `bin/skills` fixes `repoRoot` to its own install directory (`path.resolve(__dirname, '..')`), so the wiring test copies the install (`bin`, `src/enforcement`, `scripts`, `governance`) into a temporary directory, makes it a git repository with two branches that hold different rule files, and runs there, exactly as the gac-s10c1b test does. `scripts/read-base-rules.js` and `src/enforcement/base-rules-reader.js` must be in the copied set. Tests that read committed files tolerate CRLF checkouts.
- **Touchpoints.** `scripts/read-base-rules.js` (new), `src/enforcement/base-rules-reader.js` (new), `bin/skills` (the one wiring line), `tests/check-gac-s10c3a-base-rules-reader.js` (new). `governance/check-list.json` cites no line of these files, so no cited line moves; `node scripts/check-gate-list.js` is run unchanged. The workflow file is not edited.
- Security: no network call; no file text is printed by this story. Product constraints 2 and 5.

## Dependencies

- **Upstream:** gac-s10b1a (merged; the one-reader wording of `not-a-file`); nothing else
- **Downstream:** gac-s10c3b, gac-s11

## Acceptance Criteria

**AC1:** Given `scripts/read-base-rules.js` and a ref that cannot be resolved, When it runs, Then it exits 2 and prints nothing on standard output.

**AC2:** Given the same script and a base branch without the file, When it runs, Then it exits 1 and prints nothing on standard output.

**AC3:** Given the same script and a `git show` failure after the file exists (the object is unreadable), When it runs, Then it exits 2.

**AC4:** Given a base file that is a plain file, When the script runs, Then it exits 0 and standard output equals the file's bytes exactly, including a byte order mark and bytes that are not valid UTF-8; and `readBaseFile` returns `{ outcome: 'bytes', bytes }` with a Buffer.

**AC5:** Given a base path that is a folder, and given a base path that is a submodule, When the script runs, Then it exits 3, prints nothing on standard output, and `readBaseFile` returns `{ outcome: 'not-a-file' }`.

**AC6:** Given a base file of 2 MB, When the script runs, Then it exits 4, prints nothing on standard output, and `readBaseFile` returns `{ outcome: 'too-large' }`; and Given a base file of exactly 1048576 bytes, Then it is read as bytes.

**AC7:** Given the unwired `readBaseBranchFile`, When it is called, Then it throws exactly `Adapter not wired: readBaseBranchFile. Call setReadBaseBranchFile() with a real implementation before use.`

**AC8:** Given `bin/skills` run inside a copy of the install that is a temporary git repository with different rule files on two branches, When the wired reader is called for each branch, Then it returns that branch's own file bytes (two different results from two refs).

**AC9:** Given the one implementation, When the source is read, Then the git calls appear once (in `read-base-rules.js`) and `base-rules-reader.js` calls that function rather than repeating them.

## Out of Scope

- Judging the bytes, the decision table, the report lines and the exit code of the validator (gac-s10c3b).
- Editing `.github/workflows/assurance-gate.yml`; making CI blocking; fork pull requests; any override flag.
- Reading the head or checked-out file (gac-s10c1b, merged).

## NFRs

- **Performance:** Up to four short `git` calls; well under 1 second.
- **Security:** No network call; the script prints only the bytes it was asked for, and nothing on any failure.
- **Accessibility:** Not applicable.
- **Audit:** Not applicable: reading only.

## Complexity Rating

**Rating:** 2
**Reason:** One small script with five outcomes, one injectable and its wiring test over a real temporary git repository.
**Scope stability:** Stable

## Review findings answered

Run 6 (`review/gac-s10c3-review-6.md`) and the owner decisions C1 to C4 (2026-12-19): 6-M1 (two undefined contracts, one implementation): the reader bullet and AC9. 6-M2 (output limit, bytes not text, folders and submodules): the git calls, AC4 to AC6 (C3: a file over 1 MB is later judged malformed, in gac-s10c3b). 6-L5 (stderr line): permitted. 6-L6 (upstream list): corrected. 6-M9 (size): the split.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
