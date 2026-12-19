## Test Plan: Read the rule file from the base branch for the continuous integration report

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c3a.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-19
**Review status:** PASS, run 8 (`review/gac-s10c3a-review-8.md`; 0 HIGH). Run 7 (`review/gac-s10c3a-review-7.md`) findings 7-H1 to 7-M5 are answered in the story. The LOW findings 8-L1 to 8-L5 (review run 8, LOW findings 1 to 5) and 7-L2 (run 7, LOW finding 2) were left for the build and for this test plan; they are handled in the notes at the end.

Tests are specifications written before the code; each is expected to fail until the story is built, except where marked as a regression guard or a control. Abbreviations used here: AC (acceptance criterion), NFR (non-functional requirement), CI (continuous integration), CLI (command line), BOM (byte order mark, the three bytes at the start of some text files), CRLF (the Windows carriage return and line feed line ending), LF (the line feed line ending), DoR (definition of ready), D37 (the injectable adapter rule in `CLAUDE.md`), ADR (architecture decision record), MB (megabyte; here 1 MB is 1048576 bytes), gic-s1 (gate integrity check story 1, which wrote `scripts/read-base-flag.js`). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file as plain Node. **Proposed test file (one file for the story):** `tests/check-gac-s10c3a-base-rules-reader.js` (plain Node, built-in `assert`, same shape as `tests/check-gac-s10c1b-cli-thresholds.js`: a `test(name, fn)` helper, a network guard that counts and blocks `http`, `https` and `net` calls, temporary directories removed on exit, and child processes through `spawnSync`). Tests that read committed files (`bin/skills`, the script and module sources, `governance/check-list.json`, `.github/workflows/assurance-gate.yml`) normalise CRLF to LF before comparing, so Windows checkouts pass. Every temporary git repository the tests build sets `core.autocrlf` to `false` (and `commit.gpgsign` to `false`, and a user name and email) before the first commit, so the bytes a test compares are the bytes it committed (review 7-L2). No Playwright spec: the story has no screen. No journey request is built, so the journey fixture hygiene check (`check-journey-fixture-usage.js`) does not apply.

**Proposed fixture files:** none committed. Every repository, rule file, install copy and large file is written at run time into a temporary folder made with `fs.mkdtempSync` under the operating system temporary directory, and removed on exit. The test does not write into `tests/` or `tests/fixtures/`.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Unresolvable ref exits 2 with nothing on standard output; no `--ref` exits 2 with one line on standard error | 1 (T10) | 3 (T14, T15, T16) | — | — | — | 🟢 |
| AC2 | Base branch without the file exits 1 with nothing on standard output; a fault inside the script (git cannot be started) exits 2, not 1 | 2 (T5, T11) | 3 (T17, T18, T19) | — | — | The "fault in `main`" case needs a preload, see notes | 🟢 |
| AC3 | `run` failing only `git show`, and only the size call, gives `ref-unavailable`; the script exits 2; a real repository with the blob object file removed fails at the size call | 2 (T8, T9) | 1 (T20) | — | — | — | 🟢 |
| AC4 | Plain file, script run from a sub-folder: exit 0, standard output equals the bytes exactly (BOM, invalid UTF-8, no added newline); `readBaseFile` returns `{ outcome: 'bytes', bytes }` with a Buffer | 2 (T4, T13) | 4 (T21, T22, T23, T27) | — | — | — | 🟢 |
| AC5 | Folder, submodule entry or symbolic link: exit 3, nothing on standard output, `readBaseFile` returns `not-a-file` | 1 (T6) | 3 (T24, T25, T26) | — | — | — | 🟢 |
| AC6 | 2 MB file: exit 4, nothing on standard output, `too-large`; exactly 1048576 bytes is read as bytes | 1 (T7) | 3 (T28, T29, T30) | — | — | — | 🟢 |
| AC7 | Unwired `readBaseBranchFile` throws exactly the stated message | 1 (T2) | — | — | — | — | 🟢 |
| AC8 | A child process calls `wireBaseRulesReader(<install dir>)` then `readBaseBranchFile` for two refs and gets each branch's own bytes; `bin/skills` contains the one wiring call | 1 (T3) | 3 (T32, T33, T34) | — | — | The call sits inside the `try` of gac-s10c3b: not testable here, see notes | 🟢 |
| AC9 | The git calls appear once, in `src/enforcement/base-rules-reader.js`; the script calls `readBaseFile` and does not repeat them | — | — | — | — | Hygiene: 2 (T35, T36) | 🟢 |
| Rules outside the ACs | Stdout empty on every failure and one stderr line at most (6-L5); no network; the workflow file is not edited; the earlier base-flag reader is untouched; the check list stays true | — | 1 (T31) | — | — | Hygiene: 5 (T37 to T41) | 🟢 |
| NFR | Performance (four short git calls), security (nothing printed on failure, no network), accessibility and audit not applicable | — | — | — | — | NFR: 3 (N1, N2, N3) | 🟢 |

