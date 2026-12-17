## Story: Judge a pull request by its base branch's rule file in continuous integration, with a repair path

**Story ID:** gac-s10c3
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]

## User Story

As a **sceptical lead engineer**,
I want to **have the continuous integration (CI) assurance gate judge a pull request by the rule file on the branch it merges into, and still be able to repair a broken file by pull request**,
So that **a pull request cannot weaken the rules it is judged by, and a typo in the file cannot lock every pull request out for good**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It makes the organisation's file bind the CI gate, with the version judged stated and printed, and closes the bypass of editing the file in the same pull request.

## Architecture Constraints

- **Owner decisions (decisions.md, 2026-12-18).** The CI gate judges the file on the base branch of the pull request. When the base file is malformed, the gate judges by the head file if and only if the head file is valid (a malformed base holds no valid rules, so a valid head cannot weaken anything); a malformed head fails. "Base ref unavailable" is a separate re-run state, not a malformed file. No override is added that lets a stage pass under weaker rules; the recovery path is stated and tested instead.
- ADR-013 (architecture decision record 13): the text is interpreted only by `interpretTenantRules` (gac-s10a), read through the settings parameter of `validate` (`validate(artefactPath, gateName, repoRoot, context, settings)`); `context` is not used for settings.
- **The entry point.** `checkHGates(storySlug, repoRoot)` in `src/enforcement/governance-package.js` (the `validate` call at about line 293) gains a third, optional parameter `readBaseBranchFile`. `bin/skills` (`skills validate --story <slug> --ci`, about lines 22 to 24) passes the real reader. Callers that pass nothing behave as before this story (a pull-request-less judgement by the checked-out file).
- **Which file is judged, by situation.** `GITHUB_BASE_REF` set (a pull request): the base file is read with `git show origin/<GITHUB_BASE_REF>:governance/tenant-rules.json` behind the injectable `readBaseBranchFile(ref, path)`, which returns `text`, `absent` or `ref-unavailable`.

| Base branch file | Head (checked-out) file | Result |
|---|---|---|
| valid | any | judged by the base file; the head file is ignored |
| absent | any | platform values; a rule file added by the pull request is not applied until it is merged |
| malformed | valid | judged by the head file (the repair pull request) |
| malformed | malformed or absent | fails, the message names both states |
| ref unavailable | any | fails with a message saying to re-run the job; this is not reported as a malformed file |

  No `GITHUB_BASE_REF` (a push to the default branch): the checked-out file is judged (valid applies; absent means the platform values; malformed fails).
- **What is judged.** CI runs only the definition-of-ready checks (H1 to H9) through `checkHGates`; `definition-complete` is judged nowhere in CI (gac-s10c1 states this). The organisation's acceptance criteria and Given/When/Then minimums apply to check H2.
- **Printing the version judged.** The job output states which version was judged (`base`, `head` or `checked-out`) and the hash from gac-s10a, so two runs can be compared with the web's recorded hash.
- **No new workflow.** `.github/workflows/assurance-gate.yml` already checks out `github.head_ref` with `fetch-depth: 0`, so `origin/<base>` exists. This story sets nothing new in the workflow and edits no workflow file.
- **Injectable adapter rule (CLAUDE.md D37).** `readBaseBranchFile` is an injectable adapter: its unwired default throws `Adapter not wired: readBaseBranchFile. Call setReadBaseBranchFile() with a real implementation before use.`; an explicit acceptance criterion requires `bin/skills` to wire the real implementation; the implementation plan names the wiring as its own task; and the wiring test asserts behaviour with a real temporary git repository holding two branches with different files.
- **Touchpoints named.** `src/enforcement/governance-package.js`, `bin/skills`, a new reader module under `src/enforcement/`; `governance/check-list.json` (the entries citing `governance-package.js` and `bin/skills`, and the notes that describe the CI enforcement of the definition-of-ready checks, which today say `enforced: false` for some checks and no organisation values) and the tests that run `node scripts/check-gate-list.js`.
- Product constraints 2 (floors cannot be weakened) and 5 (files versioned and hashed).

## Dependencies

- **Upstream:** gac-s10a and gac-s10b1 (the shared function and the isolation rules). It is independent of gac-s10c1 and gac-s10c2 except for the shared settings parameter of `validate`.
- **Downstream:** gac-s11

