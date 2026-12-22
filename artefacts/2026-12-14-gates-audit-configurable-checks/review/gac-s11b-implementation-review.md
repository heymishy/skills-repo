# Implementation review: gac-s11b the gates view shows proposed pull requests that change the organisation's rule file and who approved them

**Branch:** feature/gac-s11b (builder commits ddf1a1c1b test and 06ce7e229 feat; reviewer additions in the commit that carries this record). **Reviewer:** an independent agent session (not the builder). **Verdict:** PASS WITH FINDINGS. No HIGH finding. Two MEDIUM findings (the cache has no size cap; the parallel browser race, which is not caused by this story), four LOW findings. Fifteen mutations survived the builder's 78 tests and one more was only killed after an added test; all sixteen are now killed by 12 added tests (R1 to R12). No network connection, no GitHub call and no real token were used; every GitHub answer is the recorded shape from `reference/gac-s11b-github-response-shapes.md`.

## Spec and quality

- Scope matches the DoR (Definition of Ready) contract: new `src/web-ui/adapters/rule-file-pull-requests.js`, `src/web-ui/modules/rule-file-proposals.js`, `src/web-ui/modules/gates-proposals.js`; small additions to `routes/gates.js`, `modules/tenant-rules-wiring.js` (a CRLF file, the edit keeps CRLF) and `server.js`; one capability matrix entry; the plan; the two test files. Not edited: `tenant-rules.js`, `artefact-fetcher.js`, `tenant-rules-reader.js`, `tenant-rules-cache.js`, `governance/check-list.json`, `playwright.config.js`.
- (a) No writes. The only query text is two constants: the first starts `query(` and holds no mutation; the second is built by `textQuery()` and also starts `query(`. The transport is one `fetch` with `method: 'POST'` to `https://api.github.com/graphql` (GraphQL always uses POST; the body is a query). No other verb, no other URL. T57 asserts the verb, URL, body keys and that no query contains `mutation`; H1 asserts the same for the constants. Mutation M1 (query becomes mutation) and M2 (verb PUT) are killed.
- (b) Token. Only `session.accessToken` is read (`routes/gates.js` `startProposals`); H5 finds no `req.session.token`. The token goes to the adapter, then to the transport header. It is never in the cache key (`JSON.stringify([tenantId, productId, login])`), the cache value, a thrown error (`transportError` builds a fixed message `GraphQL request failed` plus a kind and an HTTP status), a result, or the page. Nothing in the three new modules logs (H7 greps for `console.`). Added R1 proves the token is in no error text or error property for a network failure, a 500 and a 403 (mutation M3 survived before).
- (c) Cache. Key = tenant, product, signed-in login, so a second person never sees the first person's titles (T43, T50, R10, R11). A failed read is never stored and never replaces a good fresh entry (T44, T45, M24 killed). Life is 5 minutes on an injectable clock (T36, T41, T42; M22, M23, M26 killed). With no login nothing is cached (R11). Finding F1 (no size cap) and F3 (access lost within the 5 minutes) below.
- (d) Untrusted text. Titles, logins, approver names, the merged date and file-derived values pass through `safe()` (control characters replaced, cut, then escaped) or `escHtml`. Branch names and file paths from GitHub are never shown (only the path constant is used for matching). Error paths show fixed sentences chosen by a class that is checked against a fixed list (R6 proves a hostile class value cannot reach the page). Control characters were not tested before (M40 survived); R8 now asserts none survive in a title, login, approver or merged title.
- (e) Values built into a query. The owner and repository name are passed as GraphQL variables (`$owner`, `$name`), never concatenated. The path is the module constant. The only text placed into a query string is the commit id, and only after `isCommitId` (`/^[0-9a-f]{40}$/`); alias names are generated (`p1`, `p2`, `m`). Before review the check was tested with one bad value and with upper case; R2 adds 39 and 41 characters, a trailing quote, a trailing newline, empty, non-hex, non-string, and the merged change's id (mutations M4 and M15 survived before).
- (f) Injectable adapter rule (D37). Both stubs throw `Adapter not wired: ...` (T53, T54; M9, M10 killed). The production wiring is its own function `wireRuleFilePullRequests()` in `tenant-rules-wiring.js`, called by `server.js` only inside the `NODE_ENV !== 'test'` block (T55 reads the real server source). T56 asserts behaviour (two pull requests with different approvers give two different rows through the real shaping code). M57 and M58 (wiring skips either setter) are killed.
- (g) Wording. `merged by the person who proposed it, with no approval recorded` is used exactly as the owner wrote it and only when the author equals the merger and nobody approved (T22 to T25; M30, M31, M44, M46 killed). The block states `This block shows what GitHub records and enforces nothing...` for a list and for an unreadable result (R12; mutation of this sentence survived before). Approvers are only those GitHub records as approving by the newest review rule (T4 to T9, R4).
- (h) Timing. The read starts in `startProposals` right after the product is chosen, before the rule file read (N1). The adapter works inside one absolute 1.5 second deadline for both requests; `readOnce` adds a 1.7 second hang guard so a transport that never answers is cut and reported as a timeout (T39b, T58; M32 killed). N2: a cold read of ten pull requests with 100 files and 100 reviews each shapes in well under the 500 ms limit. When the read fails the page renders without the data and says `Proposed changes could not be read` (T32, R1 of the browser spec).
- (i) The platform floors are read once per page: `buildSettingsHtml` stores its read in a box and `buildProposalsHtml` reuses it; the gac-s10c4b test (N3) still passes (37 of 37).
- (j) Layout. `node scripts/check-design-tokens.js <file> --base origin/master` passes on `gates-proposals.js`, `routes/gates.js`, `rule-file-proposals.js` and `rule-file-pull-requests.js` (no off-palette colours). The new styles use tokens only; the summary table is a table above 768 pixels and one block per row at 768 pixels and below, as `DESIGN.md` requires (E2, E3 pass at 320, 767, 768, 1024). AC11 (Acceptance Criterion 11: layout at four widths) is classified as an automated browser test in the contract and that test exists and passes.
- Each of AC1 to AC11 has a test that asserts it: AC1 T2 to T14; AC2 T15 to T20; AC3 T21 to T27; AC4 T28 to T31; AC5 T32 to T39b; AC6 T40 to T46; AC7 T47 to T50; AC8 T53 to T58; AC9 T59 to T65; AC10 T66, T67; AC11 the browser spec E1 to E5.