Test counts by kind: 13 unit (T1 to T13: `readBaseFile` driven through a recording `run` double, plus the injectable setter and the unwired default, with no real git), 21 integration (T14 to T34: the real script as a child process and the real module over real temporary git repositories, and the wiring through a child `node -e` inside a copy of the install), 7 hygiene or regression checks (T35 to T41), 3 NFR tests (N1 to N3), 0 end-to-end. T1 to T41 are the numbered tests (13 + 21 + 7 = 41); the NFR tests are N1 to N3.

### How a deliberately broken implementation is caught

| AC | Broken implementation | Test that fails |
|----|----------------------|-----------------|
| AC1 | A missing `--ref` falls back to a default branch, so a local run reads the wrong branch | T14 runs with no `--ref` and asserts exit 2, empty standard output and exactly one standard error line |
| AC1 | `--ref -x` reaches git as an option | T15 asserts exit 2 and empty standard output for a ref starting with a dash |
| AC1 | An unresolvable ref reported as `absent` (exit 1) | T16 asserts exit 2, T10 asserts the outcome name |
| AC2 | Absent reported as exit 0 with empty output, or as exit 2 | T17 asserts exit 1 and empty standard output |
| AC2 | A crash inside the script exits 1 (read as `absent`) | T18 (git not startable) and T19 (a reader that throws, through a preload) assert exit 2 |
| AC2 | A process that did not start (null `status`) treated as success | T11 makes each call report a null status and asserts `ref-unavailable` |
| AC3 | `git show` failure ignored, so empty bytes are returned | T8 fails only that call and asserts `ref-unavailable` |
| AC3 | The size call failure ignored | T9 fails only the size call; T20 removes the real blob object |
| AC3 | A garbled size (not a number) compared as `NaN`, falling through to `git show` | T12 returns `''`, `abc` and `12x` as the size and asserts `ref-unavailable` and that `show` was never called |
| AC4 | The file decoded to a string and written back, which damages a BOM or invalid UTF-8 | T13 (Buffer from the double, byte-equal) and T21 (BOM and `0xFF 0xFE` bytes through the real script) |
| AC4 | A newline added by `console.log` | T21 asserts the standard output length equals the file length for a file that does not end in a newline |
| AC4 | `ls-tree` run without `--full-tree`, so from a sub-folder the answer is empty and read as `absent` | T4 asserts the exact arguments; T21 runs from a sub-folder |
| AC4 | Line endings converted in the repository or on output | T22 commits CRLF text and asserts CRLF comes out |
| AC5 | A folder read as a file, or a submodule reported `absent` (the `cat-file -e` trap, 7-H1) | T24 and T25 assert exit 3; T6 asserts the mode table |
| AC5 | A symbolic link read as its link text | T26 asserts exit 3 |
| AC5 | The executable mode `100755` refused | T27 and T6 assert it is read as bytes |
| AC6 | The 1 MB limit off by one, or no limit | T7 (1048576, 1048577), T29 and T30 |
| AC6 | The output limit of the git call turns a large file into `ref-unavailable` | T28 (2 MB) asserts exit 4, not 2 |
| AC7 | A silent default returning null or undefined | T2 asserts the exact thrown message |
| AC8 | Wiring assigned but the wired function ignores the ref | T32 asserts two different refs return two different, individually correct byte results |
| AC8 | The wiring is not installed by the helper, or is global to the wrong root | T33 calls it with a different repository root and asserts the result follows that root |
| AC8 | `bin/skills` wiring line missing or doubled | T34 asserts exactly one call, inside the `--ci` branch |
| AC9 | The script repeats the git calls | T35, T36 assert `ls-tree` is in exactly one file under `scripts/` and `src/enforcement/` and the script holds none of the git words |

---

## Coverage gaps

No acceptance criterion is left without an automated test. No criterion depends on browser layout, so no gap carries the `CSS-layout-dependent` type.

| Gap | AC | Gap type | Reason | Handling |
|-----|----|----------|--------|----------|
| The wiring call lies inside the `try`/`catch` that gac-s10c3b puts around the report (8-L1) | AC8 | Untestable-by-nature in this story | The `try` does not exist until gac-s10c3b; this story only adds the one line | T34 asserts the line is present once in the `--ci` branch and before `checkHGates`. gac-s10c3b's test plan owns the `try` position |
| A real pull request run on the real workflow | all | External-dependency | The workflow is not edited here and the report is gac-s10c3b | Not tested; the real temporary git repositories stand in for the base branch |
| The script's repository root when run from outside the install | AC4 | Untestable-by-nature as written | The story says every git call runs with `cwd` set to "the repository root the reader was given" but not how the script chooses that root (the install directory, or the current directory) | T21 runs the script from a sub-folder of a repository that holds the install copy, which gives the same answer under both readings. See the notes |
| Reading the file on a case-insensitive file system or with non-ASCII paths | none | Untestable-by-nature as written | The story is silent | No test written |

---

## Test Data Strategy

**Source:** Synthetic. Every rule file, repository and large file is generated by the test. No real data, no network.
**PCI/sensitivity in scope:** No
**Availability:** Available now (git is on the path; the module and the script are built by this story)
**Owner:** Self-contained

