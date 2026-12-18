## Story: Apply an organisation's raised thresholds on the command line, advisory for its own rules

**Story ID:** gac-s10c1b
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]

## User Story

As a **sceptical lead engineer**,
I want to **have the command line gate-advance and validate commands use the organisation's raised minimums from the working copy file and say plainly what they judge**,
So that **the command line agrees with the web for the same file and tells me it is advisory for our own rules**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It makes the two command line entry points read the working copy file, fail closed when it cannot be understood, and print which version of the file they judged.

## Architecture Constraints

- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`). The command line makes no network call. Settings travel in the fifth parameter of `validate` (gac-s10a2); `context` is never built for settings, because `branch-complete` tests it for truthiness.
- **Two call sites, both judging the working copy file `<repoRoot>/governance/tenant-rules.json`.** Site 3: `src/enforcement/cli-gate-advance.js` (about line 217). Site 4: `bin/skills` `validate <artefact-path> <gate-name>` (about line 36), through the same loader. The web sites are gac-s10c1a; the CI entry point `checkHGates` is gac-s10c3.
- **Which of the seven gates read the file.** `gate-advance` runs seven gates (`discovery-approved`, `benefit-metric-active`, `definition-complete`, `test-plan-complete`, `dor-signed-off`, `branch-complete`, `definition-of-done`). Only `definition-complete` and the definition-of-ready gate (named `dor-signed-off` here and `definition-of-ready` in `bin/skills validate`; the validator treats them as one) use a threshold, so only they read the file. The other gates never read it and are never refused because of it, including when it is missing, unreadable or malformed.
- **The loader.** `loadWorkingCopyRules(repoRoot)` beside `platform-floors.js` reads the working copy file as bytes and calls `interpretTenantRules`. Absent: the platform values apply and the command prints the exact line `No rule file in this working copy; the platform values apply. The web judges the default branch file.` Valid: the command prints the exact line `Organisation rules judged: working copy governance/tenant-rules.json hash <hash>.` Present but unreadable (the path is a folder, or permission is denied) or malformed: the command fails closed with a non-zero exit code, an unchanged state file, no platform value substituted, and a message giving the unreadable class or the gac-s10a1 reason text.
- **Advisory, said plainly.** The command line is advisory for an organisation's own rules. It judges the working copy file, so deleting or reverting the file locally gives the platform values, and `definition-complete` is judged nowhere in CI (CI reports only the definition-of-ready checks, gac-s10c3). A stricter organisation minimum at the definition stage is therefore enforced only on the web. This is accepted and recorded as a risk in decisions.md for the owner. Every threshold gate prints the exact sentence `Advisory: the command line judges your working copy file; the web judges the default branch file.`
- **Test setup.** `gate-advance` runs `checkGateSequencing` first, so the fixtures satisfy it or a test would fail for the wrong reason. The organisation file is `tests/fixtures/gac-s10c-tenant-rules-raised.json` (`schemaVersion` 1, `acceptanceCriteriaMinimum` 4 and `givenWhenThenMinimum` 4 together, because a Given/When/Then minimum above the criteria minimum is rejected by gac-s10a1); story shapes as in gac-s10c1a (story A (3 acceptance criteria, all 3 in Given/When/Then form); story B (4 acceptance criteria of which 3 are in Given/When/Then form)). A fixture with both LF and CRLF forms of the same file is used for the hash test.
- **Touchpoints.** `src/enforcement/cli-gate-advance.js`, `bin/skills`, the loader; `governance/check-list.json` (`cli-gate-advance.js` line 217 and notes) and the tests that run `node scripts/check-gate-list.js`.

## Dependencies

- **Upstream:** gac-s10a2; gac-s10c1a (for the cross-surface equality AC only)
- **Downstream:** gac-s10c3, gac-s11, gac-s13

## Acceptance Criteria

**AC1:** Given `tests/fixtures/gac-s10c-tenant-rules-raised.json` (`schemaVersion` 1, `acceptanceCriteriaMinimum` 4 and `givenWhenThenMinimum` 4 together, because a Given/When/Then minimum above the criteria minimum is rejected by gac-s10a1) in the working copy and story A (3 acceptance criteria, all 3 in Given/When/Then form), When `gate-advance` runs `definition-complete`, Then the exit code is non-zero, the state file is not modified, and stderr contains `DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3`.

**AC2:** Given the same file and story B (4 acceptance criteria of which 3 are in Given/When/Then form), When `gate-advance` runs `dor-signed-off`, Then the exit code is non-zero, the state file is not modified, and stderr contains `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`.

**AC3:** Given the same file and story B, When `bin/skills validate <path> definition-of-ready` runs, Then it fails with the same detail text.

**AC4:** Given the working copy file is missing, unreadable or malformed, When `gate-advance` runs `discovery-approved`, `benefit-metric-active`, `test-plan-complete`, `branch-complete` and `definition-of-done` (one row each), Then each gives the same result as with no file and none is refused for the file.

**AC5:** Given `gate-advance` runs `branch-complete` with a valid file present, When it runs, Then it is called with the same `context` as before this story (not a settings-only `context`) and its result is unchanged.

**AC6:** Given no `governance/tenant-rules.json` in the working copy, When a threshold gate runs, Then the platform values apply and the output contains the line `No rule file in this working copy; the platform values apply. The web judges the default branch file.`

**AC7:** Given a valid file in the working copy, When a threshold gate runs, Then the output contains `Organisation rules judged: working copy governance/tenant-rules.json hash <hash>.`

**AC8:** Given a fixed fixture with the same content in LF and in CRLF form, When a threshold gate runs on each, Then the printed hashes are equal and equal the gac-s10a1 hash of the LF form.

**AC9:** Given the path is a folder, or permission is denied, When a threshold gate runs, Then it fails closed with a non-zero exit code, the state file is not modified, and the message says the rule file could not be read.

**AC10:** Given a malformed file, When a threshold gate runs, Then it fails closed with a non-zero exit code, the state file is not modified, no platform value is substituted, and the message gives the gac-s10a1 reason text.

**AC11:** Given any threshold gate, When it runs with a valid file, Then the output contains `Advisory: the command line judges your working copy file; the web judges the default branch file.`

**AC12:** Given no organisation file, When the frozen fixture `tests/fixtures/gac-s10a-old-verdicts.json` is replayed through sites 3 and 4, Then every verdict equals the fixture.

**AC13:** Given the raised file, story B and the web's recorded result, When the web (gac-s10c1a) and the command line judge story B, Then the failing check name and detail string are equal and both name the number 4.

**AC14:** Given the edits to `cli-gate-advance.js` and `bin/skills`, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with `governance/check-list.json` updated.

## Out of Scope

- The web (gac-s10c1a, gac-s10c2), CI (gac-s10c3), the view (gac-s10c4a, gac-s10c4b).
- The floors and parsing (gac-s10a1, gac-s10a2); reading from a repository (gac-s10b1a).
- Making the command line enforce an organisation's rules for `definition-complete`; protecting the file with a code owners rule.

## NFRs

- **Performance:** One local file read.
- **Security:** No network call; no raw file text printed, only the hash and reason.
- **Accessibility:** Not applicable: command output.
- **Audit:** The printed hash lets a person compare it with the web's recorded hash.

## Complexity Rating

**Rating:** 2
**Reason:** Two call sites, a loader and fixed output sentences, but the gate list, the working copy states and the fixture shapes need care.
**Scope stability:** Unstable

## Review findings answered

Run 1: 1-H2 (web and command line disagree): the versions, AC6 to AC11 and AC13. 1-M3 (same reason): AC13.
Run 2 (`review/gac-s10c-review-2.md`): 2-M1 (fifth call site, `bin/skills`): site 4 and AC3. 2-M2 (check-list): AC14. 2-M5 (command line under-specified, `checkGateSequencing`): the gates paragraph, AC4, the advisory paragraph, the test setup. 2-M6 (`context` flag): AC5.
Run 3 (`review/gac-s10c1-review-3.md`): 3-H1 (impossible scenario): the fixtures with both minimums and story shapes B and A. 3-M1 (size): split. 3-M3 (gate names): both named. 3-M5 (nothing outside the web enforces `definition-complete`): stated and recorded in decisions.md as a risk; the owner is asked to confirm. 3-M6 (hash of committed bytes): AC8 uses a fixed fixture with both forms. 3-L1 (two assertions in AC17): one sentence, AC11. 3-L3 (exact output sentences): AC6, AC7, AC11.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
