# Review Report: gac-s10c3a (read the rule file from the base branch for the continuous integration report) — Run 8

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c3a.md`
**Date:** 2026-12-19
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey, skills or journeys route test file in scope)
**Numbering:** run 8 for this story. Its predecessor is `review/gac-s10c3a-review-7.md` (1 HIGH, 5 MEDIUM, 6 LOW); the story has since been edited to resolve those findings.
**Method:** every run 7 HIGH and MEDIUM finding was re-read against the edited story text; claims were checked against this worktree (`bin/skills`, `scripts/read-base-flag.js`, `Dockerfile`, `tests/check-gac-s10c1b-cli-thresholds.js`, `src/enforcement/`), against the sibling story `stories/gac-s10c3b.md` and against `reference/gac-s10-group2-owner-confirmations.md` (C1, C3) and `CLAUDE.md` (injectable adapter rule D37). The `git ls-tree` behaviours were run in a scratch repository outside the worktree.
**Outcome:** PASS (0 HIGH, 1 MEDIUM, 5 LOW). The one MEDIUM is a fail-open edge in the new `ls-tree` call (a run from a sub-folder reports `absent`); the fix is one flag and one sentence.

## Run 7 findings: verification

| Run 7 finding | Status | Evidence in the edited story |
|---|---|---|
| 7-H1 submodule reported absent | Resolved | Reader bullet: "(2) `git ls-tree -z <ref> -- <path>` exiting non-zero is `ref-unavailable`, and empty output is `absent`; otherwise the first field of the entry is its mode: `100644` or `100755` continues, any other mode (`040000` a folder, `160000` a submodule, `120000` a link) is `not-a-file` ... `git cat-file -e` is not used because it fails for a submodule and would report it as absent". AC5: "Given a base path that is a folder, a submodule entry or a symbolic link, ... Then it exits 3, prints nothing on standard output and `readBaseFile` returns `{ outcome: 'not-a-file' }`." Re-verified in a scratch repository: a plain file prints `100644 blob`, a submodule path prints `160000 commit`, a folder named without a trailing slash prints one `040000 tree` entry, a missing path prints nothing, a bad ref exits 128. The submodule is created by `git update-index --add --cacheinfo 160000,<commit>,<path>` as stated (worked offline). The four-call count in the performance NFR ("Four short `git` calls (rev-parse, ls-tree, cat-file -s, show)") matches the sequence. |
| 7-M1 exit codes | Resolved | "in the style of `scripts/read-base-flag.js` (gic-s1, ... which uses exit codes 0 and 2 only): `bytes` exits 0 ...; `absent` exits 1; `ref-unavailable` exits 2; `not-a-file` exits 3; `too-large` exits 4 ... Exits 1, 3 and 4 are new to this script and nothing outside this story reads them yet. Any fault inside the command line exits 2, never 1". Matches `read-base-flag.js` (only 0 and 2, confirmed). AC2 adds the fault case. See 8-L2 for how the fault case is tested. |
| 7-M2 command line arguments, no newline | Resolved | "Command line: `node scripts/read-base-rules.js --ref <ref> [--file <path>]`; `--file` defaults to `governance/tenant-rules.json`; a missing `--ref` is a usage error that exits 2 with one line on standard error ...; `main` writes the Buffer with `process.stdout.write(bytes)` and adds no newline." AC1 and AC4 test both. |
| 7-M3 AC3 not producible | Resolved | The optional fourth argument `run(args, cwd)` "defaults to a `spawnSync('git', ...)` wrapper returning `{ status, stdout }`; it exists so a test can make exactly one git call fail and is not wired in `bin/skills`." AC3 now fails only the `git show` call, then only the size call, and adds the real removed-blob case (which fails at the size call, since `ls-tree` reads only the tree object). |
| 7-M4 wiring has no observable seam | Resolved | "`wireBaseRulesReader(repoRoot)`, exported from the module, which calls `setReadBaseBranchFile((ref, p) => readBaseFile(ref, p, repoRoot))`; `bin/skills` calls it in one line inside the `validate --story <slug> --ci` branch, before the report is built"; AC8 runs a child `node -e` in the temporary install and requires two different results for two refs, with the source read kept as the weaker companion. This satisfies D37 point 4 (behavioural, differentiating assertion) and point 3 (wiring named as a separate task). The `validate --story <slug> --ci` branch exists at the top of `bin/skills` as the story and gac-s10c3b describe. |
| 7-M5 layering and the runtime image | Resolved | "One implementation of the git calls, in `src/enforcement/base-rules-reader.js` ... `scripts/read-base-rules.js` is a thin command line that requires the module ... No production module requires anything from `scripts/` (the runtime image does not hold it)." Verified: the `Dockerfile` copies `src/` and not `scripts/`; gac-s10c3b passes `readBaseBranchFile` as a third parameter to `reportOrganisationRules` in `governance-package.js`, so `governance-package.js` does not need to require the reader at load. AC9 matches the new direction. |
| 7-L1 symbolic link | Resolved | Mode `120000` is `not-a-file`, in AC5. |
| 7-L2 CRLF in the temporary repository | Resolved | "The temporary repository sets `core.autocrlf` to `false` so the bytes compared are the bytes committed". |
| 7-L3 "the ref is returned" | Resolved | "built by the report (gac-s10c3b), so a pull request into a release branch is read against that branch". |
| 7-L4 abbreviations | Mostly resolved | `gic-s1 (gate integrity check story 1)`, `D37 (the injectable adapter rule)`, ADR-013 are expanded. A bare "1 MB" remains (see 8-L5). |
| 7-L5 AC9 assertable | Not applied | AC9 still reads "the git calls appear once"; see 8-L4. |
| 7-L6 reader bullet is one long paragraph | Not applied | The bullet is now longer (about 3,000 characters); see 8-L4. |

## HIGH findings — must resolve before /test-plan

None.

## MEDIUM findings — resolve or acknowledge in /decisions

- **[8-M1]** C, E — The `git ls-tree` call resolves its path relative to the current working directory, while `git cat-file`/`git show <ref>:<path>` resolve from the repository root. Run from a sub-folder, `ls-tree` finds nothing and the story classifies the file as `absent` (exit 1), the fail-open direction run 7 was trying to close. Verified in a scratch repository: `git ls-tree HEAD -- governance/tenant-rules.json` printed the entry from the root and printed nothing from a sub-folder; adding `--full-tree` printed the entry from both. The story never says what `cwd` the script passes to `readBaseFile` (the wiring passes `repoRoot`, which is the root; the command line has no stated `cwd`), so a local run in a sub-folder, or a caller that passes a sub-folder, gets `absent` for a file that exists, and gac-s10c3b would report "no rule file, platform values" while the base branch holds rules.
  Fix: in the reader bullet, replace "`git ls-tree -z <ref> -- <path>`" with "`git ls-tree -z --full-tree <ref> -- <path>`" and add after the sentence about a folder: "`--full-tree` makes the path relative to the repository root, as `<ref>:<path>` is, so the result does not depend on the directory the script runs in; the command line passes `process.cwd()` as `cwd` and git finds the repository from there." Add to AC4 (or a new AC4b): "and Given the script is run from a sub-folder of the repository, Then the result for the same ref and path is the same as from the root."

## LOW findings — note for retrospective

- **[8-L1]** C — The wiring line position relative to gac-s10c3b's fault handling. gac-s10c3b (C4, AC10) wraps the report in `try`/`catch` so a fault never changes the exit code. This story says the wiring call goes "before the report is built" but not inside that `try`. The call does no git work, so it cannot fault in practice; still, say it so the two stories agree. Add to the wiring sentence: "inside the `try` that gac-s10c3b wraps around the report, so a fault in the wiring is the single `ADVISORY` line and not a changed exit code".
- **[8-L2]** C — AC2's fault example ("`git` cannot be started") exits 2 through the first call (a null `status` is not 0, so `rev-parse` fails and the outcome is `ref-unavailable`), so it passes even with no top-level fault handling in `main`. The promise "any fault inside the command line exits 2, never 1" needs a case that reaches `main` itself: add "and when `readBaseFile` throws (the test makes the module throw through an environment variable honoured only when `NODE_ENV` is `test`, or requires `main` and passes a throwing reader), the script exits 2". Also state that the `run` wrapper treats a null `status` (process not started) as a failure of that call.
- **[8-L3]** C — Option injection: `--ref` and `--file` are passed to git as arguments. `rev-parse` has no `--` guard, so a ref beginning with `-` is read as an option. The ref comes from `GITHUB_BASE_REF` via gac-s10c3b, which prefixes `origin/`, so exposure is small. Add "a `--ref` beginning with `-` is a usage error (exit 2)". Also treat a non-numeric `cat-file -s` output as `ref-unavailable` rather than comparing `NaN` with the limit (which would let a garbled size fall through to `git show`).
- **[8-L4]** D — Carried from 7-L5 and 7-L6. AC9 is a source reading that is not yet assertable: replace with "the text `cat-file` appears in exactly one file under `scripts/` and `src/enforcement/`, and that file is `src/enforcement/base-rules-reader.js`". The reader bullet is a single paragraph of about 3,000 characters; a table of outcome, exit code and git condition would be easier to test against (the prose standard of no hard wrapping is met). The closing line "Answered rather than fixed: none" is accurate for the run 7 HIGH and MEDIUM findings but does not mention 7-L4, 7-L5 and 7-L6; either list them as noted or apply them.
- **[8-L5]** D — "above 1 MB" in the reader bullet is a bare unit; expand on first use as "1 MB (1048576 bytes)". The test that removes a loose blob object must clear the read-only attribute first on Windows (git writes object files read-only); say so in the verification notes so the test does not fail for the wrong reason.

## Checks that passed

- **Boundaries with gac-s10c3b:** `too-large` is judged malformed there with the reason `the file is over 1 MB and cannot be read` (C3 in `reference/gac-s10-group2-owner-confirmations.md`: accepted); `reportOrganisationRules(storySlug, repoRoot, readBaseBranchFile)` takes the reader as a third parameter, matching this story's wiring; gac-s10c3b's test install copies `scripts` including `scripts/read-base-rules.js`, matching this story's touchpoints. Upstream and downstream lists are consistent (gac-s10c3b and gac-s11 downstream).
- **Owner decisions:** C1 (the split) is the story's own basis and the scope matches the recommendation (script, injectable reader, wiring, large-file case); C3 is honoured. No decision was changed by the edits.
- **ADR-013 and D37:** the story reads bytes and interprets nothing; the stub throws the exact message (AC7); the wiring is a separate task with a behavioural test (AC8).
- **New-module artefact-first rule:** `src/enforcement/base-rules-reader.js` and `scripts/read-base-rules.js` are covered by this story chain.
- **No collision with the injectable pattern in `src/enforcement/`:** other modules there (`cli-adapter.js`, `cli-advance.js`, `cli-init.js`) already use `child_process`, so a git-spawning module in that folder is not a new dependency class.
- **Test install:** `tests/check-gac-s10c1b-cli-thresholds.js` copies `bin`, `src/enforcement`, `src/sync`, `governance`; the story's addition of `scripts` is correct and `src/sync` is not needed.
- **Public repository wording:** no private organisation, repository, credential or customer is named; no network call; no real-GitHub smoke step needed.
- **Prose standard:** paragraphs are single lines; no hard wrapping.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 3 | PASS (8-M1 adds a sub-folder case; 8-L2 and 8-L4 sharpen AC2 and AC9) |
| Completeness | 4 | PASS (8-L4 and 8-L5 are wording) |

Category E: ADR-013 and the D37 injectable adapter rule are respected; the dependency direction (`scripts/` requires `src/enforcement/`, never the reverse) is now correct. Categories F, G, H: N/A.

## Readiness for /test-plan

Ready once 8-M1 is applied, which is a one-flag change plus one AC sentence and does not need an owner decision (it makes the story match what it already intends: the same answer wherever the script runs). The LOW findings can be applied in the same edit or noted; 8-L2 changes how AC2 is tested and is best applied before the test plan is written. No run 7 HIGH or MEDIUM finding remains open.

## Summary

0 HIGH, 1 MEDIUM, 5 LOW. **Outcome:** PASS.
