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
- **One implementation of the git calls, in `src/enforcement/base-rules-reader.js` (review 6-M1, 7-M5).** The module exports `readBaseFile(ref, path, cwd, run)` returning one of `{ outcome: 'bytes', bytes }` (a Buffer, never a decoded string, so the hash is the hash of the bytes), `{ outcome: 'absent' }`, `{ outcome: 'ref-unavailable' }`, `{ outcome: 'not-a-file' }` or `{ outcome: 'too-large' }`. The optional fourth argument `run(args, cwd)` defaults to a `spawnSync('git', ...)` wrapper returning `{ status, stdout }`; it exists so a test can make exactly one git call fail and is not wired in `bin/skills`. `scripts/read-base-rules.js` is a thin command line that requires the module and maps the outcome to exit codes in the style of `scripts/read-base-flag.js` (gic-s1, the gate integrity check story 1, which uses exit codes 0 and 2 only): `bytes` exits 0 with the bytes unchanged on standard output; `absent` exits 1; `ref-unavailable` exits 2; `not-a-file` exits 3; `too-large` exits 4; each of the last four prints nothing on standard output (one line on standard error is permitted). Exits 1, 3 and 4 are new to this script and nothing outside this story reads them yet. Any fault inside the command line exits 2, never 1, so a crash cannot be read as `absent`. Command line: `node scripts/read-base-rules.js --ref <ref> [--file <path>]`; `--file` defaults to `governance/tenant-rules.json`; a missing `--ref` is a usage error that exits 2 with one line on standard error (there is no default ref, so a local run cannot read the wrong branch by accident); `main` writes the Buffer with `process.stdout.write(bytes)` and adds no newline. No production module requires anything from `scripts/` (the runtime image does not hold it). The git calls, in order: (1) `git rev-parse --verify --quiet <ref>^{commit}` failing is `ref-unavailable`; (2) `git ls-tree -z --full-tree <ref> -- <path>` (`--full-tree` makes the path relative to the repository root, as `cat-file` and `show` already are, so a run from a sub-folder cannot return an empty answer read as `absent`; every git call runs with `cwd` set to the repository root the reader was given: the install directory (`path.resolve(__dirname, '..')`, the same root `bin/skills` uses) for the wired reader, and the current directory only for the command line when `--file` and `--ref` are run by hand) exiting non-zero is `ref-unavailable`, and empty output is `absent`; otherwise the first field of the entry is its mode: `100644` or `100755` continues, any other mode (`040000` a folder, `160000` a submodule, `120000` a link) is `not-a-file` (a path named without a trailing slash makes `ls-tree` list the entry itself; `git cat-file -e` is not used because it fails for a submodule and would report it as absent); (3) `git cat-file -s <ref>:<path>` above 1048576 is `too-large` (the interpreter itself judges any file over 10240 bytes malformed, so only files above 1 MB need the separate outcome, because the output limit of the git call would otherwise turn them into a false "re-run this job"), and failing is `ref-unavailable`; (4) `git show <ref>:<path>` failing is `ref-unavailable`. Output is read as bytes with a limit above the largest size allowed.
- **The injectable (D37, the injectable adapter rule).** `readBaseBranchFile(ref, path)` and `setReadBaseBranchFile(fn)` live in the same module. The unwired default throws `Adapter not wired: readBaseBranchFile. Call setReadBaseBranchFile() with a real implementation before use.` The wiring is `wireBaseRulesReader(repoRoot)`, exported from the module, which calls `setReadBaseBranchFile((ref, p) => readBaseFile(ref, p, repoRoot))`; `bin/skills` calls it in one line inside the `validate --story <slug> --ci` branch, before the report is built (gac-s10c3b). The wiring is its own task, separate from the module task, and the wiring test asserts behaviour: it runs a child `node -e` inside the temporary install that calls `wireBaseRulesReader(<install dir>)` and then `readBaseBranchFile` for each of two refs and prints both results; a companion source read that `bin/skills` contains the call is the weaker check.
- **Which ref.** `GITHUB_BASE_REF` is set in this workflow (it triggers only on `pull_request`; fork pull requests are out of scope); the ref is `origin/<GITHUB_BASE_REF>`, built by the report (gac-s10c3b), so a pull request into a release branch is read against that branch. The cases without it are local runs and are the report's concern (gac-s10c3b).
- **Test repository.** `bin/skills` fixes `repoRoot` to its own install directory (`path.resolve(__dirname, '..')`), so the wiring test copies the install (`bin`, `src/enforcement`, `scripts`, `governance`) into a temporary directory, makes it a git repository with two branches that hold different rule files, and runs there, exactly as the gac-s10c1b test does (`scripts/read-base-rules.js` and `src/enforcement/base-rules-reader.js` are in the copied set). The temporary repository sets `core.autocrlf` to `false` so the bytes compared are the bytes committed, and a submodule entry is created without network access with `git update-index --add --cacheinfo 160000,<commit>,<path>`. Tests that read committed files tolerate CRLF checkouts.
- **Touchpoints.** `src/enforcement/base-rules-reader.js` (new), `scripts/read-base-rules.js` (new, thin), `bin/skills` (the one wiring line), `tests/check-gac-s10c3a-base-rules-reader.js` (new). `governance/check-list.json` cites no line of these files, so no cited line moves; `node scripts/check-gate-list.js` is run unchanged. The workflow file is not edited.
- Security: no network call; no file text is printed by this story. Product constraints 2 and 5.

