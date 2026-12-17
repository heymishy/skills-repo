# Review Report: Judge a pull request by its base branch's rule file in continuous integration, with a repair path — Run 3

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c3.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A
**Outcome:** FAIL (two HIGH)

## Review diff against runs 1 and 2

| Earlier finding | Status in run 3 |
|---|---|
| 1-H2 surfaces disagree, CI named | Resolved in text (table and AC1 to AC11) but see 3-H1: the CI result does not block anything. |
| 2-H1 deadlock on a malformed base file | Resolved in the decision table (malformed base and valid head judge by head; ref unavailable is a re-run state). The recovery is correct on paper; what it recovers is not enforced (3-H1). |
| 2-M1 `checkHGates` signature, `bin/skills` | Resolved (third optional parameter, AC13 to AC15). Verified: `bin/skills` line 24 calls `checkHGates(storySlug, repoRoot)`; the signature is `checkHGates(storySlug, repoRoot)` at `governance-package.js` line 236. |
| 2-L3 `GITHUB_BASE_REF` unset on push | Resolved (AC8 to AC10). But see 3-L1: the workflow runs on `pull_request` only. |
| 2-M2 check-list touchpoint | Resolved (AC17). |

## HIGH findings — must resolve before /test-plan

- **[3-H1]** E — The CI path can neither enforce nor reach the organisation's rules as the story assumes. Three verified facts. (1) `.github/workflows/assurance-gate.yml` runs the H-gate step (`node bin/skills validate --story <slug> --ci`, line 180) with `continue-on-error: true` (line 161), so a non-zero exit does not fail the job. (2) `checkHGates` returns exit 0 immediately with `SKIP — dorStatus is signed-off` for any story whose `dorStatus` is `signed-off` (`governance-package.js`, the first block of the function), and a story is signed off before its pull request is opened, so for the normal pull request the check never reaches `validate` and no rule file is read. (3) The story forbids editing the workflow (Architecture Constraints "No new workflow", AC16 "has not edited it"). Scenario: a pull request edits `governance/tenant-rules.json` to weaken it, or a story fails the organisation's raised Given/When/Then minimum; the H-gate step either skips (signed-off) or fails with `continue-on-error`, and the pull request stays green. The whole story's promise ("a pull request cannot weaken the rules it is judged by") and its fail-closed table are unenforced. The Tier 3 metric is not at risk (floors are the platform's) but Metric 2 and the owner decision ("the CI gate judges the file on the base branch") are not delivered.
  Fix: decide what CI really enforces. Either (a) edit the workflow in this story (remove `continue-on-error` for this step, add a workflow assertion AC, and delete AC16), and decide how `dorStatus: signed-off` interacts (a signed-off story must be re-judged by the base file, or the skip is documented as the reason CI cannot enforce organisation minimums), or (b) state in the story, the user story and decisions.md that CI is advisory for organisation rules, and reduce the claim. Also see the existing `scripts/read-base-flag.js` (gic-s1), which already reads a file from `origin/$GITHUB_BASE_REF` with `git show`, distinguishes an absent file from an unresolvable ref (exit 2) and refuses to guess; reuse its contract and name it, rather than writing a third reader.
- **[3-H2]** C — AC1 uses a scenario gac-s10a rejects. "a pull request whose base file raises the Given/When/Then minimum to 4 ... a story with 3 Given/When/Then clauses still fails check H2". A file that raises only the Given/When/Then minimum is rejected for that setting (the Given/When/Then minimum may not exceed the effective acceptance criteria minimum, gac-s10a AC9); and if the base also raises the criteria minimum to 4, a story needs 4 or more criteria to reach the Given/When/Then message. State the base file (both 4) and the fixture story (4 criteria, 3 in Given/When/Then form). Same defect as gac-s10c1 3-H1; AC3, AC4 ("a story that meets the head's settings") need the same fixture.

## MEDIUM findings — resolve or acknowledge in /decisions

- **[3-M1]** C — AC12 is not objectively testable. "Given plausible environment variables or flags (for example `SKIP_RULE_FILE=1`), When `checkHGates` runs, Then none changes which file is judged". The set is unbounded. Replace with: the only inputs that choose the file are `GITHUB_BASE_REF` and the injected reader; a test sets a named list of variables (`SKIP_RULE_FILE`, `CI`, `GITHUB_EVENT_NAME`, `GITHUB_HEAD_REF`) and asserts the verdict is unchanged.
- **[3-M2]** E — The repair rule lets one pull request both repair and weaken. When the base file is malformed and the head file is valid, any valid head is accepted, including one that drops every stricter rule that the base file used to hold. Owner approved this (decisions.md), but the story should record that the repair pull request is judged only by itself and that reviewers must read the diff of the file, and the job output (AC11) should print the rejected-settings list from the head so the difference is visible.
- **[3-M3]** C — The ref comparison is only for pull requests whose base is the default branch in the web's terms. The web reads the default branch; CI reads `origin/<GITHUB_BASE_REF>`. For a pull request into a release branch the two differ. Say so in the story (the "version judged" statement) so a person comparing hashes expects it.
- **[3-M4]** C — AC14 and AC15 need a defined way to tell "absent", "malformed" and "ref unavailable" apart from git's output. Specify: `git rev-parse --verify origin/<base>^{commit}` failing is `ref-unavailable`; `git cat-file -e <ref>:<path>` failing is `absent`; `git show` failing after that is `ref-unavailable`. As written a git error and a missing file can look alike.
- **[3-M5]** Sizing — 17 acceptance criteria: one decision table (AC1 to AC10 and AC13), a git adapter with its wiring test (AC14, AC15), output and workflow checks (AC11, AC16, AC17). After 3-H1 is fixed and the workflow edit is included, split into `gac-s10c3a` (judging logic and table, AC1 to AC10 and AC13, 11 ACs, injectable reader) and `gac-s10c3b` (real git reader, wiring, output, workflow change, check-list: AC11, AC14 to AC17 plus the workflow ACs, about 7). If the owner chooses option (b) in 3-H1 (advisory only) the story is small enough to keep whole at about 15 after merging AC8, AC9 and AC10 into one table-driven AC.

## LOW findings — note for retrospective

- **[3-L1]** D — AC8 to AC10 describe a push to the default branch, but `assurance-gate.yml` triggers only on `pull_request`, so `GITHUB_BASE_REF` is always set in CI and the checked-out cases only occur when someone runs the command locally. Say that, so AC8 to AC10 are labelled local runs.
- **[3-L2]** C — AC3 is a pure consequence of AC1's rule (the head is ignored); merge them as one outcome.
- **[3-L3]** D — The story says the version judged is printed, but not the line format; give one sentence so AC11 can be exact.
- **[3-L4]** D — A fork pull request: the workflow checks out `github.head_ref` and cannot run for forks; nothing to do, note it as out of scope.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 2 | FAIL (3-H1: the story's own constraint forbids the edit it needs; the claim in the user story exceeds what CI does) |
| AC quality | 2 | FAIL (3-H2 impossible scenario; 3-M1 untestable AC12) |
| Completeness | 3 | PASS at the threshold |

Category E: ADR-013 respected; injectable adapter rule (D37) all four parts present. Category F, G, H: N/A.

## Readiness for /test-plan

Not ready. 3-H1 is a decision for the owner before any test plan.

## Summary

2 HIGH, 5 MEDIUM, 4 LOW.
**Outcome:** FAIL — two criteria score 2.