## Timings (seconds, wall time alone, Windows)

| File | Result | Time |
|---|---|---|
| `tests/check-gac-s11b-proposed-changes.js` (builder 78, now 90 with R1 to R12) | 90 passed, 0 failed | 1.6 for the first 78; 3 to 4 with the added tests |
| `tests/e2e/gac-s11b-proposed-changes.spec.js` alone | 9 passed | 13.8 (15.5 wall with server start) |
| `check-gac-s11a-rule-check.js` | 72 passed | 5.5 |
| `check-gac-s2-gates-view.js` | 50 passed | 3.1 |
| `check-gac-s3-gate-panel.js` | 36 passed | 1.1 |
| `check-gac-s10c4a-gates-settings.js` | 53 passed | 1.3 |
| `check-gac-s10c4b-gates-states.js` | 37 passed | 1.3 |
| `check-gac-s10b1a-resolve-tenant-rules.js` | 56 passed | 8.2 |
| `check-gac-s10b1b-rule-cache.js` | 80 passed | 1.6 |
| `check-gac-s10b1c2-relay-wiring.js` | 33 passed | 28.5 |
| `check-gac-s10b2b1-gates-view-notices.js` | 51 passed | 73.4 (the builder saw about 50; the runner kills a file at 120; machine was loaded) |
| `check-gac-s10b2b2-refresh-link-and-memo.js` | 67 passed | 7.2 |
| `check-gac-s19-rule-text.js` | 45 passed | 1.2 |
| `check-gac-s20-results-list.js` | 50 passed | 3.7 |
| `check-gac-s5a-work-status.js` | 50 passed | 2.3 |
| `check-lpw-s2-capability-matrix.js` | 8 passed | 0.2 |
| `check-gac-s1-check-list.js` | 56 passed | 9.6 |
| `scripts/check-gate-list.js` | OK, 124 entries | under 1 |

## The parallel browser race (investigated; not caused by this story's spec)

**Symptom reproduced.** `playwright test tests/e2e/gac-s11a-rule-check.spec.js tests/e2e/gac-s11b-proposed-changes.spec.js` with the default workers failed four gac-s11a cases (R2 to R5: `toHaveCount`, `toContainText`) and passed 17.

**Cause, with evidence.** It is not the session, the sign-in fixture or the CSRF token. The browser failure text is `Received string: "Not found"`: the POST of the gac-s11a result page answers a plain 404. The gac-s11a form (`GET /gates/rules/check` with no product) embeds a hidden `product` field holding the id of the first product with a connected repository in the tenant. All specs share one server process, one test tenant (the `withAuth` session id is a constant) and one in-memory fake database. As soon as any spec has connected a repository to a product, the form carries that product's id; the fake database's ids are not UUIDs (the probe printed `fake-product-1`), and `handlePostRulesCheck` answers 404 for a product id that is not a UUID (`UUID_PATTERN` test in `chooseProduct` of `routes/gates-rules-check.js`). So gac-s11a R2 to R5 fail whenever a repository-connected product exists when they run.