## Acceptance Criteria

**AC1:** Given a pull request whose base file raises the Given/When/Then minimum to 4 and whose head file removes the raise, When `checkHGates` runs with the injected reader, Then a story with 3 Given/When/Then clauses still fails check H2, judged by the base file.

**AC2:** Given a base branch with no rule file and a pull request that adds a raise, When `checkHGates` runs, Then the raise is not applied and the platform values judge the story.

**AC3:** Given a valid base file and a head file that raises further, When `checkHGates` runs, Then the head's further raise is not applied.

**AC4:** Given a malformed base file and a valid head file (the repair pull request), When `checkHGates` runs, Then it judges by the head file and passes a story that meets the head's settings.

**AC5:** Given a malformed base file and a malformed head file, When `checkHGates` runs, Then it fails and the message names both as malformed with the gac-s10a reasons.

**AC6:** Given a malformed base file and no head file, When `checkHGates` runs, Then it fails and the message says the base file is malformed and the head has none.

**AC7:** Given the base ref cannot be read (`ref-unavailable`), When `checkHGates` runs, Then it fails with a message that says to re-run the job and does not say the file is malformed.

**AC8:** Given no `GITHUB_BASE_REF` and a valid checked-out file, When `checkHGates` runs, Then the checked-out file's settings apply.

**AC9:** Given no `GITHUB_BASE_REF` and a malformed checked-out file, When `checkHGates` runs, Then it fails closed.

**AC10:** Given no `GITHUB_BASE_REF` and no file, When `checkHGates` runs, Then the platform values apply.

**AC11:** Given any run, When the job output is read, Then it states the version judged (`base`, `head` or `checked-out`) and the hash of that file, or that none was found.

**AC12:** Given plausible environment variables or flags (for example `SKIP_RULE_FILE=1`), When `checkHGates` runs, Then none changes which file is judged or lets a failing story pass.

**AC13:** Given `checkHGates` called with no third argument, When it runs, Then it behaves as before this story for callers with no pull request context.

**AC14:** Given `skills validate --story <slug> --ci`, When it runs in a temporary git repository with a base branch and a head branch holding different rule files, Then the real reader returns the base branch's file and the verdict follows it.

**AC15:** Given the unwired `readBaseBranchFile`, When it is called, Then it throws the stated message; and Given `bin/skills` starts, Then it wires the real reader.

**AC16:** Given `assurance-gate.yml`, When a test reads it, Then it still checks out `github.head_ref` with `fetch-depth: 0` and this story has not edited it.

**AC17:** Given the edits to `governance-package.js` and `bin/skills`, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with `governance/check-list.json` updated, including its CI notes.

## Out of Scope

- The web and command line thresholds (gac-s10c1) and web modes (gac-s10c2); the settings view (gac-s10c4).
- Protecting the rule file with a code owners rule or a required review; a repository setting for the organisation.
- Judging `definition-complete` in CI.
- Any override or bypass flag.

## NFRs

- **Performance:** One `git show` adds well under 1 second to the gate.
- **Security:** No network call; the file text is only interpreted by the shared function; no raw file text in the job log, only the hash and the reason.
- **Accessibility:** Not applicable: job output only.
- **Audit:** The job output names the version judged and its hash.

## Complexity Rating

**Rating:** 3
**Reason:** A decision table of base and head states, a new injectable adapter that touches git, and a CI path that must never lock the organisation out nor let a pull request weaken its own rules.
**Scope stability:** Unstable

## Review findings answered

Run 1 (`review/gac-s10c-review-1.md`): 1-H2 (surfaces disagree, CI named): the table and AC1 to AC11. Run 2 (`review/gac-s10c-review-2.md`): 2-H1 (deadlock on a malformed base file): the repair rule, AC4 to AC6, and the separate re-run state, AC7. 2-M1 (`checkHGates` signature and `bin/skills`): "The entry point", AC13 to AC15. 2-M2 (check-list touchpoint, CI notes): AC17. 2-L3 (`GITHUB_BASE_REF` unset on push, workflow sets nothing new): AC8 to AC10, AC16. 2-L4 (which version was judged): AC11. 2-M10 (size): the split. Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
