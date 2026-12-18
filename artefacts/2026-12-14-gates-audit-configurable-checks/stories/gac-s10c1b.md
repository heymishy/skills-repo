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
- **Two call sites, both judging the working copy file `<repoRoot>/governance/tenant-rules.json`, where `repoRoot` is the command's own root: `bin/skills` sets `repoRoot = path.resolve(__dirname, '..')`, the checkout that holds the command, not the directory it is run from. For a clone or install that differs from the current directory the file read is the install's; this is also the directory the platform floors come from (gac-s10a2).** Site 3: `src/enforcement/cli-gate-advance.js` (about line 217). Site 4: `bin/skills` `validate <artefact-path> <gate-name>` (about line 36), through the same loader. The web sites are gac-s10c1a; the CI entry point `checkHGates` is gac-s10c3.
- **Which of the seven gates read the file.** `gate-advance` runs seven gates (`discovery-approved`, `benefit-metric-active`, `definition-complete`, `test-plan-complete`, `dor-signed-off`, `branch-complete`, `definition-of-done`). Only `definition-complete` and the definition-of-ready gate (named `dor-signed-off` here and `definition-of-ready` in `bin/skills validate`; the validator treats them as one) use a threshold, so only they read the file. The other gates never read it and are never refused because of it, including when it is missing, unreadable or malformed.
- **The loader.** `loadWorkingCopyRules(repoRoot)` beside `platform-floors.js` reads the working copy file as bytes and calls `interpretTenantRules`. Absent: the platform values apply and the command prepends to the returned `stderr` the exact line `No rule file in this working copy; the platform values apply. The web judges the default branch file.` Valid: the command prepends to the returned `stderr` the exact line `Organisation rules judged: working copy governance/tenant-rules.json hash <hash>.` Present but unreadable (the path is a folder, or permission is denied) or malformed: the command fails closed with a non-zero exit code, an unchanged state file, no platform value substituted, and a message giving the unreadable class or the gac-s10a1 reason text.
- **Advisory, said plainly.** The command line is advisory for an organisation's own rules. It judges the working copy file, so deleting or reverting the file locally gives the platform values, and `definition-complete` is judged nowhere in CI (CI reports only the definition-of-ready checks, gac-s10c3). A stricter organisation minimum at the definition stage is therefore enforced only on the web. This is accepted and recorded as a risk in decisions.md for the owner. Every threshold gate prepends to the returned `stderr`, on pass, on fail, when there is no file and when it fails closed on an unreadable or malformed file, the exact sentence `Advisory: the command line judges your working copy file; the web judges the default branch file.`
- **Streams.** `gateAdvance` returns the validator's result unchanged on failure (`stdout: ''` and a `stderr` message), so both sites prepend the informational lines to the returned `stderr` string (`gateAdvance` for site 3, and `bin/skills validate` for site 4, which prints `result.stderr`). In this story "stderr" always means that returned string, so every test asserts on the return value, nothing is written with `process.stderr.write`, and stdout stays machine-readable. A function-level test with a temporary `repoRoot` reads the working copy file from the temporary directory while the floors come from the platform checkout (gac-s10a2). **Test setup.** `gate-advance` runs `checkGateSequencing` first, so the fixtures satisfy it or a test would fail for the wrong reason. The organisation file is `tests/fixtures/gac-s10c-tenant-rules-raised.json` (`schemaVersion` 1, `acceptanceCriteriaMinimum` 4 and `givenWhenThenMinimum` 4 together, because a Given/When/Then minimum above the criteria minimum is rejected by gac-s10a1); story shapes as in gac-s10c1a (story A (3 acceptance criteria, all 3 in Given/When/Then form); story B (4 acceptance criteria of which 3 are in Given/When/Then form)). The fixture files are `tests/fixtures/gac-s10c1b/` with a DoR artefact that has a story reference header, the story it references, and `pipeline-state` entries that satisfy the sequencing check. A fixture with both LF and CRLF forms of the same file is used for the hash test.
- **Touchpoints.** `src/enforcement/cli-gate-advance.js`, `bin/skills`, the loader; `governance/check-list.json` (`cli-gate-advance.js` line 217 and notes) and the tests that run `node scripts/check-gate-list.js`.

## Dependencies

- **Upstream:** gac-s10a2; gac-s10c1a (for the cross-surface equality AC only)
- **Downstream:** gac-s10c3, gac-s11, gac-s13

## Acceptance Criteria

**AC1:** Given `tests/fixtures/gac-s10c-tenant-rules-raised.json` (`schemaVersion` 1, `acceptanceCriteriaMinimum` 4 and `givenWhenThenMinimum` 4 together, because a Given/When/Then minimum above the criteria minimum is rejected by gac-s10a1) in the working copy and story A (3 acceptance criteria, all 3 in Given/When/Then form), When `gate-advance` runs `definition-complete`, Then the exit code is non-zero, the state file is not modified, and the returned `stderr` contains `DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3`.