**Recording `run` double:** `function recorder(plan)` returns `{ run, calls }` where `run(args, cwd)` appends `{ args, cwd }` to `calls` and answers from `plan`, a function of the argument list that returns `{ status, stdout }`. The defaults model a healthy plain file: `rev-parse` gives status 0; `ls-tree` gives `100644 blob <sha>\t<path>\0` as a Buffer; `cat-file -s` gives `12\n`; `show` gives a Buffer. A test overrides exactly one call to make exactly one call fail.

**Temporary repositories** are built by a helper `mkRepo()`: `git init`, then `git config core.autocrlf false`, `git config user.name`, `git config user.email`, `git config commit.gpgsign false`; branches are named explicitly with `git checkout -b`. Files are written as Buffers and committed with `git add` and `git commit`. A submodule entry is made with `git update-index --add --cacheinfo 160000,<commit sha>,<path>` (no network, no `.gitmodules` needed); a symbolic link entry with `git hash-object -w --stdin` of the text `target` followed by `git update-index --add --cacheinfo 120000,<blob sha>,<path>` (this works on Windows with no real link); an executable entry with `--cacheinfo 100755,...`; a folder entry by committing `governance/tenant-rules.json/inner.json`.

**Install copy** (for the script and the wiring tests): the test copies `bin`, `src/enforcement`, `scripts` and `governance` from the real repository into the temporary repository (so `scripts/read-base-rules.js` and `src/enforcement/base-rules-reader.js` are included), exactly as `tests/check-gac-s10c1b-cli-thresholds.js` does. The copy itself is committed on the branches only where the test needs the install to be part of the repository; the rule files under test are always written at `governance/tenant-rules.json` or at the path a test names.

**Byte samples:**

| Name | Bytes | Used by |
|------|-------|---------|
| `plain` | `{"schemaVersion":1}` followed by one LF | T21 |
| `bom-binary` | `EF BB BF` then `{` then `FF FE 00 80` then `}`, with no trailing newline | T13, T21 |
| `crlf` | `{`, CRLF, `"schemaVersion":1`, CRLF, `}` | T22 |
| `canary` | a rule file text containing the word `FILE-TEXT-CANARY` | N2 |
| `limit` | 1048576 bytes of `a` | T29 |
| `over` | 1048577 bytes of `a`, and a 2 MB file | T28, T30 |

### Data requirements per AC

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1, AC2 | A repository with no rule file on one branch; an install copy | Synthetic | None | |
| AC3 | A repository whose blob object is deleted (the read-only attribute is cleared first on Windows, 8-L5) | Synthetic | None | The blob path is found with `git rev-parse <ref>:<path>`; the loose object file is `.git/objects/<first two characters>/<rest>`. No `git gc` runs, so the object stays loose |
| AC4 | `plain`, `bom-binary`, `crlf` | Synthetic | None | The expected value is the bytes the test wrote, read back from the same blob with `git cat-file blob` |
| AC5 | A folder, a gitlink, a link entry, an executable file | Synthetic | None | |
| AC6 | `limit`, `over`, 2 MB | Synthetic | None | Written with `Buffer.alloc` |
| AC7, AC8 | A fresh `require` of the module per test (deleted from `require.cache`); two branches `branch-a` and `branch-b` with different rule files | Synthetic | None | |
| AC9 | The source files, read with CRLF normalised to LF | Repository files | None | Read only |

### PCI / sensitivity constraints

None. The `canary` text is asserted absent from standard output and standard error on every failure outcome (N2).

### Gaps

None beyond the table above.

---

## Unit Tests

Each requires `src/enforcement/base-rules-reader.js` fresh (deleted from `require.cache` first) and calls `readBaseFile(ref, path, cwd, run)` with the recording double, so no real git process runs.

### T1: the module and the script exist and export the contract (before the build, they do not)

- **Verifies:** AC9 and the touchpoints; the "fails before code" control
- **Precondition:** Before the build `src/enforcement/base-rules-reader.js` and `scripts/read-base-rules.js` do not exist (confirmed when this plan was written: no file of either name is in the repository, and no production module mentions `readBaseFile`)
- **Action:** `require` the module
- **Expected result:** After the build, the export has the four functions `readBaseFile`, `readBaseBranchFile`, `setReadBaseBranchFile` and `wireBaseRulesReader`, and `scripts/read-base-rules.js` exists. Before the build the `require` throws with code `MODULE_NOT_FOUND`, which is the expected failing state of the whole file (every later test then fails with the same reason, not with a syntax error)
- **Caught if broken:** A missing export or a renamed one

### T2: the unwired default throws the exact message (AC7)

- **Verifies:** AC7 and D37 (stub defaults must throw)
- **Precondition:** A fresh module, no setter called
- **Action:** `readBaseBranchFile('origin/master', 'governance/tenant-rules.json')`
- **Expected result:** It throws an `Error` whose message equals exactly `Adapter not wired: readBaseBranchFile. Call setReadBaseBranchFile() with a real implementation before use.` (full string equality); it does not return `undefined`, `null` or an outcome
- **Caught if broken:** A silent stub, or a different message

