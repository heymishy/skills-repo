## Test Plan: List the work in a connected repository's state file and open it on the status page

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s17b.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e2-see-what-was-applied.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-21
**Review status:** PASS, run 2 (`review/gac-s17b-review-2.md`; 0 HIGH, 0 MEDIUM). Run 1 findings 1-M1 to 1-M3 were applied; 1-L1 is owner confirmation C6.

Tests are specifications written before the code. Abbreviations: AC (acceptance criterion), NFR (non-functional requirement), DoR (definition of ready), JSON (JavaScript object notation).

**Proposed test file (one new):** `tests/check-gac-s17b-repo-work.js` (plain Node, built-in `assert`, local `test(name, fn)` collector, `NODE_ENV=test` restored in a `finally`). It requires `src/web-ui/modules/repo-work.js` (new), `src/web-ui/routes/gates.js` and `src/web-ui/modules/product-rollup.js`. Product lookup uses the injectable `deps` or the fake database; the state read uses doubles of the two wired adapters (`setPipelineStateFetchAdapter`, `setPipelineStateBlobFetchAdapter`) and goes through the real `fetchPipelineState`.

**Mock-shape rule (CLAUDE.md):** every state-file double returns the real shape the adapters return: a contents interface object `{ content: <base64 of the text>, encoding: 'base64', size: <real byte length>, sha: '<40 hex>' }`, and a blob object `{ content: <base64>, encoding: 'base64', size, sha }`, copied from the shape documented in `adapters/pipeline-state-fetch-adapter.js`. A test (T9) feeds the truncation case: contents `size` larger than the decoded content, then the blob double supplies the whole file.

**Rules that shape every test here:** live source; CRLF normalised before text matching; the file well under 30 seconds alone (the 500 story case is one test); no network; no real timer longer than 100 milliseconds (the 8 second limit is tested with the injectable `setTimer` seam, as gac-s10b2b2 tests the 1.7 second one); never the full suite in a worktree.

**Existing tests that must be run alone before the pull request:** `tests/check-gac-s2-gates-view.js`, `tests/check-gac-s10b2b1-*.js` and `tests/check-gac-s10c4a-gates-settings.js` and `tests/check-gac-s10c4b-gates-states.js` (the gates view gains one link), the product rollup tests (`grep -l product-rollup tests/*.js`, each alone), `tests/check-gac-s5a-work-status.js`, and `node scripts/check-design-tokens.js --base origin/master` on each edited source file.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | List of features and stories with name, track, stage and links; cap of 200; no product with a repository | 3 (T1 to T3) | 2 (T4, T5) | - | - | - | green |
| AC2 | A story's status page: stages from the evidence table, `Current`, recorded checks | 3 (T6 to T8) | 1 (T9) | - | - | - | green |
| AC3 | Evidence table: `Not recorded as passed`; `Passed, checks not recorded` | 4 (T10 to T13) | - | - | - | - | green |
| AC4 | Short track: Review not applicable | 2 (T14, T15) | - | - | - | - | green |
| AC5 | Unreadable file classes in words, nothing passed, time limit, size | 3 (T16 to T18) | 4 (T19 to T22) | - | - | - | green |
| AC6 | Not found or not visible; private repositories untested statement | - | 2 (T23, T24) | - | script scenario 7 (staging, real private repository) | Cannot be proved in tests: real GitHub | yellow |
| AC7 | Other organisation, bad id, unknown feature or story: same 404, no read | 2 (T25, T26) | 3 (T27 to T29) | - | - | - | green |
| AC8 | Escaping, type checks, cuts, `__proto__` | 4 (T30 to T33) | - | - | - | - | green |
| AC9 | Link on the gates view only with a repository | - | 2 (T34, T35) | - | - | - | green |
| AC10 | 390 and 768 pixel layout | - | - | - | script scenario 8 | Layout dependent: RISK-ACCEPT proposed with manual script (owner decision C6) | yellow |
| NFR | Performance (T36), no token or text in logs (T37), design tokens (T38), accessibility structure (T39) | 3 | 1 | - | - | - | green |

---

## The numbered tests