**AC2:** Given the same file and story B (4 acceptance criteria of which 3 are in Given/When/Then form), When `gate-advance` runs `dor-signed-off`, Then the exit code is non-zero, the state file is not modified, and the returned `stderr` contains `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`.

**AC3:** Given the same file and story B, When `bin/skills validate <path> definition-of-ready` runs, Then it fails with the same detail text.

**AC4:** Given the working copy file is missing, unreadable (a folder at the path) or malformed (three rows) and each of the gates `discovery-approved`, `benefit-metric-active`, `test-plan-complete`, `branch-complete` and `definition-of-done` (five rows; fifteen rows in all, one assertion each), When `gate-advance` runs that gate, Then its result equals the result with no file and it is not refused for the file.

**AC5:** Given `gate-advance` runs `branch-complete` with a valid file present, When it runs, Then it is called with the same `context` as before this story (not a settings-only `context`) and its result is unchanged.

**AC6:** Given no `governance/tenant-rules.json` in the working copy, When a threshold gate runs, Then the platform values apply and the returned `stderr` contains the line `No rule file in this working copy; the platform values apply. The web judges the default branch file.`

**AC7:** Given a valid file in the working copy, When a threshold gate runs (pass or fail), Then the returned `stderr` contains `Organisation rules judged: working copy governance/tenant-rules.json hash <hash>.`

**AC8:** Given a fixed fixture with the same content in LF and in CRLF form, When a threshold gate runs on each, Then the printed hashes are equal and equal the gac-s10a1 hash of the LF form.

**AC9:** Given the path is a folder, and in a second row `fs.readFileSync` is stubbed to throw a permission error (a Windows test cannot use chmod), When a threshold gate runs, Then it fails closed with a non-zero exit code, the state file is not modified, and the returned `stderr` is exactly `Rule file governance/tenant-rules.json could not be read: not-a-file.` for the folder row and `Rule file governance/tenant-rules.json could not be read: read-failed.` for the stubbed permission error (the two class names).

**AC10:** Given a malformed file, When a threshold gate runs, Then it fails closed with a non-zero exit code, the state file is not modified, no platform value is substituted, and the message gives the gac-s10a1 reason text (a deliberate rule of the owner even though the command is advisory: a rule that cannot be understood must not silently become a weaker rule).

**AC11:** Given any threshold gate, When it runs with a valid file, with no file, when it fails, and when it fails closed on an unreadable or malformed file, Then the returned `stderr` contains `Advisory: the command line judges your working copy file; the web judges the default branch file.`

**AC12:** Given no organisation file, When the frozen fixture `tests/fixtures/gac-s10a-old-verdicts.json` is replayed in process (site 3 through `gateAdvance`, site 4 through `bin/skills` run in process with its exit and streams stubbed), Then every verdict equals the fixture; and five entries (the first two failing and the first three passing, in fixture order) replayed through the real `bin/skills` process give the same verdicts.

**AC13:** Given the raised file and story B, When a function-level test compares `validate().checks` from the web's recorded result with those from the command line, Then the failing check name and detail string are equal and both name the number 4 (the command line prints no check name, so the comparison is on `checks`).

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
Run 4 (`review/gac-s10c1b-review-4.md`): 4-M1 ("working copy" undefined): the call sites bullet defines it as the command's own `repoRoot`, the same directory the platform floors come from. 4-M2 (output streams and failure output): the streams paragraph, both lines on stderr on pass, fail and no file; AC6, AC7, AC11. 4-L1 (AC13 compares a check name the command line does not print): AC13 compares `validate().checks`. 4-L2 (permission denied on Windows): AC9 stubs `fs.readFileSync`. 4-L3 (replay cost): AC12 at function level with five through the real process. 4-L4 (fixture files listed): the test setup. 4-L5 (fail closed while advisory is deliberate): AC10.
Run 5 (`review/gac-s10c1b-review-5.md`): 5-M1 (two meanings of stderr): one meaning, the returned `stderr` string, with both sites prepending the lines; AC1 to AC3, AC6, AC7, AC11 assert on that return value. 5-L1 (floors come from the checkout in a temporary-root test): stated in the streams paragraph. 5-L2 (AC4 heavy): a fifteen-row table with one assertion per row. 5-L3: satisfied by the build order. PARTLY item 4-M2 (output on failure): complete.
Run 6 (test plan, `test-plans/gac-s10c1b-test-plan.md`): AC9's exact message and the two class names are pinned; AC12 runs in process with stubbed exit and streams and names its five entries; AC11 and the advisory bullet say the line is also printed in the fail-closed states; AC4's unreadable row is a folder at the path.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
