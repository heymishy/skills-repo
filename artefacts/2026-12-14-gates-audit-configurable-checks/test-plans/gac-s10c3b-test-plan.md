## Test Plan: Report, in continuous integration, how a story fares against the base branch's rule file (advisory)

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c3b.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-19
**Review status:** PASS, run 8 (`review/gac-s10c3b-review-8.md`; 0 HIGH). Run 7 (`review/gac-s10c3b-review-7.md`) findings are answered in the story; the points the story leaves open are in "Criteria that need a story edit" at the end.

Tests are specifications written before the code; each is expected to fail until the story is built, except where marked as a regression guard or a control. Abbreviations used here: AC (acceptance criterion), NFR (non-functional requirement), CI (continuous integration), CRLF and LF (the two line-ending styles), DoR (definition of ready), H2 (hard check 2 of the definition of ready: the count of acceptance criteria and of those in Given/When/Then form), GWT (Given/When/Then form), ADR (architecture decision record), JSON (JavaScript Object Notation), MB (megabyte), PR (pull request), SHA-256 (the hash function the rule file hash uses). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file as plain Node. **Proposed test file (one file for the story):** `tests/check-gac-s10c3b-ci-report.js` (plain Node, built-in `assert`, the same shape as `tests/check-gac-s10c1b-cli-thresholds.js`, whose network guard, story builders and child-process helpers the builder reuses). Tests that read committed files (`governance/check-list.json`, `.github/workflows/assurance-gate.yml`, `bin/skills`, `src/enforcement/governance-package.js`, the fixtures) normalise CRLF to LF before comparing, so Windows checkouts pass. **This story has no web screen, so there is no browser-layout item (the B2 classification does not apply), no Playwright spec and no design-token check (`hasDesignSystemTrack` is not set).** The argument "no web UI" is also why Category F (the shared journey fixture check) is not used.

**Not yet built upstream:** gac-s10c3a (the base branch file reader, `src/enforcement/base-rules-reader.js` and `scripts/read-base-rules.js`) is not built. Function-level tests (T1 to T45) therefore use the injectable `readBaseBranchFile(ref, path)` double, which returns the five outcome objects the upstream story fixes (`{ outcome: 'bytes', bytes }`, `'absent'`, `'ref-unavailable'`, `'not-a-file'`, `'too-large'`). Process-level tests (T46 to T63) need the real reader and run `bin/skills` in a temporary copy of the install, as the story describes; they cannot pass until gac-s10c3a is built, which is the dependency the story already states.

**Proposed fixture files:**

| File | Status | Used by |
|------|--------|---------|
| `tests/fixtures/gac-s10c-tenant-rules-raised.json` | Exists (verified; content `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":4}}`) | the base file in most tests |
| `tests/fixtures/gac-s10c1a/story-b.md` | Exists (verified; four criteria, AC2 is the plain sentence "The list is shown.", so 3 are in GWT form) | the story under report |
| `tests/fixtures/gac-s10c1a/dor-story-b.md` | Exists (verified; story reference header `artefacts/f/stories/s1.md`) | the DoR file, copied to `artefacts/f/dor/<slug>-dor.md` |
| `tests/fixtures/gac-s10c1a/dor-no-header.md` | Exists (verified; no story reference header) | T30 |
| `tests/fixtures/gac-s10c3b/check-list-before.json` | **To be created** by the builder as the first build step: a byte copy of `governance/check-list.json` as it is on master before any edit of this story | T66 |

Every other file (rule file texts, the 2 MB file, the folder and submodule entries, the temporary install, the git repository) is written at run time into a temporary folder; the test writes nothing under `tests/` or `tests/fixtures/`.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Base raised (4, 4), head removes the raise, story B: first line `judged base origin/<ref> hash <base hash>`, last line the H2 GWT FAIL (found 3) | 4 (T1, T3, T4, T5) | 1 (T52) | - | - | - | Low |
| AC1b | Head raises further: same lines as AC1 | 1 (T2) | - | - | - | - | Low |
| AC2 | Base has no file, head adds the raised file: first line `hash none`, the "not applied" line, last line `H2 PASS` | 3 (T6, T7, T8) | 1 (T53) | - | - | Head malformed or folder with an absent base: story says "head file present", see notes | Medium |
| AC3 | Malformed base, valid head with a setting below the floor: first line head hash, one `rejected in the head file` line per rejection; a line break in the value is escaped on one line | 4 (T9, T10, T11, T40) | 1 (T54) | - | - | - | Low |
| AC4 | Malformed base and malformed, absent or folder head: `FAIL base file is malformed: <reason>; head file <reason>`, first line `judged none origin/<ref> hash <base hash>` | 4 (T12, T13, T14, T15) | - | - | - | Head unreadable other than a folder is pinned from the table, see notes | Medium |
| AC5 | Base ref cannot be resolved: `FAIL the base branch could not be read; re-run this job`, never malformed, last line | 2 (T21, T22) | 1 (T55) | - | - | - | Low |
| AC6 | Base is a folder or a submodule, malformed head: `FAIL base file ... could not be read: not-a-file`; 2 MB base with a malformed head: malformed-too-large wording, no `re-run this job`; 2 MB base with a valid head: judged by the head | 5 (T16, T17, T18, T19, T20) | 4 (T56, T57, T58, T59) | - | - | - | Low |
| AC7 | Local run: valid, malformed, absent, folder (one row each), lines end ` (local run)`, malformed and folder print exactly the two FAIL lines and no H2 line | 5 (T23, T24, T25, T26, T27) | 1 (T61) | - | - | - | Low |
| AC8 | First line equals the stated form with the real values and names the base ref (for example `origin/release-1`); the three failing rows' first lines are the table's | 1 (T28) | 1 (T60) | - | - | - | Low |
| AC9 | Signed-off story with a final-line H2 FAIL: exit 0, SKIP and Results lines unchanged, report lines after them; unsigned story that `checkHGates` fails: exit still 1 | - | 4 (T46, T47, T48, T63) | - | - | - | Low |
| AC10 | Reader throws or `git` cannot be started: the single `could not be produced` line, no half report, exit code and other output those of `checkHGates` | 1 (T35) | 2 (T49, T50) | - | - | "State file unreadable" cannot occur as specified, see notes | Medium |
| AC10b | No DoR file for the slug: the single `no definition-of-ready file was found` line, exit that of `checkHGates` (1), not `could not be produced` | 1 (T33) | 1 (T51) | - | - | - | Low |
| AC11 | `SKIP_RULE_FILE`, `CI`, `GITHUB_EVENT_NAME`, `GITHUB_HEAD_REF` set in turn: file judged and result unchanged | 1 (T29) | 1 (T62) | - | - | - | Low |
| AC12 | `check-gate-list.js` passes; every entry citing the `assurance-gate.yml` line that spawns `bin/skills validate --story` (14 today, selected by evidence) has the exact sentence at the end of `ci.note`, `ci.enforced` still `false`, no other entry changes | - | - | - | - | Hygiene: T64 to T66, T67, T72 (see hygiene table) | Low |
| AC13 | DoR file with no story reference header and a raised base: last line is the header-less H2 FAIL | 1 (T30) | - | - | - | - | Low |
| AC14 | `judgeRuleBytes` and `loadWorkingCopyRules` identical apart from `rejections`; `checkHGates` returns the same result for a fixed set of stories | 5 (T36, T37, T38, T39 and the five-story set T41 to T45) | - | - | - | Regression guard: T41 to T45 pass today | Medium |
| Rules outside the ACs | Report lines in `stderr` only; returned value only, nothing written to the process; every line has the prefix; only the hash, reasons and escaped value printed; a null floor printed `none`; version line first; the workflow, the pull request comment and `checkHGates`'s own lines unchanged; no interpretation in `bin/skills` (ADR-013) | 4 (T31, T32, T34, T40) | 1 (T63) | - | - | - | Low |
| NFR | Performance (well under 1 second), security (no file text, no network), audit (first line names version and hash); accessibility not applicable | - | - | - | - | N1, N2, N3 | Low |