### T3: the setter replaces the default and the call delegates (AC8, unit side)

- **Verifies:** AC8 and D37
- **Precondition:** A fresh module; a spy function that records its arguments and returns `{ outcome: 'absent' }`
- **Action:** `setReadBaseBranchFile(spy)`, then `readBaseBranchFile('r1', 'p1')`; then set a second spy and call again
- **Expected result:** The first call reaches the spy with exactly `('r1', 'p1')` and returns the spy's value unchanged; after the second setter the second spy is used and the first receives no more calls
- **Caught if broken:** The setter stores nothing, or the arguments are swapped or changed

### T4: the four git calls, in order, with the right arguments (AC4, 8-M1)

- **Verifies:** the architecture bullet "The git calls, in order"; AC4 (the answer is the same wherever the script runs)
- **Precondition:** The healthy recording double; `cwd` is the text `/repo-root`
- **Action:** `readBaseFile('origin/main', 'governance/tenant-rules.json', '/repo-root', run)`
- **Expected result:** Exactly four calls in this order: (1) `rev-parse --verify --quiet origin/main^{commit}`; (2) `ls-tree -z --full-tree origin/main -- governance/tenant-rules.json`; (3) `cat-file -s origin/main:governance/tenant-rules.json`; (4) `show origin/main:governance/tenant-rules.json`; the `cwd` argument of every call is `/repo-root`; the result outcome is `bytes`
- **Caught if broken:** A missing `--full-tree` (empty answer from a sub-folder read as `absent`), a missing `-z`, a different order, or a call run in the wrong folder

### T5: an empty `ls-tree` answer is `absent` and stops there (AC2)

- **Verifies:** AC2 (the unit side of "base branch without the file")
- **Precondition:** The double returns an empty Buffer for `ls-tree`
- **Expected result:** The result is exactly `{ outcome: 'absent' }`; only two calls were made (no size call, no `show`)
- **Caught if broken:** An `absent` reached by comparing the failure of a later call

### T6: the mode decides the outcome (AC5)

- **Verifies:** AC5 and the 7-H1 fix
- **Precondition:** The double returns the entry with each mode in turn: `100644`, `100755`, `040000`, `160000`, `120000`
- **Expected result:** `100644` and `100755` continue to `bytes`; `040000`, `160000` and `120000` each give exactly `{ outcome: 'not-a-file' }` with no size call and no `show` call; the first field of the entry is read by splitting on the first space, and the tab and path after it are not used to decide
- **Caught if broken:** A submodule or link treated as a file, or as `absent`

### T7: the size limit and its edge (AC6)