**Proof that it is order and shared state, not this spec.** (1) With `--workers=1` and a throw-away probe spec (sorted before gac-s11a, deleted afterwards) that only seeds one repository-connected product, gac-s11a R2 to R5 fail deterministically. (2) With `--workers=1` and the existing `tests/e2e/bmau-s1-bulk-assign-rerender.spec.js` (which uses `/test/seed-product-repo`) run before gac-s11a, the same four cases fail. Six other existing specs call `/test/seed-product-repo` (`dsa-s2`, `ep1-s3`, `ep2-s1`, `ep2-s2`, `ep4-s1`, the fixture `product-repo.js`). With `--workers=1` and the alphabetical order gac-s11a runs before gac-s11b, which is why the builder saw 21 of 21: gac-s11b had not seeded anything yet.

**Can it occur in CI.** Yes, in the full local browser job (`.github/workflows/e2e.yml`, `npm run test:e2e`, default workers, `continue-on-error: true`): any of the seeding specs above that runs in another worker, or earlier, before gac-s11a R2 to R5 makes them fail, with or without gac-s11b. The required-core job (`core-browser-tests.yml`) runs `--workers=1` and only the core lane; both gac-s11a and gac-s11b are in the extended lane, so it is not affected.

**Fix.** Not in the new spec: the new spec can only seed a product (there is no way to remove or disconnect one; `/test/seed-product-repo` falls back to a default owner for an empty value), and a serial mode inside one file cannot affect another file. The defect is in the earlier spec's reliance on shared server state, so per the rules it is reported, not edited. Recommended fix in `tests/e2e/gac-s11a-rule-check.spec.js` (`submit()`): after `page.goto('/gates/rules/check')` remove the hidden product field (`page.evaluate(() => document.querySelector('input[name="product"]')?.remove())`) so the POST names no product, or pass the product explicitly as a UUID. A more robust alternative is for the test server's fake database to issue UUID ids. The recorded risk is that gac-s11a R2 to R5 are order dependent in the full local browser job.

## Mutations (source restored with `git checkout -- <file>` and `git status --short` checked after each; run of `tests/check-gac-s11b-proposed-changes.js`, 61 mutations; script `gac-s11b-mutate.js` in the scratchpad)

"Builder" means killed by the builder's original 78 tests; "R" means killed by a test added in this review.

| # | Mutation | Result | Killed by |
|---|---|---|---|
| M1 | first query becomes a mutation | killed | T57, H1 |
| M2 | HTTP verb PUT | killed | T57 |
| M3 | token appended to a transport error | survived; killed by R1 | R1 |
| M4 | commit id check accepts any hex length | survived; killed by R2 | R2 |
| M5 | commit id check accepts any text | killed | H2 |
| M6 | show 11 rows | killed | T14, T63 |
| M7 | read 100 open pull requests, not 30 | killed | T13, T14 |
| M8 | merged change never read | killed | T28 to T31 |
| M9 | unwired read returns a list | killed | T53 |
| M10 | unwired transport returns | killed | T54 |
| M11 | transport limit ignores the budget | killed (file hung, runner timeout) | T58 |
| M12 | budget never expires | survived; killed by R3 | R3 |
| M13 | HTTP 403 no longer no-access | killed | T33 |
| M14 | timeout class lost | killed | T32, T38, T58 |
| M15 | merged commit id used unchecked | survived; killed by R2 | R2 |
| M16 | head commit id not checked | killed | H2 |
| M17 | count of pull requests beyond ten lost | killed | T14, T63 |
| M18 | abort never happens | killed (file hung) | T58 |
| M19 | cache key without the login | killed | T43, T46 |
| M20 | cache key without the product | killed | T46, T62 |
| M21 | cache key without the tenant | killed | T46 |
| M22 | entry life 10 minutes | killed | T36, T42 |
| M23 | entry life 1 minute | killed | T41, T42 |
| M24 | a failure stored in the cache | killed | T38, T39b, T44, T45 |
| M25 | token stored in an entry | killed | T46 |
| M26 | entry never expires | killed | T36, T42 |
| M27 | review tie decided by the earlier one | survived; killed by R4 | R4 |
| M28 | dismissed review ignored | killed | T6 |
| M29 | commented reviews counted | killed | T7 |
| M30 | proposer wording ignores author equals merger | killed | T24 |
| M31 | proposer wording ignores approvals | killed | T23 |
| M32 | hang guard 20 seconds late | killed | T39b |
| M33 | NOT_FOUND error class lost | survived; killed by R5 | R5 |
| M34 | null repository class changed | survived; killed by R5 | R5 |
| M35 | caveat for more than 100 files lost | killed | T66 |
| M36 | file path matched loosely | killed | T11 |
| M37 | failure class not limited to the fixed set | survived; killed by R6 | R6 |
| M38 | read with no token | killed | T52 |
| M39 | no pruning of expired entries | survived; killed by R7 | R7 |
| M40 | control characters kept | survived; killed by R8 | R8 |
| M41 | escaping removed in `safe` | killed | T59, T62 |
| M42 | title cut at 200 | killed | T62 |
| M43 | login cut at 1000 | survived; killed by R9 | R9 |
| M44 | owner's wording shortened | killed | T22 |
| M45 | `enforces nothing` sentence changed | survived; killed by R12 | R12 |
| M46 | proposer sentence always shown | killed | T23, T24, T25 |
| M47 | `no approval recorded` wording changed | killed | T3, T24 |
| M48 | summary title unescaped | killed | T59, T62 |
| M49 | author unescaped | killed | T59 |
| M50 | approver names unescaped | killed | T59 |
| M51 | merged title unescaped | killed | T59 |
| M52 | merged date unescaped | survived; killed by R9 | R9 |
| M53 | unreadable class not limited in the view | survived; killed by R6 | R6 |
| M54 | hash comparison inverted | killed | T28, T29, T31 |
| M55 | `more not shown` threshold 5 | killed | T14, T63 |
| M56 | section title unescaped | killed | T59, T62 |
| M57 | wiring skips the real transport | killed | T55 |
| M58 | wiring skips the real read | killed | T55 |
| M59 | route reads without the login | survived; killed by R10 | R10 |
| M60 | route reads with no repository connected | killed | T47 |
| M61 | route token replaced by an environment variable first | equivalent mutant (the variable is unset, so the session token is used) | none possible |