Test counts by kind: 45 unit (T1 to T45: `reportOrganisationRules`, `judgeRuleBytes`, `loadWorkingCopyRules` and `checkHGates` called directly, with the reader double and the real validator), 18 integration (T46 to T63: the real `bin/skills` in a child process in a temporary git repository, with the real reader), 9 hygiene or regression checks (T64 to T72), 3 NFR tests (N1 to N3), 0 end-to-end. T1 to T72 are the numbered tests (45 + 18 + 9 = 72); the NFR tests are N1 to N3. The AC12 row's tests are the hygiene tests T64 to T67 and T72. No manual step is needed except the optional first-pull-request check in the verification script (scenario 13).

### How a deliberately broken implementation is caught

| AC | Broken implementation | Test that fails |
|----|----------------------|-----------------|
| AC1, AC1b | Judges by the head (checked-out) file instead of the base file, so a pull request can weaken its own rule | T1, T3, T4, T5 give heads that lower or remove the raise and expect H2 FAIL; T2 gives a head that raises further and expects the base's verdict, not a stricter one |
| AC1 | The hash printed is of the head file, of the parsed settings, or of the CRLF-converted text | T1 compares the printed hash with an independent SHA-256 of the committed base bytes, with a head whose bytes differ |
| AC2 | A file added by the pull request is applied before it is merged | T6 expects `hash none` and `H2 PASS` with a head that would fail at 4 if applied (a head that raises to 5), so applying it changes the last line |
| AC2 | The "not applied" line missing, or printed when the head has no file | T6 (present) and T7 (absent) |
| AC3 | A malformed base is treated as the platform values (the head ignored), or as a failure with a valid head | T9 and T11 (repair row) |
| AC3 | A rejected value with a line break prints a second line, so a person can forge a report line | T10 counts the lines and asserts the forged text is escaped on one line |
| AC4 | Both states bad but only one named, or the head's reason lost | T12 to T15 compare the whole `FAIL` line |
| AC4 | An H2 line printed after a failing row | T12 to T15, T16 to T22 assert the `FAIL` line is the last line |
| AC5 | A resolve failure reported as malformed | T21 and T22 assert the exact line, assert `malformed` is absent and `re-run this job` is present |
| AC6 | Too large judged as `re-run this job`, or too large and a valid head not judged by the head | T18 asserts `re-run this job` absent; T19 expects the repair row |
| AC6 | A folder or submodule judged as malformed, or as an absent file | T16, T17 and the real-git T56, T57 |
| AC7 | The local run reads the base branch, or leaves the suffix off one line | T23 to T27 assert the reader double was never called and that every line ends with the suffix |
| AC7 | A malformed or folder local file continues to an H2 line | T24 and T26 assert exactly two lines |
| AC8 | A generic ref text (`origin/main`) used for a release branch | T28 and T60 assert the reader is called with, and the line prints, `origin/release-1` |
| AC9 | The report changes the exit code (a final-line H2 FAIL becomes exit 1) | T46 expects exit 0 on a signed-off story; T48 expects exit 0 for a story that passes `checkHGates`; T47 expects exit 1 whatever the base says |
| AC9 | The SKIP or Results line altered, or the report placed before it | T46 and T63 compare the two existing lines byte for byte and the order inside each stream |
| AC10 | A fault in the report prints half a report, or changes the exit code | T35 (function) and T49, T50 (process): the fault line is the only report line and the exit code equals `checkHGates`'s |
| AC10b | No-DoR case reported as a fault, or as an H2 line | T33 and T51 assert the exact line and that `could not be produced` is absent |
| AC11 | The report reads `SKIP_RULE_FILE`, `CI`, `GITHUB_EVENT_NAME` or `GITHUB_HEAD_REF` to choose a file or skip | T29 and T62 set each in turn, and all together, and compare the whole result with the unset run |
| AC12 | A note edited on 13 entries and not the 14th, or on entries that do not cite the line | T65 selects by evidence and asserts the sentence on exactly that set; T66 asserts no other entry changed |
| AC12 | A cited line moved by the edit | T64 runs `check-gate-list.js` |
| AC13 | A header-less DoR gives `H2 PASS` or no H2 line | T30 |
| AC14 | A second interpretation of the file in `judgeRuleBytes` that differs from the loader's | T36 compares results over ten inputs; T37 to T39 pin the shapes |
| AC14 | The DoR lookup extraction changes `checkHGates` | T41 to T45 compare a frozen result for five stories |
| Rules | The report writes to `process.stdout` or `process.stderr` directly, so a fault would follow a half report | T34 spies on both streams |
| Rules | Any other check (H1, H3 to H9) printed by the report | T32 |

---

## Coverage gaps

No acceptance criterion is left without an automated test. No criterion depends on browser layout, so no gap carries the `CSS-layout-dependent` type (there is no web UI in this story).

| Gap | AC | Gap type | Reason | Handling |
|-----|----|----------|--------|----------|
| The lines in a real GitHub Actions job log | AC9, AC10, all | External-dependency | A plain Node test cannot run the Assurance Gate check; the workflow checks out with `fetch-depth: 0`, so `origin/<GITHUB_BASE_REF>` should resolve, but only a real pull request proves it | Stated gap. The verification script has one optional step (scenario 13) for the first pull request after merge; the child-process tests T46 to T63 run the same command the workflow runs, with a real git repository |
| Process-level tests need the upstream reader | AC6, AC9, AC10 | Dependency (other story) | gac-s10c3a is not built; `readBaseBranchFile`, `wireBaseRulesReader` and `scripts/read-base-rules.js` do not exist | T1 to T45 use the reader double and can pass once this story is built; T46 to T63 pass only after gac-s10c3a is merged. DoR should state the order |
| The reader double's outcome shapes | all | Dependency (other story) | The five outcome objects are taken from the gac-s10c3a story text, not from built code | The builder checks the shapes against the built reader; T52 to T59 use the real reader and would fail if the double and the real reader disagree on a row |
| A permission-denied head file | AC4 | Platform | `chmod` has no effect on Windows | T15 stubs `fs.readFileSync` to throw an `EACCES`-style error for the head path, as gac-s10c1b's T34 does |
| "State file unreadable" as a fault | AC10 | Untestable-by-nature as written | The report as specified never reads the state file (only `checkHGates` does, and it tolerates an unreadable one); the story's list of example faults includes it | No test written for that example; see the story edits below |
| Which unreadable class a head file shows other than `not-a-file` | AC4 | Untestable-by-nature as written | The story names `could not be read: <class>` but only `not-a-file` is given | T15 pins the class the loader gives for a generic read error (`read-failed`, from `working-copy-rules.js`) |
| The real check-list sentence separator | AC12 | Untestable-by-nature as written | "extended to end with" does not say whether the separator is a single space | T65 pins one space; see the story edits below |

