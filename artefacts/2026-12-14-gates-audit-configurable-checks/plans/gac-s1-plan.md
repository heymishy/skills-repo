# List every gate and check in one language-neutral file — Implementation Plan

> **For agent execution:** single session, /tdd task by task.

**Goal:** Make every test in the gac-s1 test plan pass, writing the failing tests first, with no scope beyond the tests and ACs (Acceptance Criteria).
**Branch:** `feature/gac-s1`
**Worktree:** `.worktrees/gac-s1`
**Test command:** `node tests/check-gac-s1-check-list.js` (the full suite is not run in this worktree, because it makes real git commits)

---

## File map

```
Create:
  governance/check-list.schema.json   — shape of the list (ADR-003 (architecture decision record 3, schema first))
  governance/check-list.json          — the list itself, plain data
  src/enforcement/check-list.js       — all rules: load, validate, scan sources, verify, coverage (ADR-013 (shared governance package))
  scripts/check-gate-list.js          — thin command line wrapper; exit 0 or 1
  tests/check-gac-s1-check-list.js    — plain Node tests on made-up fixture trees plus the repository
```

Model class for every task: balanced.

## Data shape used by every task

- List: `{ schemaVersion, scopeNote, auditedSkills[], exclusions[], entries[] }`.
- Entry: `id, type, name, kind, stage, origin, source{file,line,text}, enforcement, enforcedBy[{surface,file,line,text}], ci{enforced,workflow,evidence[],note}` plus `key`, `position`, `positionProof`, `codeCheck{covered,extent,file,line,text,note}`, `note` where they apply.
- `type`: gate, gated-stage, rubric-dimension, review-category, hard-block, warning, other-check. `origin`: "found by script" or "entered by hand".
- A reference is good when the named line of the named file contains the quoted text.

## Module interface

```js
module.exports = {
  validateList(list, schema) -> string[],            // schema errors, naming the field
  scanSources(root) -> [{type, key, skill, file, line, text}],
  validatorCovers(root, key) -> boolean,
  checkList(root, list) -> {errors: string[], coverage},
  coverage(root, list) -> {unaudited: string[], complete: boolean},
  runCheck(root) -> {errors, coverage, entries},     // reads governance/check-list.json under root
};
```

Each task: add its tests, run `node tests/check-gac-s1-check-list.js` and see them fail for the missing behaviour, write the minimum code, see them pass, tidy, commit.

---

## Task 1: Schema and entry validation (AC2)

- [ ] Test: four entries each missing `kind`, `stage`, `source` or `enforcement` are each rejected naming the field; `enforcement: "sometimes"` is rejected.
- [ ] Expected red: `Cannot find module '../src/enforcement/check-list'`.
- [ ] Code: `validateList` — a small validator for the schema keywords used (`type`, `required`, `enum`, `properties`, `additionalProperties`, `items`, `$ref` to `definitions`); write `governance/check-list.schema.json`.
- [ ] Commit: `Add the check list schema and validator (gac-s1)`

## Task 2: Find every item in the sources and name a missing one (AC1)

- [ ] Test: fixture with three gates and a list of two exits 1 naming the gate and `.github/governance-gates.yml`; fixture with rubric D1, D2, categories A, B and hard blocks H1, H-X names D2, B and H-X with file and line.
- [ ] Code: `scanSources` — gates from the `gates:` section; stage keys from `gate-map.js`; `###` headings under `## Grading dimensions` in `skills/*/EVAL.md`; `### Category X` headings and `| H... |` table rows in `skills/*/SKILL.md`; fenced code blocks skipped. `checkList` matches each found item to an entry by type, file and line, unless an exclusion names that line. `scripts/check-gate-list.js --root <dir>`.
- [ ] Commit: `Fail when a gate, stage, dimension, category or hard block is not listed (gac-s1)`

## Task 3: Every quoted line is verified; hand entries go stale loudly (AC5)

- [ ] Test: hand entry passes and reads "entered by hand"; after editing the quoted line the check exits 1 naming the entry. An entry claiming "found by script" that the scan does not find fails.
- [ ] Code: verify `source` (inside the root, line contains text, and report the line where the text now is), and origin against the scan.
- [ ] Commit: `Verify every quoted source line in the check list (gac-s1)`