**Unit tests (`repo-work.js`, pure functions on parsed objects):**
- T1 (AC1): a state with 3 features and 5 stories lists each feature with name, track and stage and each story with name and stage, in file order.
- T2 (AC1): stories in `feature.stories[]` and in `feature.epics[].stories[]` are both listed once, and a string slug reference in `epics[].stories[]` (the Phase 3 style) is resolved to the flat entry and not listed twice.
- T3 (AC1): 250 stories list 200 and a line says `50 more`.
- T6 (AC2): the stage phrases of a story with `dorStatus: 'signed-off'`, `reviewStatus: 'passed'`, `testPlan.status: 'written'` and `stage: 'branch-complete'`: Review, Test plan and Definition of ready are passed; the stage pointer is `Current`.
- T7 (AC2): a story with a `gateChecks['definition-complete']` entry lists its checks with result, time, actor and rule version, and the stage reads `Passed`.
- T8 (AC2): both gate spellings `dor-signed-off` and `definition-of-ready` are found for definition of ready.
- T10 (AC3): `stage: 'definition-of-done'` with no `dodStatus`: Definition of done reads `Not recorded as passed` and never `Passed`.
- T11 (AC3): every stage of the evidence table, with its field set to a value that does not count (for example `discoveryStatus: 'not-required'`, `prStatus: 'none'`), reads `Not recorded as passed`.
- T12 (AC3): every stage with its evidence and no `gateChecks` entry reads `Passed, checks not recorded`.
- T13 (AC3): the table has one test row for each of the 9 evidenced stages and the feature level fields are read from the feature (`discoveryStatus`, `benefitMetricStatus`, `storyCount`).
- T14 (AC4): a feature with `track: 'short'` reads Review as `Not applicable (short track)` whatever `reviewStatus` holds.
- T15 (AC4): a standard track feature with no `reviewStatus` reads Review as `Not recorded as passed`.
- T16 (AC5): a file text of `not json`, `[]`, `{}`, `{"features": 5}`, `null` each give class `not-a-state-file`.
- T17 (AC5): `{"version":"2","features":[]}` gives `unknown-schema-version`; a missing version gives the same.
- T18 (AC5): the wrapper of the fetch adapter refuses a reported size of 20,000,001 before calling the decode (a double counts decodes: zero) and gives `too-large`.
- T30 (AC8): markup in feature name, story name, story id, stage and track is escaped on the list and status pages.
- T31 (AC8): a 300 character name is cut to 200.
- T32 (AC8): `name: 42`, `stage: {}` and `track: ['short']` count as missing and the page renders.
- T33 (AC8): a story with id `__proto__` and `constructor` is neither listed with data from the prototype nor does it change `Object.prototype`.

**Integration tests (real handlers, the real `fetchPipelineState` with adapter doubles, product lookup by the fake database or `deps`):**
- T4 (AC1): GET `/gates/repo-work?product=<id>` for the person's product: 200, the list, links of the form `/gates/repo-work/status?product=...&feature=...&story=...` with each part encoded.
- T5 (AC1): an organisation with no product that has a repository: 200 and one `role="status"` block, no list.
- T9 (AC2): the status page of a story opened through a truncated contents response and the blob fallback gives the same page as the plain response (the truncation path included).
- T19 (AC5): the contents double throws `Failed to fetch pipeline-state.json: HTTP 500`: the page loads, one `role="alert"`, the words `could not be fetched`, no stage `Passed`.
- T20 (AC5): the double never answers; the injected timer fires: the words `did not answer in 8 seconds`; a later answer is ignored (no unhandled rejection).
- T21 (AC5): the file is not a state file, an unknown version, too large: each says its reason in words.
- T22 (AC5): in every failure case the page contains no stage state phrase `Passed`.
- T23 (AC6): HTTP 404 from the contents double gives `not found or not visible to this sign-in`.
- T24 (AC6): the page carries the sentence that private repositories and organisation restrictions have not been tested.
- T25 (AC7): a product id that is not a UUID gives 404 `Not found` before any lookup.
- T26 (AC7): a feature or story id not in the file gives the same 404.
- T27 (AC7): a product of another organisation gives the same 404 byte for byte and the state read double is called zero times.
- T28 (AC7): the token passed to the adapter is the signed-in person's own `session.accessToken` (two people give two different tokens; the differentiating assertion).
- T29 (AC7): the address's owner and repository text are never used: `?owner=x&repo=y` does not change which repository is read.
- T34 (AC9): the gates view for a product with a repository holds exactly one link `Work in the connected repository` with the right address.
- T35 (AC9): a product with no repository has none and the rest of the gates view is unchanged (the existing tests above).

**Non-functional and hygiene:**
- T36: 500 stories in one file parse and list in under 1 second in process.
- T37: with a token and file text containing markers, no log line produced during a failed read contains them (log capture).
- T38: `node scripts/check-design-tokens.js --base origin/master` exits 0 for each edited file.
- T39: the list is an ordered or unordered list under a heading; each state is a text node.

Test count: 39 numbered tests in one file, no browser test (AC10 is classified as a recorded risk; owner decision C6). Tests expected to pass before any edit (regression guard): T35 (the unchanged part of the gates view). The rest fail first.