61 mutations ran: 45 killed by the builder's tests, 15 survived and are now killed by added tests, 1 equivalent. Not mutated: the server wiring call in test mode (T55 reads the real server source and asserts the call is inside the production block), and CSS (the browser spec).

## Findings

- F1 (MEDIUM, open, recommend fixing before relying on it at scale): the per person cache has no size cap. `prune()` runs only when the map holds more than 500 entries and removes only expired entries; with many people and products inside 5 minutes the map grows without bound for that window, and each entry holds up to eleven file texts (ten heads and the merged file) as read from GitHub. Added R7 proves expired entries are dropped; it also records that fresh entries are all kept. Recommend a hard cap that evicts the oldest entry (a Map keeps insertion order), for example 500 or fewer, with a test.
- F2 (MEDIUM, not this story's defect, reported not fixed): the parallel race above. gac-s11a R2 to R5 fail in any run where a repository-connected product already exists in the shared test tenant. Fix recommended in `tests/e2e/gac-s11a-rule-check.spec.js`.
- F3 (LOW, accepted as AC6 specifies): a person who loses access to a repository still sees their cached list for up to 5 minutes; the cache is not re-validated, and the same login with a different token would also hit the cache. The cache key never contains the token by design. A shared cache would have been worse; this one is per person.
- F4 (LOW, open): when the newest merged change has a commit id that is not 40 hexadecimal characters the code gives it no file (state `absent`), and the page then says `The newest change removed the rule file.` That is a wrong statement for an unreadable row; the open list says `could not be read` for the same case. Recommend a distinct `unreadable` state and sentence. Not reachable with real GitHub answers.
- F5 (LOW, accepted): failed reads are never cached (AC6), so a rate limited GitHub is asked again on every page view (two requests); a rate limit answer is shown as `no access ... or GitHub refused the request`. There is also no de-duplication of two simultaneous page views by one person. No retry loop exists.
- F6 (LOW, fixed): the first 78 tests let 15 mutations live (token in an error, commit id length, expired budget, review tie, error classes, class whitelist, pruning, control characters, login cut, date escaping, the `enforces nothing` sentence, route without login). Added R1 to R12 (12 tests; 78 became 90 passing). The check file still runs in about 4 seconds.
- F7 (LOW, accepted): the e2e job also leaves a `workspace/journeys` folder when the bmau-s1 spec runs; the reviewer removed the folder created by the review's own run. Not caused by this story.

## What could not be run

- Manual scenario 9: the real token against GitHub's GraphQL endpoint (no network, no real token was used by rule). The shape of every answer is the recorded one, so a difference in the real answer is not covered.
- Private repositories with an organisation third party application approval restriction: the real answer for a restricted repository (a `FORBIDDEN` or `NOT_FOUND`) is covered only by the recorded shapes.
- GitHub's real rate limit and the real size of a 100 review, 100 file pull request answer.
- A Linux or CI browser run: only Windows with Playwright was run; the e2e job's real worker count and ordering were read, not run.
- The full `npm test` (forbidden).

## Controls

After every mutation the changed source file was restored with `git checkout -- <file>` and `git status --short` showed only the reviewer's own test edit. The final state of the source files equals the builder's commit.