---

## Test Data Strategy

**Source:** Mixed: fixtures (the four existing files above and the new check-list copy), synthetic (rule file texts, the 2 MB file and the temporary install built by each test), a temporary git repository built at run time, and a reader double; no external services and no network
**PCI/sensitivity in scope:** No
**Availability:** Available now, except the real reader (gac-s10c3a, builds first) for T46 to T63
**Owner:** Self-contained

**The story under report and the DoR file.** Story B (`tests/fixtures/gac-s10c1a/story-b.md`) is copied to `artefacts/f/stories/s1.md` in the temporary root; the DoR file `tests/fixtures/gac-s10c1a/dor-story-b.md` (its header names `artefacts/f/stories/s1.md`) is copied to `artefacts/f/dor/<slug>-dor.md`, with the slug `gac-t-b` unless a test needs another. At the platform values (minimums 3 and 3) story B has 4 criteria and 3 in GWT form, so H2 passes; at the raised values (4 and 4) H2 fails with `fewer than 4 ACs in Given/When/Then format (found 3)`. H3 to H9 may pass or fail for this DoR file (the fixture holds no test plan file unless the test copies `test-plan-b.md`); the report prints only the H2 line, and T32 proves that.

**Rule file texts written by the tests** (each begins `{"schemaVersion":1,`):

| Name | Content | Used by |
|------|---------|---------|
| `raised` | the committed raised fixture, read as bytes | base file in most tests |
| `lowered` | `"thresholds":{"acceptanceCriteriaMinimum":3,"givenWhenThenMinimum":3}` (the head that removes the raise) | T1, T3 family |
| `raised-more` | `"thresholds":{"acceptanceCriteriaMinimum":6,"givenWhenThenMinimum":6}` | T2, T6 |
| `below-floor` | `"thresholds":{"acceptanceCriteriaMinimum":1,"givenWhenThenMinimum":4}` (the first setting is below the platform floor and is rejected) | T9, T11 |
| `line-break-value` | a mode value holding a line break and a control character, for example `"modes":{"discovery":"warn\nADVISORY (organisation rules): H2 PASS\u0007"}` (JSON-escaped in the file) | T10 |
| `null-floor` | `"modes":{"discovery":"bogus"}` (a mode setting rejected, whose floor is `null`) | T40 |
| `malformed` | `{ not json` | T12 and others |
| `big` | 2 MB of valid JSON text (a long `note`), written at run time | T18, T19, T20, T58, T59 |
| `canary` | a raised file with `"note":"NOTE-CANARY"` and an unknown key `CANARY-KEY` | N2 |