- **Verifies:** AC6
- **Precondition:** The double returns the size text `1048576\n`, `1048577\n` and `2097152\n` in turn
- **Expected result:** `1048576` gives `bytes` (the `show` call is made); `1048577` and `2097152` give exactly `{ outcome: 'too-large' }` and `show` is never called
- **Caught if broken:** An off-by-one on the limit, a limit of 10240 (the interpreter's own limit), or `show` run before the size is known

### T8: only `git show` fails (AC3, first case)

- **Verifies:** AC3
- **Precondition:** The double fails the `show` call (status 128) and passes every other call
- **Expected result:** Exactly `{ outcome: 'ref-unavailable' }`; the result has no `bytes` key
- **Caught if broken:** The failure ignored and empty bytes returned

### T9: only the size call fails (AC3, second case)

- **Verifies:** AC3
- **Precondition:** The double fails the `cat-file -s` call (status 128) and passes every other call
- **Expected result:** Exactly `{ outcome: 'ref-unavailable' }`; `show` was not called
- **Caught if broken:** A failed size read treated as size zero

### T10: an unresolvable ref, and a failing `ls-tree` (AC1)

- **Verifies:** AC1 (unit side)
- **Precondition:** First the double fails `rev-parse` (status 1); then it passes `rev-parse` and fails `ls-tree` with a non-zero status
- **Expected result:** Both give exactly `{ outcome: 'ref-unavailable' }`; in the first case only one call was made
- **Caught if broken:** A failing `ls-tree` read as an empty answer, which would be `absent`

### T11: a process that did not start is a failure of that call (8-L2)

- **Verifies:** the note in 8-L2 ("the `run` wrapper treats a null `status` as a failure of that call")
- **Precondition:** For each of the four calls in turn, the double returns `{ status: null, stdout: null }` and passes the others
- **Expected result:** Each of the four cases gives exactly `{ outcome: 'ref-unavailable' }`; none gives `absent` and none throws
- **Caught if broken:** `status` null compared with zero by a loose test so the failure passes as success. This test pins the reading proposed in 8-L2, which is not stated as an AC

### T12: a size that is not a number (8-L3)

- **Verifies:** the note in 8-L3 ("non-numeric size output is `ref-unavailable`")
- **Precondition:** The size call succeeds (status 0) with the text `` (empty), `abc`, `12x` and `-5`
- **Expected result:** Each gives exactly `{ outcome: 'ref-unavailable' }` and `show` is never called
- **Caught if broken:** `NaN` compared with the limit so the flow falls through to `git show`. The text `-5` is included so a negative size is not accepted either

### T13: bytes come back as a Buffer, unchanged (AC4)

- **Verifies:** AC4
- **Precondition:** The double returns the `bom-binary` bytes as a Buffer from `show`
- **Expected result:** The result is `{ outcome: 'bytes', bytes }`; `Buffer.isBuffer(bytes)` is true; `bytes.equals(expected)` is true; the first three bytes are `EF BB BF`; the result's `bytes` is not a string
- **Caught if broken:** A decode to text and back, which turns `FF FE` into replacement characters

---

## Integration Tests

Each builds a real temporary git repository with `mkRepo()` and runs the real script as a child process (`process.execPath` with the script path, so no shell is involved) from the install copy, or calls the real module with the temporary repository as the third argument.

### T14: no `--ref` is a usage error (AC1)

- **Verifies:** AC1 ("Given no `--ref`")
- **Action:** `node scripts/read-base-rules.js` with no arguments, and again with only `--file governance/tenant-rules.json`
- **Expected result:** Exit status 2; standard output empty; standard error holds exactly one non-empty line
- **Caught if broken:** A default ref, so a local run reads a branch the person did not choose

### T15: a ref that starts with a dash is a usage error (8-L3)

- **Verifies:** the note in 8-L3 ("a `--ref` beginning with `-` is a usage error exiting 2")
- **Action:** `--ref -x`, and `--ref --version`
- **Expected result:** Exit status 2 and empty standard output for both (git's own version text is never printed)
- **Caught if broken:** The value reaching git as an option. Pins the reading proposed in 8-L3, which is not an AC

### T16: an unresolvable ref (AC1)

- **Verifies:** AC1
- **Action:** `--ref origin/no-such-branch` in a repository with one branch
- **Expected result:** Exit 2; standard output empty
- **Caught if broken:** Exit 1 (read as `absent`) or any output

### T17: a base branch without the file (AC2)

- **Verifies:** AC2
- **Precondition:** A repository whose branch `base` holds other files but no `governance/tenant-rules.json`
- **Action:** `--ref base`
- **Expected result:** Exit 1; standard output empty
- **Caught if broken:** Exit 0 with empty output, which would read as an empty file

### T18: git cannot be started (AC2, the fault case)

- **Verifies:** AC2 ("a fault inside the script (for example `git` cannot be started)")
- **Precondition:** The child process environment has `PATH` set to an empty temporary folder; the script is run by absolute path to the Node binary
- **Action:** `--ref base`
- **Expected result:** Exit 2, not 1; standard output empty
- **Caught if broken:** The failure mapped to `absent`

### T19: a fault inside `main` exits 2 (AC2, 8-L2)

- **Verifies:** AC2 ("Any fault inside the command line exits 2, never 1")
- **Precondition:** A preload file in the temporary folder requires the module and replaces `readBaseFile` with a function that throws; the child is `node -r <preload> scripts/read-base-rules.js --ref base`
- **Expected result:** Exit 2; standard output empty; standard error has at most one line and it does not contain the stack text of any file path outside the install copy (a short message only)
- **Caught if broken:** An uncaught exception gives exit 1 in some Node versions or an unhandled default; a missing top-level guard. This route needs no test hook in production code, which is why a preload is used (8-L2 allowed either an environment hook or a throwing reader)

### T20: a missing blob object (AC3, real repository)

- **Verifies:** AC3 ("a real repository whose blob object file is removed, which fails at the size call")
- **Precondition:** A committed file; its blob id found with `git rev-parse base:governance/tenant-rules.json`; the loose object file cleared of its read-only attribute (`fs.chmodSync(file, 0o666)`) and deleted; no `git gc` has run
- **Action:** The script with `--ref base`, and `readBaseFile` called directly on the same repository
- **Expected result:** The script exits 2 with empty standard output; `readBaseFile` returns exactly `{ outcome: 'ref-unavailable' }`
- **Caught if broken:** A missing object read as `absent`, or as an empty file. On Windows the read-only attribute must be cleared first or the deletion fails for the wrong reason (8-L5)

### T21: a plain file, from a sub-folder, byte for byte (AC4)

- **Verifies:** AC4
- **Precondition:** `bom-binary` committed at `governance/tenant-rules.json` on `base`; a sub-folder `governance/deep` exists in the install copy
- **Action:** Run the script with the current directory set to that sub-folder, `--ref base`; also run it from the repository root; also call `readBaseFile('base', 'governance/tenant-rules.json', repoRoot)`
- **Expected result:** Exit 0 from both folders; the captured standard output Buffer equals `bom-binary` exactly (same length, same bytes; no trailing newline added; the BOM present); `readBaseFile` returns `outcome` `bytes` with a Buffer equal to the same bytes
- **Caught if broken:** A newline added, the BOM stripped, the bytes decoded, or an empty answer from a sub-folder

### T22: line endings are not converted (AC4, 7-L2)

- **Verifies:** AC4 and the temporary-repository setting `core.autocrlf` false
- **Precondition:** The `crlf` text committed
- **Action:** The script with `--ref base`
- **Expected result:** Standard output equals the CRLF bytes exactly (the carriage return bytes are present)
- **Caught if broken:** A conversion by the repository settings or by text mode on standard output

### T23: the default file and the `--file` option (AC4, command line)

- **Verifies:** the command line text (`--file` defaults to `governance/tenant-rules.json`)
- **Precondition:** Two different files on `base`: `governance/tenant-rules.json` and `other/rules.json`
- **Action:** Run with no `--file`, then `--file other/rules.json`
- **Expected result:** The first prints the first file's bytes; the second prints the second file's bytes
- **Caught if broken:** The option ignored, or a wrong default

### T24: a folder at the path (AC5)

- **Verifies:** AC5
- **Precondition:** `governance/tenant-rules.json/inner.json` committed, so the path is a folder
- **Action:** The script with `--ref base`, and `readBaseFile`
- **Expected result:** Exit 3; standard output empty; `readBaseFile` returns exactly `{ outcome: 'not-a-file' }`
- **Caught if broken:** The folder read as a file or as `absent`

### T25: a submodule entry at the path (AC5, 7-H1)

- **Verifies:** AC5 and the 7-H1 fix (a submodule is not `absent`)
- **Precondition:** An entry made with `git update-index --add --cacheinfo 160000,<commit sha>,governance/tenant-rules.json` and committed
- **Action:** The script with `--ref base`, and `readBaseFile`
- **Expected result:** Exit 3, not 1; standard output empty; `not-a-file`
- **Caught if broken:** `cat-file -e` used to test existence, which fails for a submodule and so reports it absent

### T26: a symbolic link at the path (AC5)

- **Verifies:** AC5
- **Precondition:** An entry made with `--cacheinfo 120000,<blob sha of the text target>,governance/tenant-rules.json`, committed
- **Action:** The script and `readBaseFile`
- **Expected result:** Exit 3; standard output empty; `not-a-file` (the link text `target` is never printed)
- **Caught if broken:** The link text read and judged as the rule file

### T27: an executable file is a file (AC4, mode 100755)

- **Verifies:** the mode list in the story (`100644` or `100755` continue)
- **Precondition:** The `plain` file committed with `--cacheinfo 100755,...`
- **Action:** The script
- **Expected result:** Exit 0 and the bytes unchanged
- **Caught if broken:** Only `100644` accepted

### T28: a 2 MB file (AC6)

- **Verifies:** AC6
- **Precondition:** 2097152 bytes of `a` committed
- **Action:** The script and `readBaseFile`
- **Expected result:** Exit 4, not 2; standard output empty; `too-large`
- **Caught if broken:** The default output limit of the git call making this `ref-unavailable`, which gac-s10c3b would report as "re-run this job"

### T29: exactly 1048576 bytes is read (AC6)

- **Verifies:** AC6 ("Given a base file of exactly 1048576 bytes, Then it is read as bytes")
- **Precondition:** `limit` committed
- **Action:** The script (the test captures standard output with a larger `maxBuffer` than the file) and `readBaseFile`
- **Expected result:** Exit 0; standard output length 1048576 and equal to the file; `readBaseFile` returns `bytes` with a Buffer of that length
- **Caught if broken:** A limit that rejects its own limit, or a read buffer too small for the largest allowed file

### T30: 1048577 bytes is one over (AC6)

- **Verifies:** AC6 (the other side of the edge)
- **Precondition:** `over` (1048577 bytes) committed
- **Action:** The script
- **Expected result:** Exit 4; standard output empty
- **Caught if broken:** An off-by-one in the other direction

### T31: every failure prints nothing on standard output and one line at most on standard error (6-L5)

- **Verifies:** the exit code table: each of the last four exits "prints nothing on standard output (one line on standard error is permitted)"
- **Precondition:** The repositories of T16, T17, T24 and T28
- **Action:** Run each script call and capture both streams
- **Expected result:** Standard output is empty for exit codes 1, 2, 3 and 4; standard error has at most one line each; the exit codes are 2, 1, 3 and 4 respectively, so every code is distinct
- **Caught if broken:** A print of the path, the link text or the file text

### T32: the wiring is behaviourally correct (AC8, D37 rule 4)

- **Verifies:** AC8 and the D37 wiring test rule (an observable, differentiating outcome, not a function reference)
- **Precondition:** The install copy in a temporary repository with two branches `branch-a` and `branch-b` whose `governance/tenant-rules.json` files hold different bytes (`{"schemaVersion":1,"note":"A"}` and `{"schemaVersion":1,"note":"B"}`); the child process runs with that folder as the current directory of the install
- **Action:** A child `node -e` inside the temporary install that requires `./src/enforcement/base-rules-reader.js`, calls `wireBaseRulesReader(<install dir>)`, then calls `readBaseBranchFile('branch-a', 'governance/tenant-rules.json')` and the same for `branch-b`, and prints both results as JSON with the bytes in hexadecimal
- **Expected result:** Two results, each `bytes`; the first equals branch A's file bytes and the second equals branch B's; the two are not equal to each other; neither equals the working copy file text (so the working tree is never what is read)
- **Caught if broken:** A wiring that always reads one branch, reads the working tree, or ignores the ref

### T33: the wiring follows the root it is given, and unknown refs say so (AC8)

- **Verifies:** AC8 and D37 rule 4
- **Precondition:** As T32; a second temporary repository `other` with a different file on a branch also called `branch-a`
- **Action:** In the same child process: call `readBaseBranchFile` before any wiring (expected to throw); call `wireBaseRulesReader(<other dir>)` and read `branch-a`; call `wireBaseRulesReader(<install dir>)` again and read `branch-a`; read `no-such-ref`
- **Expected result:** The first call throws the unwired message; the second returns the `other` repository's bytes; the third returns the install repository's bytes (the two differ); the unknown ref gives exactly `{ outcome: 'ref-unavailable' }`
- **Caught if broken:** A root captured once, or an unknown ref turned into `absent`

### T34: `bin/skills` holds the one wiring call, in the `--ci` branch (AC8)

- **Verifies:** AC8 ("and `bin/skills` contains the one wiring call") and the architecture bullet naming where
- **Precondition:** The text of `bin/skills`, CRLF normalised to LF
- **Action:** Count `wireBaseRulesReader(`; find its position relative to the `if (hasCI && storyIdx !== -1) {` line, the `} else {` that follows it, and the `checkHGates(` call. Then run `node bin/skills` with no subcommand and with `validate`
- **Expected result:** Exactly one occurrence; it lies after the opening of the `--ci` branch, before `checkHGates(` and before the `else`; the argument is the `repoRoot` the branch already built (`path.resolve(__dirname, '..')`); the unchanged usage exits (no subcommand and `validate` with fewer than two arguments) still print their usage lines and exit 1
- **Caught if broken:** The line missing, doubled, or placed in the other validate branch. This is the weaker, source-read companion of T32 and is named so in the story

---

## Hygiene and regression checks

| Test | Kind | What it does |
|------|------|--------------|
| T35 | Hygiene (AC9) | Reads every `.js` file directly under `scripts/` and `src/enforcement/` (CRLF normalised). Asserts the text `ls-tree` appears in exactly one file and that file is `src/enforcement/base-rules-reader.js`; that the same file holds the words `rev-parse`, `cat-file` and `show`; and that `scripts/read-base-rules.js` contains none of `ls-tree`, `cat-file`, `rev-parse`, `child_process` and `spawnSync`, but does contain `readBaseFile` |
| T36 | Hygiene (AC9, layering, 7-M5) | Asserts no file under `src/` requires anything from `scripts/` (no `require` whose path contains `scripts/`), and that `src/enforcement/base-rules-reader.js` requires only built-in modules (`child_process`, and optionally `path` and `fs`). Asserts `scripts/read-base-rules.js` requires the module by a path under `src/enforcement/` |
| T37 | Hygiene (no network) | The network guard (blocking `http`, `https` and `net`) reports zero calls after every other test has run; the source of the module and the script contain no `require` of `http`, `https`, `net`, `dns` or `tls` |
| T38 | Regression (workflow not edited) | Reads `.github/workflows/assurance-gate.yml` (CRLF normalised) and asserts it does not contain `read-base-rules`; runs `node tests/check-gic-s1-base-flag.js` and `node tests/check-gic-s1-workflows.js` as child processes and expects exit 0 for each, so `scripts/read-base-flag.js` and the workflow are untouched in behaviour |
| T39 | Regression (check list) | Runs `node scripts/check-gate-list.js` as a child process; expects exit code 0 and last line `OK`, so the one added line in `bin/skills` moves no cited line |
| T40 | Regression (command line tests) | Runs `node tests/check-gac-s10c1b-cli-thresholds.js` as a child process and expects exit 0, so the `bin/skills` edit leaves the working-copy report untouched |
| T41 | Hygiene (CRLF tolerance, control) | Takes the real `bin/skills` text, converts it to CRLF in memory, and applies T34's counting and position logic through the same `norm` helper; expects the same answers as for the LF text, so the source-reading tests pass on a CRLF checkout |

- **Verifies:** AC9 (T35, T36); no-network and the touchpoint list (T37, T38); the architecture bullet "`node scripts/check-gate-list.js` is run unchanged" (T39); the `bin/skills` edit does not disturb its neighbours (T40); the statement that tests reading committed files tolerate CRLF checkouts (T41)
- **Caught if broken:** A second copy of the git calls in the script (T35); a production module requiring from `scripts/`, which the runtime image does not hold (T36); a network call (T37); an edit of the workflow (T38); a cited line moved (T39)
- **Note:** T38 to T40 pass today as regression guards and fail only if the build breaks them. T35 and T36 fail today because the module does not exist.

---

## NFR Tests

### N1: four short git calls

- **NFR addressed:** Performance ("four short `git` calls; well under 1 second")
- **Measurement method:** From the recording double, count the calls for a successful read (exactly four) and for each failure outcome (no more than four, in the order of the story); for a real small file through the script, record the elapsed time
- **Pass threshold:** Call counts as stated; elapsed time for the small file under 5 seconds (a generous bound for a slow Windows machine; the story's figure is 1 second and is not asserted as a hard limit because process start time varies)
- **Tool:** Node assert with `Date.now()`

### N2: nothing printed on any failure, no file text anywhere but the success case

- **NFR addressed:** Security ("the script prints only the bytes it was asked for, and nothing on any failure")
- **Measurement method:** Commit the `canary` file as a folder, a link target, an over-size file (the canary text repeated past 1 MB), and as an unreachable ref; run the script for each, capture both streams
- **Pass threshold:** The text `FILE-TEXT-CANARY` appears in neither standard output nor standard error for any failure exit; for the success case it appears only on standard output
- **Tool:** Node assert

### N3: no network call

- **NFR addressed:** Security ("no network call")
- **Measurement method:** The in-process network guard counts calls during the unit and integration tests that run in the test process; the child processes run with an environment that has no proxy variables
- **Pass threshold:** Zero network calls counted; no network module required by the module or the script (T37)
- **Tool:** Node assert

Accessibility: not applicable (no screen). Audit: not applicable (reading only).

---

## Out of Scope for This Test Plan

- Judging the bytes, the decision table, the report lines and the exit code of the validator (gac-s10c3b), including the position of the wiring call inside its `try`/`catch`.
- Editing `.github/workflows/assurance-gate.yml`; making CI blocking; fork pull requests; any override flag.
- Reading the head or checked-out file (gac-s10c1b, merged).
- A real hosted pull request run.

---

## Criteria that need a story edit

No criterion is untestable. Notes for the owner, for definition of ready and for the builder:

1. **AC9 as worded in review 8-L4 would fail on today's repository.** 8-L4 suggests asserting "the text `cat-file` appears in exactly one file under `scripts/` and `src/enforcement/`". `scripts/read-base-flag.js` (gic-s1) and `scripts/check-design-tokens.js` already contain `cat-file`, so that wording can never pass. T35 uses `ls-tree` instead (it appears nowhere in those folders today) and also checks that the script holds none of the git words. Suggested edit: reword AC9 to say "`ls-tree`".
2. **The script's repository root is not stated.** The story says each git call runs with `cwd` set to "the repository root the reader was given" but not how the script chooses it (its own install directory, as `bin/skills` does with `path.resolve(__dirname, '..')`, or the current directory). T21 passes under either reading, but gac-s10c3b will depend on the answer. Suggested edit: one sentence in the command line text, preferably the install directory so a local run from a sub-folder cannot read a different repository.
3. **8-L2, 8-L3 and the 7-L2 reading are not ACs.** The null `status` reading (T11), the non-numeric size reading and the dash-leading `--ref` reading (T12, T15) are pinned by tests from the review notes; if DoR does not add them to the ACs they remain tests only. The test that makes `main` throw (T19) uses a preload file, so no test hook is needed in production code.
4. **8-L1: the wiring call inside the `try`.** Not testable here (see Coverage gaps); T34 only proves the call is present once in the `--ci` branch before the report.
5. **8-L5 (Windows):** T20 clears the read-only attribute on the loose blob before deleting it. If the builder's git version stores the blob in a pack, the test must run `git repack -d` check in reverse: it asserts the loose file exists first, and fails with a clear message otherwise, so a packed object is not mistaken for a passing deletion.
6. **Builder notes handed over (7-L and 8-L):** (a) wiring call placement: one line inside the `--ci` branch, inside gac-s10c3b's `try`; (b) `--ref` beginning with a dash exits 2; (c) a non-numeric size is `ref-unavailable`; (d) a null `status` from `spawnSync` is a failed call; (e) exits 1, 3 and 4 are new and nothing reads them yet; (f) `main` writes `process.stdout.write(bytes)` with no newline; (g) every temporary repository in tests sets `core.autocrlf` false.

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| `try`/`catch` position of the wiring call | Does not exist until gac-s10c3b | T34 asserts presence and branch; gac-s10c3b's plan owns the rest |
| Windows file attributes and line endings | A loose git object is read-only on Windows; a committed file may carry CRLF | T20 clears the attribute; T41 and the `core.autocrlf` setting handle line endings |
| Packed objects in the removal test | A garbage collection would pack the blob | T20 asserts the loose object exists before deleting it |
| Large-file tests slow or memory heavy | 2 MB and 1 MB files | Sizes are small by test standards; the files are written with `Buffer.alloc` |
| Git version differences in `ls-tree --full-tree` or `-z` | The environment's git is the one under test | T4 asserts the exact arguments; T21 and T25 run them for real |
| Existing tests that count files under `scripts/` | A new script is added | T39 and T40 run the existing checks unchanged |