## Dependencies

- **Upstream:** gac-s10b1a (merged; the one-reader wording of `not-a-file`); nothing else
- **Downstream:** gac-s10c3b, gac-s11

## Acceptance Criteria

**AC1:** Given `scripts/read-base-rules.js --ref <ref>` and a ref that cannot be resolved, When it runs, Then it exits 2 and prints nothing on standard output; and Given no `--ref`, Then it exits 2 with one line on standard error.

**AC2:** Given the same script and a base branch without the file, When it runs, Then it exits 1 and prints nothing on standard output; and Given a fault inside the script (for example `git` cannot be started), Then it exits 2 and not 1.

**AC3:** Given `readBaseFile` with a `run` that fails only the `git show` call (and, in a second case, only the size call), When it runs, Then it returns `{ outcome: 'ref-unavailable' }`; and the script exits 2 for the same outcome (also tested by a real repository whose blob object file is removed, which fails at the size call).

**AC4:** Given a base file that is a plain file (and the script run from a sub-folder of the repository), When the script runs, Then it exits 0 and standard output equals the file's bytes exactly with no added newline, including a byte order mark and bytes that are not valid UTF-8; and `readBaseFile` returns `{ outcome: 'bytes', bytes }` with a Buffer.

**AC5:** Given a base path that is a folder, a submodule entry or a symbolic link, When the script runs, Then it exits 3, prints nothing on standard output and `readBaseFile` returns `{ outcome: 'not-a-file' }`.

**AC6:** Given a base file of 2 MB, When the script runs, Then it exits 4, prints nothing on standard output, and `readBaseFile` returns `{ outcome: 'too-large' }`; and Given a base file of exactly 1048576 bytes, Then it is read as bytes.

**AC7:** Given the unwired `readBaseBranchFile`, When it is called, Then it throws exactly `Adapter not wired: readBaseBranchFile. Call setReadBaseBranchFile() with a real implementation before use.`

**AC8:** Given a copy of the install that is a temporary git repository with different rule files on two branches, When a child process calls `wireBaseRulesReader(<install dir>)` and then `readBaseBranchFile` for each branch, Then it returns that branch's own file bytes (two different results from two refs); and `bin/skills` contains the one wiring call.

**AC9:** Given the one implementation, When the source is read, Then the git calls (the text `ls-tree` appears in no other file under `scripts/` or `src/enforcement/`) appear once, in `src/enforcement/base-rules-reader.js`, and `scripts/read-base-rules.js` calls `readBaseFile` and holds none of the git words rather than repeating them.

## Out of Scope

- Judging the bytes, the decision table, the report lines and the exit code of the validator (gac-s10c3b).
- Editing `.github/workflows/assurance-gate.yml`; making CI blocking; fork pull requests; any override flag.
- Reading the head or checked-out file (gac-s10c1b, merged).

## NFRs

- **Performance:** Four short `git` calls (rev-parse, ls-tree, cat-file -s, show); well under 1 second.
- **Security:** No network call; the script prints only the bytes it was asked for, and nothing on any failure.
- **Accessibility:** Not applicable.
- **Audit:** Not applicable: reading only.

## Complexity Rating

**Rating:** 2
**Reason:** One small script with five outcomes, one injectable and its wiring test over a real temporary git repository.
**Scope stability:** Stable

## Review findings answered

Run 6 (`review/gac-s10c3-review-6.md`) and the owner decisions C1 to C4 (2026-12-19): 6-M1 (two undefined contracts, one implementation): the reader bullet and AC9. Run 8 (`review/gac-s10c3a-review-8.md`): 8-M1 (`ls-tree` path is relative to the working directory): `--full-tree` and the AC4 clause; 8-L1 to 8-L5 are noted for the build (the wiring call sits inside gac-s10c3b's `try`/`catch`; a `--ref` starting with a dash is refused as a usage error exiting 2; non-numeric size output is `ref-unavailable`).
Run 7 (`review/gac-s10c3a-review-7.md`): 7-H1 (a submodule is reported absent by `cat-file -e`): the `ls-tree` classification and AC5. 7-M1 (exit codes, a crash read as absent): the exit code text and AC2. 7-M2 (arguments, no newline): the command line text, AC1 and AC4. 7-M3 (AC3 not producible): the `run` seam and AC3. 7-M4 (no observable wiring seam): `wireBaseRulesReader` and AC8. 7-M5 (layering and the runtime image): the module holds the implementation. 6-M2 (output limit, bytes not text, folders and submodules): the git calls, AC4 to AC6 (C3: a file over 1 MB is later judged malformed, in gac-s10c3b). 6-L5 (stderr line): permitted. 6-L6 (upstream list): corrected. 6-M9 (size): the split.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