## Task 4: A gate with no proven position (AC3)

- [ ] Test: fixture gate no stage maps to passes with `position: "none-proven"` and fails with a stage position.
- [ ] Code: a position other than `none-proven` must be a gate-map stage, and either equal the gate id or carry a `positionProof` line containing both quoted names.
- [ ] Commit: `Reject a stage position that nothing proves (gac-s1)`

## Task 5: Which hard blocks code covers (AC4)

- [ ] Test: fixture validator checks H1 only; H1 covered and H-X not covered passes; H-X marked covered fails; H1 marked not covered fails.
- [ ] Code: covered is true exactly when `src/enforcement/cli-outer-loop.js` has a failure message `<key> FAIL` outside a comment.
- [ ] Commit: `Check hard block code cover against the validator (gac-s1)`

## Task 6: Claimed enforcement needs a code line, CI needs a workflow (AC2, AC7)

- [ ] Test: `cli`, `web` or `both` without a verified `enforcedBy` line for that surface fails; `none` with references fails; CI (continuous integration) yes without an existing workflow file fails naming the entry; CI no needs none.
- [ ] Code: surface references must live under `bin/` or `src/enforcement/` (command line) or `src/web-ui/` (web); CI yes needs `workflow` under `.github/workflows/` and verified `evidence`.
- [ ] Commit: `Require evidence for every enforcement claim (gac-s1)`

## Task 7: Unaudited skills and completeness (AC6)

- [ ] Test: two fixture skills with one audited gives `unaudited: ['beta']`, `complete: false`, printed as "not yet audited"; both audited gives `complete: true`.
- [ ] Code: `coverage`; an audited name with no `SKILL.md` is an error.
- [ ] Commit: `Report skills not yet audited (gac-s1)`

## Task 8: The repository's own list (AC1, AC2, AC4, NFR (non-functional requirement) performance and security)

- [ ] Test: the script exits 0 on the repository; every source line holds its text; `web` and `both` entries are all definition of ready; `cli` and `both` cite `cli-gate-advance.js` or `cli-outer-loop.js`; covered hard blocks are exactly H1 to H9 and H8-ext; runs in under 30 seconds; no key, token or tenant id pattern.
- [ ] Expected red: `governance/check-list.json` missing.
- [ ] Code: write `governance/check-list.json`. Read `skills/definition-of-ready/SKILL.md` and `skills/review/SKILL.md` in full for prose checks; only those two are marked audited. Add by hand the code checks CI runs on delivery artefacts (`scripts/validate-trace.sh`, the assurance gate) and the command line order check.
- [ ] Commit: `Add the list of every gate and check (gac-s1)`

## Final: /verify-completion

- [ ] `node tests/check-gac-s1-check-list.js`, `node scripts/check-gate-list.js`, `node scripts/ci-lint.js`; walk the seven verification scenarios. Step 1 of the skill (full suite) is not run here by instruction; pipeline-state and timing writes are not made by instruction.

## Task 9: Review fixes to the checking rules (AC1, AC2, AC5, AC7)

- [ ] Tests: a commented-out cited line fails; a unique evidence line that moved still passes, a repeated one does not; a source line that moved still fails; a found-by-script entry with the wrong or no key reports an error; CI yes on a continue-on-error step or job fails; every rejection test names the entry id or message.
- [ ] Code: whole trimmed line comparison; strict for `source`, line as a hint for evidence references; scanned key compared; schema requires `key` for gates, stages, hard blocks and found-by-script entries; `continue-on-error` read from the step and job.
- [ ] Commit: `Tighten how the check list is verified (gac-s1)`

## Task 10: Review fixes to the list's claims (AC2, AC7)

- [ ] Tests on the repository list: the test plan coverage notes name the stages checked, the epic-nested skip and the exemptions; the discovery approval note names the unregistered folder skip; H2 to H9 and the readiness stage carry the header caveat; scopeNote names the `bin/skills advance` bypass and the excluded checks; the guardrail note names `active`.
- [ ] Code: correct `governance/check-list.json`.
- [ ] Commit: `Correct what the check list claims (gac-s1)`