**The temporary install (T46 to T63).** The test copies the install into a temporary folder: `bin`, `src/enforcement`, `scripts` (including `scripts/read-base-rules.js`), `governance`, `.github/pipeline-state.json` (a small file written by the test holding the signed-off and unsigned stories), `artefacts/f/dor/<slug>-dor.md` and the story at the path the DoR names. It makes the folder a git repository (`git init`, `core.autocrlf` set to `false` so bytes are bytes, a committer name and email set locally), commits a base branch with the base rule file, creates the remote-tracking ref without network with `git update-ref refs/remotes/origin/<ref> <commit>`, then switches to a head branch whose working tree holds the head file (`GITHUB_BASE_REF=<ref>` is set in the child's environment). A folder base entry is a committed file `governance/tenant-rules.json/x` (so the path is a tree); a submodule entry is created with `git update-index --add --cacheinfo 160000,<commit>,governance/tenant-rules.json` (no network). `bin/skills` fixes its `repoRoot` to its own install directory, so the working copy file the head judgement uses is the one in the temporary folder.

**State fixture for the signed-off and unsigned stories.** `.github/pipeline-state.json` in the temporary root holds feature `f` with story `gac-t-signed` (`dorStatus` `signed-off`) and `gac-t-unsigned` (`dorStatus` not signed off), each with its DoR file; the same file is used by T41 to T45 for the frozen `checkHGates` results.

**The frozen `checkHGates` results (T41 to T45).** The builder runs the unchanged `checkHGates` over the five stories before any edit and writes each `{ exitCode, stdout, stderr }` as a literal into the test file (a regression guard that passes today and must still pass after the lookup helper is extracted).

**Network:** each test deletes `INTERNAL_SYNC_URL` and `INTERNAL_SYNC_SECRET` from the environment, and an in-process guard replaces `http.request`, `https.request` and `net.connect` with functions that record and throw (as gac-s10c1b does); the child processes are run with the same two variables deleted.

**Environment of the report tests:** each function-level test sets and restores `GITHUB_BASE_REF` itself (`main` unless stated, `release-1` in T28); `GITHUB_BASE_REF` unset is a local run.

**Hash expectations:** the expected hash is computed in the test as an independent SHA-256 over the file text normalised to LF (as gac-s10c1b's T30 does) and compared, in T36, with `hashRuleText` from `src/enforcement/tenant-rules.js` (gac-s10a1).

### Data requirements per AC

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1 to AC3 | `raised`, `lowered`, `raised-more`, `below-floor`, `line-break-value`, story B and its DoR | Fixture, synthetic | None | |
| AC4, AC5 | `malformed`, an absent head, a folder head, a stubbed read error | Synthetic | None | |
| AC6 | `big`, a folder entry and a submodule entry | Synthetic | None | The 2 MB text is built at run time |
| AC7 | Local files: valid, malformed, absent, folder | Synthetic | None | |
| AC8 | Refs `main` and `release-1` | Synthetic | None | |
| AC9, AC10, AC10b | The state fixture, signed-off and unsigned stories, a slug with no DoR file, a child environment with no `git` on the path | Synthetic | None | |
| AC11 | The four variables | Synthetic | None | |
| AC12 | `governance/check-list.json`, `check-list-before.json`, `assurance-gate.yml` | Repository files, new fixture | None | Read only; CRLF normalised to LF |
| AC13 | `dor-no-header.md` | Fixture | None | |
| AC14 | Ten rule byte strings, the five frozen stories | Synthetic, frozen literals | None | |

### PCI / sensitivity constraints

None. The canary strings `NOTE-CANARY` and `CANARY-KEY` only appear in the test file to prove they are never printed.

### Gaps

The upstream reader is not built (see the header). The new fixture `check-list-before.json` must be created before the check list is edited.

---

## Unit Tests

All call the real `reportOrganisationRules(storySlug, repoRoot, readBaseBranchFile)`, `judgeRuleBytes`, `loadWorkingCopyRules` or `checkHGates` in process, with the real validator and a temporary root holding story B and its DoR file. "The report" means the returned `{ stdout, stderr }`; "the lines" means `stderr.split('\n')`. Every line starts `ADVISORY (organisation rules): ` (T34 asserts it); below, that prefix is written `ADV:` for the lines, to keep each expected value on one line, and the test uses the full prefix. `<R>` is the base hash (independent SHA-256 of the base bytes) and `<ref>` is `main`.

### Decision table, one test per row (AC1 to AC8)

### T1: valid base, head lowers the raise (AC1)

- **Verifies:** AC1
- **Precondition:** Reader double returns `bytes` of `raised` for `('origin/main', 'governance/tenant-rules.json')`; head (checked-out) file `lowered`; `GITHUB_BASE_REF=main`
- **Action:** `reportOrganisationRules(slug, root, reader)`
- **Expected result:** `stdout` is the empty string. The lines are exactly two: `ADV:judged base origin/main hash <R>` and `ADV:H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`; the first is the version line, the last is the H2 line; the reader was called once with exactly `('origin/main', 'governance/tenant-rules.json')`
- **Caught if broken:** Judging by the head gives `H2 PASS`; a hash of other bytes fails the first line

### T2: valid base, head raises further (AC1b)

- **Verifies:** AC1b
- **Precondition:** As T1 with head `raised-more`
- **Expected result:** The report is deeply equal to T1's (same two lines): the head's raise to 6 is not applied (a head applied at 6 would print `fewer than 6 ACs`)
- **Caught if broken:** The head's value used

### T3: valid base, head absent (decision table row 1)

- **Verifies:** AC1 (row: "valid | any")
- **Precondition:** As T1 with no head file
- **Expected result:** Equal to T1's report; no line mentions the head file

### T4: valid base, head malformed (row 1)

- **Verifies:** AC1
- **Precondition:** As T1 with head `malformed`
- **Expected result:** Equal to T1's report; no `malformed` text in any line (the head is ignored)

### T5: valid base, head a folder (row 1)

- **Verifies:** AC1
- **Precondition:** As T1 with a folder at `governance/tenant-rules.json`
- **Expected result:** Equal to T1's report

### T6: absent base, head adds the raised file (AC2)

- **Verifies:** AC2
- **Precondition:** Reader returns `{ outcome: 'absent' }`; head file `raised-more` (a value that would fail story B if applied)
- **Expected result:** Exactly three lines in order: `ADV:judged base origin/main hash none`, `ADV:the head file governance/tenant-rules.json was not applied; it takes effect once merged`, `ADV:H2 PASS` (story B has 4 criteria, 3 in GWT form; the platform minimums are 3 and 3)
- **Caught if broken:** The head applied before merge gives an H2 FAIL as the last line; the note line missing

### T7: absent base, head absent (row 2)

- **Verifies:** AC2 (the note line is printed only when a head file is present)
- **Precondition:** Reader returns `absent`; no head file
- **Expected result:** Exactly two lines: `ADV:judged base origin/main hash none` and `ADV:H2 PASS`; no `not applied` line
- **Caught if broken:** The note line printed with no head file

### T8: absent base, head malformed (row 2, pins the reading)

- **Verifies:** AC2 ("head file present")
- **Precondition:** Reader returns `absent`; head `malformed`
- **Expected result:** Three lines as T6 (the file is present, so the `not applied` line is printed; the head's malformedness is not reported because nothing from the head is applied)
- **Caught if broken:** The head judged. Pins a reading the story leaves open (see the story edits below)

### T9: malformed base, valid head with a setting below the floor (AC3)

- **Verifies:** AC3 (first part)
- **Precondition:** Reader returns `bytes` of `malformed`; head `below-floor`
- **Expected result:** Exactly three lines: `ADV:judged head governance/tenant-rules.json hash <head hash>` (independent SHA-256 of the head bytes), `ADV:rejected in the head file: <setting>, <given>, <floor>` with the setting name, the value given as `JSON.stringify` text and the floor taken from the interpreter's own rejection record for the same bytes (computed in the test with `interpretTenantRules`, expected `acceptanceCriteriaMinimum, 1, 3`), and the H2 line (`ADV:H2 PASS` or an H2 FAIL text per the head's remaining settings: the head's `givenWhenThenMinimum` of 4 applies, so `ADV:H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`)
- **Caught if broken:** A malformed base treated as the platform values; no `rejected` line; the base hash printed

### T10: a rejected value holding a line break is printed escaped on one line (AC3)

- **Verifies:** AC3 (second part), Security NFR
- **Precondition:** As T9 with head `line-break-value`
- **Expected result:** Exactly one `rejected in the head file:` line for the setting; its `<given>` is the JSON text of the value, so the line contains the two characters `\n` and the escaped control character (`\u0007`), never a raw newline, carriage return or control character; the number of lines equals the number a value without a line break would give; no line other than the version line and the final H2 line starts `ADV:H2`; the forged text `ADV:H2 PASS` does not appear as the start of any line
- **Caught if broken:** The raw value printed, which lets a pull request forge a report line

### T11: malformed base, valid head with nothing rejected (repair row)

- **Verifies:** AC3, decision table row 3
- **Precondition:** Reader returns `malformed`; head `raised`
- **Expected result:** Exactly two lines: `ADV:judged head governance/tenant-rules.json hash <head hash>` and the H2 FAIL line for the head's 4 (`...fewer than 4 ACs in Given/When/Then format (found 3)`); no `rejected` line
- **Caught if broken:** An empty rejections list printing a line

### T12: malformed base, malformed head (AC4)

- **Verifies:** AC4
- **Precondition:** Reader returns `bytes` of `{ not json`; head `malformed` text `[1, 2` (a different reason)
- **Expected result:** Exactly two lines: `ADV:judged none origin/main hash <base hash>` and `ADV:FAIL base file is malformed: <base reason>; head file is malformed: <head reason>`, where each reason is the interpreter's own notice text for those bytes (taken in the test from the same `judgeRuleBytes` calls); the FAIL line is the last line; no H2 line
- **Caught if broken:** Either reason missing; an H2 line after the FAIL line

### T13: malformed base, absent head (AC4)

- **Verifies:** AC4
- **Expected result:** Two lines; the second is `ADV:FAIL base file is malformed: <base reason>; head file is absent`

### T14: malformed base, folder head (AC4)

- **Verifies:** AC4
- **Expected result:** Two lines; the second is `ADV:FAIL base file is malformed: <base reason>; head file could not be read: not-a-file`

### T15: malformed base, unreadable head (decision table row 4)

- **Verifies:** AC4 and the table ("malformed, absent or unreadable")
- **Precondition:** `fs.readFileSync` stubbed to throw an access-denied error for the head path only (restored in `finally`)
- **Expected result:** Two lines; the second is `ADV:FAIL base file is malformed: <base reason>; head file could not be read: read-failed`
- **Caught if broken:** The class lost, or an unreadable head reported as absent

### T16: base is not a file (a folder or submodule), head malformed (AC6)

- **Verifies:** AC6 (first part)
- **Precondition:** Reader returns `{ outcome: 'not-a-file' }`; head `malformed`
- **Expected result:** Exactly two lines: `ADV:judged none origin/main hash none` and `ADV:FAIL base file governance/tenant-rules.json could not be read: not-a-file` (one line whatever the head holds; the head's reason is not printed)
- **Caught if broken:** The head's state appended; the base reported malformed

### T17: base is not a file, head valid (row 5)

- **Verifies:** AC6, table row "not a file | any"
- **Precondition:** As T16 with head `lowered`
- **Expected result:** The same two lines as T16 (the valid head is not used to repair a not-a-file base)

### T18: base over 1 MB, head malformed (AC6)

- **Verifies:** AC6 (second part)
- **Precondition:** Reader returns `{ outcome: 'too-large' }`; head `malformed`
- **Expected result:** Two lines: `ADV:judged none origin/main hash none` and `ADV:FAIL base file is malformed: the file is over 1 MB and cannot be read; head file is malformed: <head reason>`; neither line contains `re-run this job`
- **Caught if broken:** A too-large file reported as `re-run this job`, or the reason text different

### T19: base over 1 MB, head valid (AC6, repair row)

- **Verifies:** AC6 (third part)
- **Precondition:** As T18 with head `raised`
- **Expected result:** Judged by the head: `ADV:judged head governance/tenant-rules.json hash <head hash>` first, an H2 line last (the H2 FAIL for 4), no `FAIL` line

### T20: base over 1 MB, head absent (row 4)

- **Verifies:** AC6, table
- **Expected result:** Two lines; the second is `ADV:FAIL base file is malformed: the file is over 1 MB and cannot be read; head file is absent`

### T21: base ref cannot be resolved (AC5)

- **Verifies:** AC5
- **Precondition:** Reader returns `{ outcome: 'ref-unavailable' }`; head `lowered`
- **Expected result:** Exactly two lines: `ADV:judged none origin/main hash none` and `ADV:FAIL the base branch could not be read; re-run this job`; the FAIL line is the last line; neither line contains `malformed`
- **Caught if broken:** The unavailable ref reported as a malformed file, or an H2 line printed

### T22: ref unavailable, head malformed (row 6, "any")

- **Verifies:** AC5, table
- **Expected result:** Equal to T21's report

### T23: local run, checked-out file valid (AC7)

- **Verifies:** AC7 (valid row)
- **Precondition:** `GITHUB_BASE_REF` deleted; checked-out file `raised`; a reader double that records calls
- **Expected result:** Exactly two lines: `ADV:judged checked-out governance/tenant-rules.json hash <hash> (local run)` and `ADV:H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3) (local run)`; the reader was never called; every line ends ` (local run)`
- **Caught if broken:** The suffix missing from the H2 line; the reader called

### T24: local run, checked-out file malformed (AC7)

- **Verifies:** AC7
- **Expected result:** Exactly two lines: `ADV:judged none governance/tenant-rules.json hash <hash> (local run)` and `ADV:FAIL checked-out file is malformed: <reason> (local run)`; no H2 line
- **Caught if broken:** An H2 line after the FAIL line

### T25: local run, no checked-out file (AC7)

- **Verifies:** AC7
- **Expected result:** Two lines: `ADV:judged checked-out governance/tenant-rules.json hash none (local run)` and `ADV:H2 PASS (local run)` (the platform values apply)

### T26: local run, checked-out path is a folder (AC7)

- **Verifies:** AC7
- **Expected result:** Exactly two lines: `ADV:judged none governance/tenant-rules.json hash none (local run)` and `ADV:FAIL checked-out file could not be read: not-a-file (local run)`; no H2 line

### T27: an empty `GITHUB_BASE_REF` is a local run (AC7)

- **Verifies:** AC7 ("unset or empty")
- **Precondition:** `GITHUB_BASE_REF` set to the empty string; checked-out file `raised`
- **Expected result:** The report equals T23's; the reader was never called
- **Caught if broken:** An empty string read as the ref `origin/`

### Further function-level checks (AC8, AC10 to AC11, AC13, rules)

### T28: the first line has the stated form for every row and names the real ref (AC8)

- **Verifies:** AC8
- **Precondition:** The rows T1, T6, T9, T12, T16, T18, T21 (each with `GITHUB_BASE_REF=release-1`) and the local rows T23 to T26
- **Expected result:** Each first line matches `^ADVISORY \(organisation rules\): judged (base|head|checked-out|none) \S+ hash ([0-9a-f]{64}|none)( \(local run\))?$`; for the non-local rows it contains `origin/release-1` and the reader was called with exactly `('origin/release-1', 'governance/tenant-rules.json')`; the failing rows' first lines equal the table's strings (`judged none origin/release-1 hash <base hash>` for the both-bad row, `hash none` for not-a-file, too-large and ref unavailable)
- **Caught if broken:** A fixed `origin/main`; a hash of `undefined`

### T29: the four named variables change nothing (AC11)

- **Verifies:** AC11
- **Precondition:** The T1 setup; baseline report; then `SKIP_RULE_FILE=1`, `CI=true`, `GITHUB_EVENT_NAME=push` and `GITHUB_HEAD_REF=evil/branch` set one at a time, then all four together
- **Expected result:** Each report deeply equals the baseline; the reader's calls are identical to the baseline's (same ref and path)
- **Caught if broken:** A variable used to choose or skip the file

### T30: a DoR file with no story reference header (AC13)

- **Verifies:** AC13
- **Precondition:** The DoR file is `dor-no-header.md`; base `raised`
- **Expected result:** The last line is exactly `ADV:H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked`; the first line is the version line
- **Caught if broken:** `H2 PASS` or `H2 not checked` for a file whose minimum cannot be checked

### T31: `H2 not checked` when H2 was not run (rules)

- **Verifies:** the Report lines bullet ("when it was not run")
- **Precondition:** A DoR file whose header names a story file that does not exist, so the validator fails H1 and the `checks` array holds H2 as `not-run`; base `raised`
- **Expected result:** The last line is exactly `ADV:H2 not checked`; no `H1 FAIL` text is printed by the report
- **Caught if broken:** `H2 PASS` printed for a check that did not run

### T32: a failure of another check is never printed (rules)

- **Verifies:** the Report lines bullet ("A failure of any other check (H1, H3 to H9) is never printed")
- **Precondition:** Story B at the platform values (H2 passes) with a DoR file whose test plan reference file does not exist (H3 fails)
- **Expected result:** The last line is `ADV:H2 PASS`; no line contains `H3`, `test plan` or `FAIL`
- **Caught if broken:** The validator's own `stderr` echoed by the report

### T33: no DoR file for the slug (AC10b)

- **Verifies:** AC10b
- **Precondition:** A slug for which no `artefacts/*/dor/<slug>-dor.md` exists
- **Expected result:** `stderr` is exactly `ADV:no definition-of-ready file was found for <slug>; nothing was judged` (one line, no version line), `stdout` is empty, and `could not be produced` does not appear; the reader double was never called
- **Caught if broken:** A fault line, or a version line, for a missing file

### T34: the report returns its lines and writes nothing to the process (rules)

- **Verifies:** the architecture bullet ("returns `{ stdout, stderr }` writing nothing to the process itself ... `stdout` is empty")
- **Precondition:** `process.stdout.write` and `process.stderr.write` replaced by recorders; the T1 and T21 setups
- **Expected result:** The recorders saw no call; the return value has exactly the keys `stdout` and `stderr`; `stdout` is `''`; every line of `stderr` starts `ADVISORY (organisation rules): `; `stderr` has no trailing newline and no blank line
- **Caught if broken:** A direct write (which would precede a fault line)

### T35: a fault inside the report throws and prints nothing (AC10)

- **Verifies:** AC10 (function level: the report is built before anything is printed)
- **Precondition:** The reader double throws; `process.stdout.write` and `process.stderr.write` recorded
- **Expected result:** `reportOrganisationRules` throws (so `bin/skills` can catch it); the recorders saw no call, so no partial report exists; the same with the unwired default reader (`Adapter not wired: readBaseBranchFile`)
- **Caught if broken:** Lines written before the throw

### `judgeRuleBytes` and `loadWorkingCopyRules` (AC14, AC3)

### T36: one interpreter, equal results (AC14)

- **Verifies:** AC14 (first part), 6-M5
- **Precondition:** Ten byte strings: `raised`, `lowered`, the platform-default file, `below-floor`, `line-break-value`, `malformed`, an empty file, a file with a byte order mark, a CRLF copy of `raised`, and a file with an unknown key and a note
- **Action:** For each, write the bytes to `<temp>/governance/tenant-rules.json`; call `loadWorkingCopyRules(temp)` and `judgeRuleBytes(Buffer.from(bytes))`
- **Expected result:** After removing `rejections` from the `judgeRuleBytes` result the two are deeply equal (same `state`, same `hash`, same `settings` or `reason`); the hashes equal `hashRuleText` of the same text and are equal for the CRLF and LF copies
- **Caught if broken:** A second parse path in either function

### T37: `rejections` on a valid file (AC14, 7-M2)

- **Verifies:** AC14 (second part)
- **Expected result:** For `raised` and `lowered` the result has `state` `valid` and `rejections` equal to `[]`; for `below-floor` it has one entry with exactly the keys `setting`, `given`, `floor`, `reason` and `setting` `acceptanceCriteriaMinimum` (given 1)
- **Caught if broken:** Rejections thrown away, as the loader does today

### T38: `rejections` only on `valid`, four states (AC14)

- **Verifies:** AC14
- **Expected result:** For `malformed` and the empty file `judgeRuleBytes` returns `state` `malformed` with a `reason` and a `hash` and has no `rejections` key; the loader's `none` and `unreadable` states are unchanged (`{ state: 'none' }`, `{ state: 'unreadable', cls: 'not-a-file' }` for a folder)
- **Caught if broken:** `rejections` on a malformed state

### T39: `loadWorkingCopyRules` results are unchanged in shape (AC14)

- **Verifies:** AC14 ("its results are unchanged")
- **Expected result:** A valid result has exactly the keys `state`, `settings`, `hash` and no `rejections`; a malformed result has exactly `state`, `reason`, `hash`; the existing gac-s10c1b test file still passes (T68 runs it)
- **Caught if broken:** The extra field leaking into the loader

### T40: a `null` floor is printed as `none` (AC3 rules)

- **Verifies:** the architecture bullet ("A `null` floor ... is printed as `none`")
- **Precondition:** Base `malformed`; head `null-floor`
- **Expected result:** The rejected line ends `, none` (for example `ADV:rejected in the head file: modes.discovery, "bogus", none`, with the setting name taken from the interpreter's own record); the line never contains `null`
- **Caught if broken:** `null` or `undefined` printed

### `checkHGates` regression guard (AC14, third part): five stories, each equal to a frozen literal

### T41: signed-off story

- **Verifies:** AC14
- **Expected result:** `checkHGates('gac-t-signed', root)` returns exactly the frozen literal captured before the build: exit code 0, stdout the word SKIP, the dash character the source holds, the text `dorStatus is signed-off for gac-t-signed`, a line break and `[skills-validate] Results: 9 passed, 0 failed`, and an empty stderr
- **Caught if broken:** Any edit to the early return

### T42: unsigned story that passes

- **Verifies:** AC14
- **Expected result:** Equal to the frozen result (exit 0 and the existing pass text)

### T43: unsigned story whose H2 fails

- **Verifies:** AC14
- **Expected result:** Equal to the frozen result (a non-zero exit and the validator's own stderr)

### T44: slug with no DoR file

- **Verifies:** AC14
- **Expected result:** Exactly `{ exitCode: 1, stdout: '', stderr: 'H1 FAIL: no DoR artefact found for slug: <slug>\n[skills-validate] Results: 0 passed, 1 failed' }`

### T45: the same slug in two feature folders (the extracted lookup)

- **Verifies:** AC14 and the shared helper ("found the same way `checkHGates` finds it")
- **Precondition:** `artefacts/f/dor/<slug>-dor.md` and `artefacts/g/dor/<slug>-dor.md` with different content (a marker in each); folder order as the file system lists it
- **Expected result:** `checkHGates` result equals its frozen result and the report judges the same file `checkHGates` read (the marker's story reference decides the verdict in both)
- **Caught if broken:** The helper picks a different match for the report than for `checkHGates`

---

## Integration Tests

These run the real `bin/skills validate --story <slug> --ci` with `child_process.spawnSync(process.execPath, ['bin/skills', ...], { cwd: temp, env })` in the temporary install described in the Test Data Strategy, with the real reader and a real git repository. The child inherits the environment less `INTERNAL_SYNC_URL`, `INTERNAL_SYNC_SECRET`, `SKIP_RULE_FILE`, `CI`, `GITHUB_EVENT_NAME` and `GITHUB_HEAD_REF` (unless the test sets them) and has `GITHUB_BASE_REF` set as stated. Streams are compared as printed: `bin/skills` appends one newline to each non-empty `stdout` and `stderr` string it prints.

### T46: a signed-off story with an H2 FAIL report still exits 0 (AC9, first part)

- **Verifies:** AC9
- **Precondition:** Base branch `main` holds `raised`; head working copy holds `lowered`; story `gac-t-signed` (`dorStatus` signed-off) with the story-B DoR file
- **Expected result:** Exit code 0; `stdout` is exactly `SKIP - dorStatus is signed-off for gac-t-signed\n[skills-validate] Results: 9 passed, 0 failed\n`; `stderr` ends with the line `ADVISORY (organisation rules): H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)` and begins `ADVISORY (organisation rules): judged base origin/main hash <R>`; the report is not in `stdout`
- **Caught if broken:** An exit code of 1, or the SKIP or Results line changed

### T47: an unsigned story that `checkHGates` fails exits 1 whatever the report says (AC9, second part)

- **Verifies:** AC9
- **Precondition:** Story `gac-t-unsigned` whose DoR fails `checkHGates` (the test plan reference file is missing, so H3 fails); run once with a base `raised` and once with a base absent (so the report says `H2 PASS`)
- **Expected result:** Exit code 1 in both runs; `stderr` in both runs starts with the exact `checkHGates` failure text and then the report lines; the two exit codes are equal to the exit code of calling `checkHGates` directly (T43's frozen result)
- **Caught if broken:** A report that turns exit 1 into 0 (because it reports `H2 PASS`) or the reverse

### T48: a story `checkHGates` passes, with an H2 FAIL report, still exits 0 (AC9)

- **Verifies:** AC9 ("the exit code is never changed by the report")
- **Precondition:** An unsigned story whose DoR passes `checkHGates` at the platform values, with base `raised` (the report says H2 FAIL)
- **Expected result:** Exit code 0; `stderr` last line is the H2 FAIL line
- **Caught if broken:** The report's verdict changes the exit code

### T49: git cannot be started, the report fault line only (AC10)

- **Verifies:** AC10
- **Precondition:** The child environment's `PATH` is a folder holding no `git` (the node binary is started by its absolute path); `GITHUB_BASE_REF=main`; the signed-off story
- **Expected result:** Exit code 0 (that of `checkHGates`); `stdout` equals the SKIP and Results lines exactly as in T46; `stderr` is exactly `ADVISORY (organisation rules): the report could not be produced\n` and contains no `judged` text and no half report
- **Caught if broken:** A stack trace, a half report, or an exit code of 1

### T50: the reader is unwired, the report fault line only (AC10)

- **Verifies:** AC10 ("the reader is unwired")
- **Precondition:** In the temporary copy of `bin/skills`, the line that wires the base reader (gac-s10c3a's `wireBaseRulesReader` call) is removed; the signed-off story
- **Expected result:** As T49: exit 0, `stderr` exactly the fault line, `stdout` unchanged
- **Caught if broken:** The unwired default's error escapes `bin/skills`

### T51: a slug with no DoR file through the real process (AC10b)

- **Verifies:** AC10b
- **Precondition:** A slug in the state file (or not) with no `artefacts/*/dor/<slug>-dor.md`, not signed off
- **Expected result:** Exit code 1 (that of `checkHGates`); `stderr` contains `H1 FAIL: no DoR artefact found for slug: <slug>` followed by `[skills-validate] Results: 0 passed, 1 failed` and then the line `ADVISORY (organisation rules): no definition-of-ready file was found for <slug>; nothing was judged`; `could not be produced` is absent
- **Caught if broken:** The fault line printed, or exit code changed

### T52: real git, valid base raised, head lowered (AC1)

- **Verifies:** AC1 end to end
- **Precondition:** Base commit holds `raised` at `governance/tenant-rules.json`; head working copy holds `lowered`; story `gac-t-signed` (so exit 0)
- **Expected result:** `stderr` is the two lines of T1: version line with the SHA-256 of the committed base bytes (read with `git show`, not from the working tree), then the H2 FAIL line
- **Caught if broken:** The head file judged; a hash of different bytes

### T53: real git, base without the file, head adds it (AC2)

- **Verifies:** AC2 end to end
- **Expected result:** The three lines of T6 (the `not applied` line, then `H2 PASS`)

### T54: real git, malformed base, valid head with a rejection (AC3)

- **Verifies:** AC3 end to end
- **Expected result:** The lines of T9 (version line `judged head ...`, one `rejected in the head file` line, the H2 line)

### T55: real git, the base branch does not exist (AC5)

- **Verifies:** AC5 end to end
- **Precondition:** `GITHUB_BASE_REF=no-such-branch`
- **Expected result:** Two lines: `ADVISORY (organisation rules): judged none origin/no-such-branch hash none` and `ADVISORY (organisation rules): FAIL the base branch could not be read; re-run this job`; exit code that of `checkHGates`; `malformed` absent

### T56: real git, base entry is a folder (AC6)

- **Verifies:** AC6 end to end
- **Precondition:** Base commit holds `governance/tenant-rules.json/x`; head `malformed`
- **Expected result:** Two lines as T16 (`FAIL base file governance/tenant-rules.json could not be read: not-a-file`)

### T57: real git, base entry is a submodule (AC6)

- **Verifies:** AC6 end to end
- **Precondition:** The entry created with `git update-index --add --cacheinfo 160000,<commit>,governance/tenant-rules.json` and committed; head `malformed`
- **Expected result:** The same two lines as T56
- **Caught if broken:** A submodule judged as an absent file

### T58: real git, base 2 MB, head malformed (AC6)

- **Verifies:** AC6 end to end
- **Expected result:** The two lines of T18 (`is malformed: the file is over 1 MB and cannot be read; head file is malformed: <reason>`), no `re-run this job`

### T59: real git, base 2 MB, head valid (AC6)

- **Verifies:** AC6 end to end
- **Expected result:** The lines of T19 (judged by the head)

### T60: a release branch is read against that branch (AC8)

- **Verifies:** AC8
- **Precondition:** Two base branches, `main` holding `lowered` and `release-1` holding `raised`; `GITHUB_BASE_REF=release-1`
- **Expected result:** The first line is `ADVISORY (organisation rules): judged base origin/release-1 hash <hash of the release-1 file>` and the last line is the H2 FAIL (the release branch's raise applied, not `main`'s)
- **Caught if broken:** The default branch always read

### T61: a local run through the real process (AC7)

- **Verifies:** AC7 end to end
- **Precondition:** `GITHUB_BASE_REF` removed from the child's environment, then set to the empty string; head file `raised`
- **Expected result:** Both runs print the T23 lines (every line ending ` (local run)`); no `origin/` text anywhere; git was not used (run with `PATH` holding no `git`, which proves no git call is made on the local path)

### T62: the four named variables change nothing in the real process (AC11)

- **Verifies:** AC11 end to end
- **Precondition:** The T52 setup; baseline run; then `SKIP_RULE_FILE=1`, `CI=true`, `GITHUB_EVENT_NAME=push`, `GITHUB_HEAD_REF=evil/branch` set together
- **Expected result:** Exit code, `stdout` and `stderr` equal the baseline's byte for byte

### T63: which stream holds what, and the order (AC9, rules)

- **Verifies:** AC9 ("the report lines after them") and the streams rule
- **Precondition:** The T46 setup, and the T47 setup
- **Expected result:** In the signed-off run every report line is in `stderr` and `stdout` holds only the two `checkHGates` lines; in the failing unsigned run the `checkHGates` failure text comes before the first `ADVISORY (organisation rules):` line in `stderr`; no report line appears in `stdout` in either run; the pull request comment script is not run by this command
- **Caught if broken:** Report lines on `stdout`, or ahead of `checkHGates`'s own output

---

## Hygiene and regression checks (AC12 and the story's own rules)

| Test | Kind | What it does |
|------|------|--------------|
| T64 | Hygiene (AC12) | Runs `node scripts/check-gate-list.js` as a child process; expects exit code 0 and a last line starting `[check-gate-list] OK:` |
| T65 | Hygiene (AC12) | Reads `governance/check-list.json` (CRLF normalised to LF) and selects the entries to extend by evidence: every entry whose `ci.evidence` has a record of `file` `.github/workflows/assurance-gate.yml` whose `text` contains `'bin/skills', 'validate', '--story'` (the line that spawns `bin/skills validate --story`; 14 at the time of writing, so the test asserts the count equals the count found by a second independent selection, the entries that also cite `continue-on-error: true` at the same file, and that the count is at least 1, never the literal 14); for each selected entry asserts `ci.note` ends with exactly `The same step also prints an advisory report of the organisation's rules judged by the base branch file; it does not fail CI.`, that the sentence appears once, that `ci.enforced` is `false`, and that the note starts with the entry's note in `check-list-before.json` followed by a single space |
| T66 | Regression (AC12, "no other entry changes") | For every entry id present in `tests/fixtures/gac-s10c3b/check-list-before.json` and not selected by T65, asserts the entry in the live file is deeply equal to the old one; for each selected entry asserts every field other than `ci.note` is deeply equal to the old one. Entries added by later stories are ignored (only ids in the old file are compared) |
| T67 | Hygiene (AC12, story statement) | Asserts no `evidence` record of any entry cites `src/enforcement/governance-package.js` or `bin/skills`, so no cited line moves; if a later story adds such a citation this test is revisited |
| T68 | Regression | Runs `node tests/check-gac-s10c1b-cli-thresholds.js`, `node tests/check-gac-s1-check-list.js` and `node tests/check-gac-s10c1a-web-thresholds.js` as child processes; expects exit 0 for each, so the extracted lookup, the new export and `judgeRuleBytes` break none of them |
| T69 | Hygiene (ADR-013, one interpreter) | Reads `bin/skills` (CRLF normalised): asserts it contains `reportOrganisationRules` and a `try`/`catch` around it, and does not require `tenant-rules` or `platform-floors` or call `interpretTenantRules` (no interpretation outside `src/enforcement/`); reads `src/enforcement/governance-package.js` and asserts `interpretTenantRules` is not called there (the interpreter is reached only through `judgeRuleBytes` and `loadWorkingCopyRules`) and that `loadPlatformFloors` is not given a repository root |
| T70 | Hygiene (exports) | Requires `src/enforcement/governance-package.js` and `src/enforcement/working-copy-rules.js`; asserts `reportOrganisationRules` and `checkHGates` are functions exported by the first and `judgeRuleBytes` and `loadWorkingCopyRules` by the second, and that the DoR lookup helper is a function the two report and `checkHGates` paths share (the test calls it through whatever name the build exports, and the builder names it in the test) |
| T71 | Hygiene (workflow untouched, CRLF tolerance) | Reads `.github/workflows/assurance-gate.yml` with CRLF normalised to LF: line 161 is `continue-on-error: true` (indentation ignored), line 180 contains `'bin/skills', 'validate', '--story', storySlug, '--ci'`, and the file contains no `organisation` text; also feeds a CRLF copy of `check-list.json` to T65's selector and asserts the same selection (so Windows checkouts pass) |
| T72 | Hygiene (control) | Removes the added sentence from one selected entry in memory and runs T65's assertion; expects it to fail, so the check can fail |

- **Verifies:** AC12 (T64 to T67, T72) and the rules that no workflow is edited and no rule is interpreted outside `src/enforcement/` (T69 to T71); T68 is a regression guard on earlier stories
- **Caught if broken:** The note on 13 of the 14 entries; an entry changed that should not be; the workflow edited to make the step blocking; `bin/skills` interpreting the file itself
- **Note:** T64, T66 and T68 pass today for the parts that exist and fail the moment the build moves a cited line or changes a note incorrectly; T65 and T72's inner assertion fail until the notes are extended

---

## NFR Tests

### N1: one report adds well under one second

- **NFR addressed:** Performance ("well under 1 second")
- **Measurement method:** Time 20 runs of `reportOrganisationRules` in process (the T1 setup, reader double, real validator) with `process.hrtime`; report the slowest
- **Pass threshold:** The slowest run is under 1000 ms (the story says "well under"; the threshold is a loose upper bound so a loaded machine does not make the check flaky; the median is printed)
- **Tool:** Node assert

### N2: no file text, no network

- **NFR addressed:** Security
- **Measurement method:** Run T1, T9, T12, T18 and a local run with the `canary` file (note `NOTE-CANARY`, unknown key `CANARY-KEY`) as base and as head, and the line-break file; also T46 through the real process with the canary base; search every returned `stdout` and `stderr` string and the child output; the in-process network guard counts calls
- **Pass threshold:** `NOTE-CANARY` and `CANARY-KEY` never appear; every printed value is a hash (64 hexadecimal characters), a reason from the interpreter, an escaped short `given` value, or a fixed sentence; the guard saw no call
- **Tool:** Node assert

### N3: the first line names the version judged and its hash

- **NFR addressed:** Audit
- **Measurement method:** For every row of T1 to T27, read the first line; for the valid-base and repair rows compare the printed hash with the independent SHA-256 over the file bytes and with `hashRuleText` of the same text; also compare it with the hash `bin/skills validate <path> definition-of-ready` prints for the same file (gac-s10c1b's `Organisation rules judged: working copy ... hash <hash>.` line), so one hash identifies the same bytes on both surfaces
- **Pass threshold:** All first lines have the version form; the compared hashes are equal
- **Tool:** Node assert

Accessibility: not applicable (log lines), so no test.

---

## Out of Scope for This Test Plan

- The base branch reader and its own outcomes (gac-s10c3a): only its contract is used here; the reader's tests are in its own plan. The gates view note (gac-s10c4a).
- Editing `.github/workflows/assurance-gate.yml`, making the CI step blocking, changing the pull request comment, judging `definition-complete` in CI (T71 only proves the workflow is unchanged).
- The web and command line thresholds and modes (gac-s10c1a, gac-s10c1b, gac-s10c2) beyond the regression run in T68; the settings display (gac-s10c4a, gac-s10c4b).
- Fork pull requests, code owners protection, any override flag.
- A browser: there is no screen, so no layout, Playwright or design-token test and no B2 item.

---

## Criteria that need a story edit

No criterion is untestable. Notes for the owner and for definition of ready:

1. **Absent base with a head file that is malformed or a folder (T8).** The story says the `not applied` line is printed for "absent base, head file present". Whether a malformed or folder head counts as present is not said. T8 pins "present means any entry that exists, whatever its content". Suggested edit: say so in the Report lines bullet, or say the line is printed only for a valid head.
2. **"The state file is unreadable" is listed as a fault example (Architecture Constraints, C4 bullet) but the report as specified never reads the state file.** `checkHGates` reads it and already tolerates an unreadable one. No test is written for that example. Suggested edit: remove it from the list of examples, or say the report reads the state file.
3. **AC12 "extended to end with" and the separator.** T65 pins one space between the old note and the new sentence. Suggested edit: say "a single space, then".
4. **AC9 "with the report lines after them" crosses two streams.** The SKIP and Results lines are in `stdout` and the report lines are in `stderr`, so "after" means within `stderr` for the failing unsigned case and has no ordering across streams for the signed-off case. T63 tests it that way. Suggested edit: say that the report lines are in `stderr` and follow `checkHGates`'s own `stderr`.
5. **AC4 and an unreadable head other than a folder.** The class names other than `not-a-file` are not stated. T15 pins `read-failed` from the existing loader. Suggested edit: name the classes, or say the loader's class is printed as it is.
6. **AC10b exit code `(1)`.** It is 1 only for a slug that is not signed off; for a signed-off slug with no DoR file `checkHGates` returns the SKIP result (exit 0) before the lookup, and the report then prints the no-DoR line. T51 uses a slug that is not signed off. Suggested edit: "the exit code is that of `checkHGates`" without the number, or add the condition.
7. **The AC3 and T9 expected H2 line depends on the head's other settings.** The `below-floor` head also holds `givenWhenThenMinimum` 4, so the last line is an H2 FAIL; the test says so. No edit needed.
8. **Frozen `checkHGates` literals.** The builder must capture them from the unchanged function before extracting the lookup helper (T41 to T45), and must create `check-list-before.json` before editing the check list. DoR should list both as build steps.

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| Real Actions job log not run | Plain Node cannot run the Assurance Gate check | T46 to T63 run the same command in a real git repository; verification scenario 13 is an optional first-pull-request check |
| The upstream reader is not built | gac-s10c3a builds first | T1 to T45 use the double; T46 to T63 fail until it is merged |
| Windows line endings | A committed file read on Windows may carry CRLF | Every test that reads a committed file normalises CRLF to LF first (T65, T66, T69, T71); the temporary repository sets `core.autocrlf` to `false` |
| `chmod` has no effect on Windows | A permission-denied head cannot be made | T15 stubs `fs.readFileSync` for the head path only |
| Process-level cost | About 18 child processes plus git setup | Each is short; the temporary install is copied once per scenario group |
| Check-list fixture goes stale | Later stories add check-list entries | T66 compares only the ids present in `check-list-before.json` |
| The 2 MB file | Slow to write on a loaded disk | Written once and reused by T18, T19, T20, T58, T59 |
| Unreadable `GITHUB_BASE_REF` shapes (spaces, slashes) | Not specified by the story | Not tested; the ref is passed to the reader as one argument and never to a shell |
