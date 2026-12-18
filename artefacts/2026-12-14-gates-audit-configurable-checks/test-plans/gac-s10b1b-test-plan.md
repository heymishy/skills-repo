## Test Plan: Cache the organisation's rule file per organisation and repository, and let a person refresh it

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1b.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-18

Tests are specifications written before the code; each is expected to fail until the story is built. Abbreviations used here: AC (acceptance criterion), NFR (non-functional requirement), CSRF (cross-site request forgery token check), UUID (universally unique identifier), TTL (time to live of a cache entry), ms (milliseconds). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file as plain Node. Proposed test file: `tests/check-gac-s10b1b-rule-cache.js` (one file for this story, plain Node, `assert`, no framework, same shape as `tests/check-gac-s4-web-check-results.js`). Code under test (names from the story and its upstream stories gac-s10a1, gac-s10a2 and gac-s10b1a): `src/web-ui/modules/tenant-rules-cache.js` (the cache, with `setClock(fn)`), `src/web-ui/modules/tenant-rules.js` (`resolveTenantRules`, the one entry point), `src/web-ui/adapters/tenant-rules-reader.js` (injectable `readTenantRulesFile` and `checkRepositoryReadable`, set with `setReadTenantRulesFile` and `setCheckRepositoryReadable`), `src/web-ui/routes/gates.js` (the refresh handler) and `src/web-ui/server.js` (route registration). There is no end-to-end browser test: no criterion in this story depends on a screen (the button is drawn by gac-s10b2b) and the story names no Playwright spec.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | A read under 5 minutes old is reused for the same person: the adapter is not called for the file | 2 | — | — | — | — | 🟢 |
| AC2 | After 5 minutes the adapter is called again | 1 | — | — | — | — | 🟢 |
| AC3 | An `unreadable` result is never cached (and never replaces a cached entry) | 2 | — | — | — | — | 🟢 |
| AC4 | A malformed result is cached for 5 minutes without a new fetch | 2 | — | — | — | — | 🟢 |
| AC5 | Ten concurrent cold resolutions read the file once (single flight) | 1 | — | — | — | — | 🟡 |
| AC6 | Two tenants on one repository, and names that concatenate alike, have separate entries and keys | 3 | — | — | — | — | 🟢 |
| AC7 | A person whose token cannot read the repository is `unreadable` with the right class, never given a colleague's cached text (three rows) | 4 | 3 | — | — | — | 🟢 |
| AC8 | A reachability record under 60 seconds old means no root listing | 1 | — | — | — | — | 🟢 |
| AC9 | A person who passed the reachability check receives the note and settings | 1 | — | — | — | — | 🟢 |
| AC10 | A signed-in person's valid refresh re-reads at once and replaces the entry | — | 2 | — | — | — | 🟢 |
| AC11 | A second refresh inside 30 seconds reads nothing and answers "too soon" | — | 2 | — | — | — | 🟡 |
| AC12 | A failed refresh leaves the cached entry served unchanged | — | 1 | — | — | — | 🟢 |
| AC13 | A refresh with no valid CSRF token is rejected and nothing is read (three rows) | — | 3 | — | — | — | 🟢 |
| AC14 | A refresh with a product id that is not a UUID answers 404, no query, nothing read (five rows) | — | 5 | — | — | — | 🟢 |
| AC15 | A viewer is refused exactly as gate-confirm refuses a viewer, nothing is read | — | 2 | — | — | — | 🟢 |
| AC16 | Ten concurrent resolutions of a warm cache: the first caller's failing token is refused, the nine others are not | 1 | — | — | — | — | 🟡 |
| AC17 | A shared read that ended `unreadable` for the first caller: each waiter retries once with its own token and keeps its own result | 2 | — | — | — | Two outcomes left open for a success case, see "Criteria that need a story edit" | 🟡 |
| AC18 | An empty login never writes or reads a reachability record (three rows) | 4 | — | — | — | — | 🟢 |
| AC19 | A failed refresh does not start the 30-second window | — | 1 | — | — | — | 🟢 |
| AC20 | A refresh for another tenant's product answers 404 after exactly one tenant-scoped query, nothing read | — | 1 | — | — | — | 🟢 |
| AC21 | Each refresh outcome is a 303 redirect with the stated query string (success, too soon, five failed classes, a hostile class, no repository) | — | 9 | — | — | — | 🟢 |

Test counts by kind: 24 unit, 29 integration, 3 NFR tests, 0 end-to-end. A "unit" test here drives the real cache and the real `resolveTenantRules` together with injected doubles for the reader, the root listing and the clock (the seams the story names); an "integration" test drives the real refresh handler with the real CSRF guard, the real non-viewer gate and the real cache, or the real reachability implementation over a fetch double.

---

## Coverage gaps

No acceptance criterion is left without an automated test. No criterion depends on browser layout, so no gap is typed CSS-layout-dependent. Two criteria have a wording problem recorded under "Criteria that need a story edit" (AC11 and AC17); both are still covered by tests written against the unambiguous reading. Limits are under Test Gaps and Risks.

| Gap | AC | Gap type | Reason | Handling |
|-----|----|----------|--------|----------|
| Two server machines serving different versions for up to 5 minutes | Lag paragraph (review run 5, finding 5-L3) | External-dependency | The cache is per process; a second machine cannot be run in a plain Node test | Stated as untested in the verification script; the recorded hash (gac-s10b2a) is the evidence a person uses |
| The refresh button | AC10 (as a person would use it) | Untestable-by-nature before gac-s10b2b | The button and notices are drawn by gac-s10b2b | The route is tested directly; a person cannot press a button until gac-s10b2b ships |

---

## Test Data Strategy

**Source:** Synthetic (every test builds its own data) with mocked external services (reader, root listing, clock and database pool are doubles)
**PCI/sensitivity in scope:** No
**Availability:** Available now
**Owner:** Self-contained

No real network, no real GitHub, no database. Every test starts from a fresh module state: the helper `fresh()` deletes `tenant-rules.js`, `tenant-rules-cache.js`, `tenant-rules-reader.js` and `routes/gates.js` from `require.cache` and requires them again, so each test begins with an empty cache, no reachability records, no wired reader and no refresh window (the story names no cache reset seam, so a fresh require is the reset). The doubles use the real shapes the story fixes (mock-shape rule from CLAUDE.md): the reader returns `{ outcome: 'text', text }`, `{ outcome: 'no-file' }`, `{ outcome: 'too-large' }` or `{ outcome: 'unreadable', class }`; the root listing returns `{ outcome: 'readable' }` or `{ outcome: 'unreadable', class }`; text is a string; the fake pool answers `SELECT repo_provider, repo_owner, repo_name FROM products WHERE product_id = $1 AND tenant_id = $2` from an in-test table and `{ rows: [] }` for anything else, and records every statement and its parameters.

- Fake clock: `let now = 1700000000000; setClock(() => now);` tests move `now` by exact amounts (299999 and 300001 ms for the 5-minute edge, 59999 and 60001 for 60 seconds, 29900 and 30100 for 30 seconds). Exactly 300000, 60000 and 30000 ms are not asserted because the story does not say which side they fall on.
- Rule file texts: `GOOD_A` (schemaVersion 1, thresholds 4 and 4, note `NOTE-CANARY-A`), `GOOD_B` (thresholds 6 and 5, note `NOTE-CANARY-B`), `MALFORMED` (`{"schemaVersion": 1,`). The note canaries let a test prove a person was never handed a colleague's text.
- People: logins `alice`, `bob`, `carol`, `dave` and tokens `tok-alice` and so on; ten-person tests use `person0` to `person9`. Tenant ids `tenant-a` and `tenant-b`; product ids are fixed UUIDs (`11111111-1111-4111-8111-111111111111` and so on). Every token contains the string `TOKEN-CANARY` where the security tests need to search for it.
- Deferred reader: the reader double can return a promise held open by the test (`release()`), so ten resolutions are provably in flight together before the single read completes. The test does not depend on which of the ten reaches the cache first: it records the token the reader was called with and treats that person as "the first caller".
- The refresh handler tests use a mock request and response (`writeHead`, `setHeader`, `end` recording status, headers and body) with `req.body = { _csrf: 'c' }` and `req.session.csrfToken = 'c'` so the real CSRF guard in `src/web-ui/middleware/csrf.js` runs; the viewer tests run the real `requireNonViewer` from `src/web-ui/middleware/require-non-viewer.js`.
- Real-reader rows (AC7 integration): `setFetchRepoPath(double)` with a double that throws `new ArtefactNotFoundError('o/r', '')`, `new ArtefactFetchError('boom', undefined)` and `new ArtefactFetchError('slow', 'timeout')`, exercised through the real implementation of `checkRepositoryReadable` from gac-s10b1a (its exported name is not stated in the stories; see Test Gaps and Risks). No `fetch` is ever reached.

### Data requirements per AC

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1 to AC4 | One product row, `GOOD_A` or `MALFORMED`, a fake clock | Synthetic | None | The reader call count is the observable |
| AC5, AC16, AC17 | Ten people with ten tokens, a deferred reader, a per-token root listing double | Synthetic | None | In-flight proof by `release()` |
| AC6 | Two tenants whose products share an owner and repository; ids built to concatenate alike | Synthetic | None | Detailed under U9 to U11 |
| AC7 to AC9, AC18 | Alice warms the cache; Bob and others vary | Synthetic | None | Note canaries |
| AC10 to AC15, AC19 to AC21 | Mock request and response, fixed UUID products for two tenants, one product with no repository | Synthetic | None | Real CSRF guard and role gate |

### PCI / sensitivity constraints

None. All data is made up. Tokens in tests are made-up strings.

### Gaps

None. No test data is missing and no one else owns any of it.

---

## Unit Tests

Each test below also says how a deliberately broken implementation is caught ("Caught if broken").

### U1: serves the same person from the cache inside 5 minutes without calling the reader

- **Verifies:** AC1
- **Precondition:** Reader double returns `GOOD_A`; product row for `tenant-a`; clock at `T`; Alice resolves once (cold, one reader call)
- **Action:** Advance the clock by 299999 ms; Alice resolves again
- **Expected result:** The reader has been called exactly once in total; the second result has state `file`, the same `hash` and the same `readAt` as the first (a cached result keeps its original read time); no root listing was made (Alice's own successful read is her reachability record)
- **Caught if broken:** No caching gives a second reader call; a cache that refreshes `readAt` gives a different `readAt`
- **Edge case:** Yes (one millisecond inside the limit)

### U2: the product lookup still runs on every resolve (the cache sits after it)

- **Verifies:** AC1 and the "Where the cache sits" constraint
- **Precondition:** As U1 with a recording pool
- **Action:** Alice resolves three times inside 5 minutes
- **Expected result:** The reader was called once; the tenant-scoped product query ran three times, each with parameters `[productId, tenantId]`
- **Caught if broken:** Wrapping the whole resolver (product lookup included) gives one query, not three; a key built from request data before the lookup cannot produce the right owner and repository
- **Edge case:** No

### U3: reads again once the entry is older than 5 minutes

- **Verifies:** AC2
- **Precondition:** As U1; the first read returns `GOOD_A`, later reads return `GOOD_B`
- **Action:** Resolve at `T`; resolve at `T + 299999` (still cached); resolve at `T + 300001`
- **Expected result:** Reader calls are 1, 1, 2; the third result serves `GOOD_B` (its `hash` differs from the first and its note is `NOTE-CANARY-B`)
- **Caught if broken:** An entry that never expires keeps serving `GOOD_A`; an expiry of, say, 60 seconds makes the second resolve call the reader
- **Edge case:** Yes (both sides of the boundary)

### U4: an `unreadable` result is never cached (four rows)

- **Verifies:** AC3
- **Precondition:** Cold cache. For each class in `repository-not-visible`, `fetch-failed`, `timeout`, `not-a-file`, the reader first answers `{ outcome: 'unreadable', class }` and afterwards `GOOD_A`
- **Action:** Resolve, then resolve again with no clock change
- **Expected result:** The first result is `unreadable` with that class; the reader was called again for the second resolve (2 calls) and the second result is `file`
- **Caught if broken:** Caching the failure serves the failure for 5 minutes (one reader call, second result `unreadable`)
- **Edge case:** Yes

### U5: an `unreadable` read after expiry does not replace or extend a cached good entry

- **Verifies:** AC3 (never replaces a cached entry)
- **Precondition:** Alice warms the cache with `GOOD_A`; clock moves 300001 ms; the reader now answers `unreadable` `fetch-failed`
- **Action:** Alice resolves (expired, so a read is attempted and fails); the reader then goes back to `GOOD_A`; Alice resolves again
- **Expected result:** The second result is `unreadable` `fetch-failed` (the expired text is not served as a fallback; no last known good copy is part of this story); the third result is `file` from a new read; the reader was called three times in total
- **Caught if broken:** Serving the expired entry on failure returns `file` in the second step; a failure that overwrites the entry would leave the cache poisoned
- **Edge case:** Yes

### U6: a malformed result is cached and served without a new fetch

- **Verifies:** AC4
- **Precondition:** Reader returns `{ outcome: 'text', text: MALFORMED }`
- **Action:** Resolve at `T`; resolve at `T + 299999`
- **Expected result:** One reader call; both results have state `malformed`, the same `reason` (`not valid JSON`) and the same `hash`; `settings` is `null` in both
- **Caught if broken:** Treating malformed like unreadable calls the reader twice
- **Edge case:** No

### U7: a file the reader reports as too large is also a completed read and is cached

- **Verifies:** AC4 (interpretation: a too-large file is a stable fact about the file, like malformed text; the story says "including one that finds a malformed file")
- **Precondition:** Reader returns `{ outcome: 'too-large' }`
- **Action:** Resolve twice inside 5 minutes
- **Expected result:** One reader call; both results are `malformed` with reason `the file is over 1 MB and cannot be read` and `hash` `none`
- **Caught if broken:** Not caching it re-reads a 1 MB file on every confirm
- **Edge case:** Yes. If the owner decides a too-large result must not be cached this test is changed; see Test Gaps and Risks

### U8: ten concurrent resolutions on a cold cache read the file once

- **Verifies:** AC5
- **Precondition:** Ten people with distinct logins and tokens, all able to read; the reader double returns a held promise and records the token of each call; the root listing double returns `readable` and records each token
- **Action:** Start all ten `resolveTenantRules` calls without awaiting; wait until the reader has been called; call `release()` with `GOOD_A`; await all
- **Expected result:** The reader was called exactly once; all ten results have state `file` and the same `hash`; the root listing was called nine times, once for each person other than the one whose token the reader saw, each with that person's own token (the first caller's own read is their reachability proof)
- **Caught if broken:** No single flight gives ten reader calls; a shared result that skips the per-person check gives zero listings
- **Edge case:** Yes (concurrency)

### U9: two tenants on the same repository each have their own entry

- **Verifies:** AC6
- **Precondition:** `tenant-a` product and `tenant-b` product both point at owner `acme`, repo `rules`; the reader returns `GOOD_A` for tenant-a's call and `GOOD_B` for tenant-b's (decided by call order recorded in the double)
- **Action:** Resolve tenant-a, resolve tenant-b, resolve tenant-a again, resolve tenant-b again, all inside 5 minutes
- **Expected result:** Two reader calls (one per tenant); tenant-a always receives `NOTE-CANARY-A`, tenant-b always `NOTE-CANARY-B`; neither result ever contains the other's note
- **Caught if broken:** A key built from owner and repository only gives one reader call and both tenants see the same text
- **Edge case:** No

### U10: names that would concatenate to the same string get separate entries

- **Verifies:** AC6
- **Precondition:** Tenant `ab` with product `c-1` and tenant `a` with product `bc-1` (and a second pair: owner `acme-rules`, repo `x` against owner `acme`, repo `rules-x`), each returning different text
- **Action:** Resolve each, then each again inside 5 minutes
- **Expected result:** One reader call per pair (four calls in all for the two pairs of pairs, then no more); each receives its own text, never the other's
- **Caught if broken:** A key built by joining fields with no separator (or a separator that can occur in a name) collides and one organisation gets the other's rules
- **Edge case:** Yes

### U11: a product whose repository changes gets a new entry

- **Verifies:** AC6 (the key includes owner and repository)
- **Precondition:** Product row says `acme/rules` then is changed in the fake pool to `acme/rules-v2`; the reader returns different text per repository
- **Action:** Resolve, change the row, resolve inside 5 minutes
- **Expected result:** Two reader calls; the second result is the second repository's text
- **Caught if broken:** A key built from product id alone serves the old repository's text
- **Edge case:** Yes

### Table: AC7, a colleague has warmed the cache and this person's token cannot read the repository

Common precondition: Alice (token `tok-alice`) resolves `GOOD_A` (note `NOTE-CANARY-A`) so the cache is warm. Bob (token `tok-bob`, no record) then resolves. The `checkRepositoryReadable` double answers for Bob as the row says and records every call and token. Common expected result: Bob's state is `unreadable`; the root listing was called once, with `tok-bob`; Bob's result has `settings` `null`, `note` null or empty, no `text` field, `hash` `none`, and `JSON.stringify(result)` contains neither `NOTE-CANARY-A` nor Alice's hash; the reader was not called again; Alice resolving immediately afterwards still gets `file` with no extra reader call; Bob resolving again immediately makes a second listing (a failure writes no record).

| Test | Listing answer (the failure) | Expected class |
|------|-------------------------------|----------------|
| U12 | Not found (the double answers `{ outcome: 'unreadable', class: 'repository-not-visible' }`) | `repository-not-visible` |
| U13 | A server error (`fetch-failed`) | `fetch-failed` |
| U14 | A timeout (`timeout`) | `timeout` |

- **Verifies:** AC7
- **Caught if broken:** Returning the cached text without the check serves `NOTE-CANARY-A` to Bob; returning the right state but still carrying the cached note or settings fails the canary and `settings` assertions; mapping every failure to one class fails two of the three rows

### U15: a failed check is not remembered and does not disturb the colleague

- **Verifies:** AC7
- **Precondition:** As the table; Bob's listing fails, then his token later succeeds
- **Action:** Bob resolves (fails), then the double is changed to `readable`, Bob resolves again
- **Expected result:** The second result is `file` and carries the note; the listing was called twice for Bob in total; after Bob's success, a third resolve inside 60 seconds makes no listing
- **Caught if broken:** A failure written as a record would let Bob through on the second try without a check (one listing instead of two); a success not written would list again on the third resolve
- **Edge case:** Yes

### U16: a reachability record under 60 seconds old means no root listing

- **Verifies:** AC8
- **Precondition:** Alice warms the cache; Bob resolves once (listing succeeds, count 1, record written at `T`)
- **Action:** Bob resolves at `T + 59999`; then at `T + 60001`
- **Expected result:** The listing count is 1 after the first, 2 after the second; the reader count stays 1 throughout (entry still under 5 minutes)
- **Caught if broken:** No record gives a listing on every resolve; a record that never expires skips the check for 5 minutes and the listing count stays 1
- **Edge case:** Yes (both sides of 60 seconds)

### U17: a person who passed the check receives the note and settings from the cache

- **Verifies:** AC9
- **Precondition:** Alice warms the cache with `GOOD_A`; Bob's listing succeeds
- **Action:** Bob resolves a cached product
- **Expected result:** Bob's `note` is `NOTE-CANARY-A`, `settings.acceptanceCriteriaMinimum` is 4 and `settings.givenWhenThenMinimum` is 4, state `file`, and `hash` equals Alice's; `settings` is recomputed from the cached text (the entry holds text, hash, state, schema version and read time, not settings)
- **Caught if broken:** Withholding the note from everyone but the reader fails here; returning platform values instead of the file's settings fails here
- **Edge case:** No

### U18: a warm cache with ten concurrent callers where the first caller's token cannot read

- **Verifies:** AC16
- **Precondition:** Carol warms the cache. The listing double is per token: `person0` fails with `repository-not-visible`, `person1` to `person9` succeed, each answer delayed by a timer so all ten are in flight together
- **Action:** Start all ten resolves together
- **Expected result:** `person0` is `unreadable` `repository-not-visible` with no note or settings; the other nine are state `file` with the note; the listing was called ten times, once per person, each with their own token; the reader was not called
- **Caught if broken:** A shared result handed to everyone refuses all ten (or admits all ten); a check done once for the group gives one listing
- **Edge case:** Yes (concurrency)

### U19: a shared read that ended `unreadable` is not handed to waiters (all retries fail differently)

- **Verifies:** AC17
- **Precondition:** Cold cache; three people F, W1, W2. The reader double is per token and held: F's token returns `unreadable` `fetch-failed`, W1's returns `unreadable` `timeout`, W2's returns `unreadable` `repository-not-visible`. F's read is the one that starts first (the test reads which token the reader saw first and treats that person as F; the table above is applied by token)
- **Action:** Start all three together, release the held read
- **Expected result:** The reader was called three times in total, once for each person's own token and never twice for one token; each result is `unreadable` with that person's own class (`fetch-failed`, `timeout`, `repository-not-visible`)
- **Caught if broken:** Handing F's `unreadable` to the waiters gives all three `fetch-failed` and one reader call; retrying with F's token gives wrong classes; retrying twice gives more than three calls
- **Edge case:** Yes

### U20: a waiter whose own retry succeeds is not refused because the first caller failed

- **Verifies:** AC17
- **Precondition:** Cold cache; two people F and W. F's token returns `unreadable` `fetch-failed`; W's token returns `GOOD_A`
- **Action:** Start both together
- **Expected result:** F is `unreadable` `fetch-failed`; W is state `file` with the note; the reader was called exactly twice, once per token, with W's call carrying W's token
- **Caught if broken:** Sharing F's failure refuses W; reading with F's token for W's retry returns F's failure
- **Edge case:** Yes

### Table: AC18, an empty login never writes or reads a reachability record

Common precondition: Alice (login `alice`) warms the cache. The listing double succeeds for `tok-s1` and `tok-s2` and fails for `tok-bad`. The session under test has the login shown.

| Test | Login of the session under test |
|------|---------------------------------|
| U21 | `''` (empty string) |
| U22 | `null` |
| U23 | `undefined` (property missing) |

- **Verifies:** AC18
- **Action:** The session with `tok-s1` resolves the cached product twice, without moving the clock
- **Expected result:** The listing was called twice for `tok-s1` (once per resolve), both results are `file`; no record was written (the second resolve checks again)
- **Caught if broken:** Treating an empty login as a normal key value writes a record on the first resolve and skips the listing on the second (one listing)

### U24: a session with no login cannot vouch for anyone else

- **Verifies:** AC18
- **Precondition:** Alice warms the cache; a session with login `''` and `tok-s1` resolves successfully (reader or listing succeeds); a second session with login `''` and `tok-bad` then resolves
- **Action:** Resolve as the second session
- **Expected result:** The second session's listing is made and fails: state `unreadable`; no note
- **Caught if broken:** One shared record under the empty-login key from the first session lets the second session through without a check
- **Edge case:** Yes

---

## Integration Tests

All refresh tests build a mock request for `POST /gates/rules/refresh` with a signed-in session of `tenant-a` (login `alice`, `userId` set, role `engineer`, token `tok-alice`, `csrfToken: 'c'`) and body `{ _csrf: 'c', product: <uuid> }`. The story does not name the form field that carries the product id (see Test Gaps and Risks); the tests read it from one constant `PRODUCT_FIELD` so the name is changed in one place. The handler's name is not given either; the tests read it from one constant (`handlePostRulesRefresh` is proposed). The cache is warmed by resolving as Alice before each refresh test unless said otherwise.

### I1: a valid refresh re-reads at once and replaces the entry

- **Verifies:** AC10
- **Components involved:** refresh handler, real CSRF guard, `resolveTenantRules`, cache, reader double
- **Precondition:** Alice warmed the cache with `GOOD_A` (reader count 1); the reader will now return `GOOD_B`
- **Action:** POST refresh for the product with a valid token, no clock change
- **Expected result:** The reader count is 2; the response is a 303 to `/gates?product=<id>&refresh=ok`; a following resolve inside 5 minutes serves `GOOD_B` (note `NOTE-CANARY-B`) and the reader count stays 2 (the entry was replaced, not just bypassed)
- **Caught if broken:** A refresh that only clears the entry makes the next resolve read (count 3 after it); a refresh that reads but does not store leaves `GOOD_A` served; no re-read leaves the count at 1

### I2: the refresh read uses the refreshing person's own token

- **Verifies:** AC10 and the rule "any read made for a caller uses that caller's token"
- **Precondition:** As I1 with Bob (token `tok-bob`, same tenant) refreshing
- **Action:** Bob POSTs refresh
- **Expected result:** The reader's recorded token for the refresh read is `tok-bob`, not `tok-alice`; the entry is replaced
- **Caught if broken:** A cache that reuses its first token for refreshes records `tok-alice`

### I3: a second refresh inside 30 seconds reads nothing and says "too soon"

- **Verifies:** AC11
- **Precondition:** The first refresh succeeded at `T` (reader count 2)
- **Action:** At `T + 29900` POST refresh again
- **Expected result:** 303 to `/gates?product=<id>&refresh=too-soon`; the reader count is still 2; the entry is unchanged
- **Caught if broken:** No limit gives a third read; a limit that also blocks the first refresh fails I1
- **Edge case:** Yes. The story's wording "the response says it was refreshed less than 30 seconds ago" can only be tested as the `refresh=too-soon` redirect; see "Criteria that need a story edit"

### I4: the 30-second window is per product and ends

- **Verifies:** AC11
- **Precondition:** Two products of `tenant-a` (`P1`, `P2`), both warmed; `P1` refreshed at `T`
- **Action:** Refresh `P2` at `T + 1000`; refresh `P1` at `T + 30100`
- **Expected result:** Both answer `refresh=ok` and both re-read (reader count rises by one each)
- **Caught if broken:** A single global window refuses `P2`; a window that never ends refuses `P1`
- **Edge case:** Yes. This test assumes the window runs on the injectable clock (`setClock`); the story does not say; see Test Gaps and Risks

### I5: a failed refresh keeps the cached entry unchanged

- **Verifies:** AC12
- **Precondition:** Alice warmed `GOOD_A` at `T`; the reader now returns `unreadable` `fetch-failed`
- **Action:** POST refresh; then Alice resolves
- **Expected result:** 303 to `/gates?product=<id>&refresh=failed&class=fetch-failed`; Alice's resolve returns state `file`, the same hash, note and `readAt` as before the refresh; the reader count is 2 (the refresh read only)
- **Caught if broken:** A failure that deletes the entry makes the next resolve read again or return `unreadable`; one that stores the failure returns `unreadable`

### Table: AC13, a refresh with no valid CSRF token

Common expected result: the existing CSRF rejection is unchanged (status 403, body `Forbidden`, as `handlePostGateConfirm` is rejected), the reader was not called, the root listing was not called and no database statement was run; the response is not a redirect.

| Test | Request |
|------|---------|
| I6 | The body has no `_csrf` field |
| I7 | The body has `_csrf: 'wrong'` while the session token is `c` |
| I8 | The session has no `csrfToken` and the body has `_csrf: 'c'` |

- **Verifies:** AC13
- **Caught if broken:** A handler that does not call the guard (or calls it after the read) reads, or shows a redirect, in all three rows

### Table: AC14, a product id that is not a UUID

Common expected result: status 404, no `Location` header, `pool.query` not called, reader and root listing not called, and the next cache state unchanged.

| Test | Product id sent |
|------|-----------------|
| I9 | `abc` |
| I10 | the empty string |
| I11 | `11111111-1111-4111-8111-11111111111` (one character short) |
| I12 | `../etc/passwd` |
| I13 | a valid UUID followed by `' OR 1=1` |

- **Verifies:** AC14
- **Caught if broken:** A handler that queries first (even with a bound parameter) fails the no-query assertion; one that redirects fails the 404 assertion

### I14: a viewer is refused exactly as gate-confirm refuses a viewer

- **Verifies:** AC15
- **Precondition:** Session with role `viewer`, valid CSRF token; the real `requireNonViewer` is placed in front of the refresh handler the way `server.js` places it for gate-confirm
- **Action:** Send the same viewer request to a gate-confirm stand-in guarded by the same `requireNonViewer` and to the refresh handler
- **Expected result:** Both are answered by the same refusal (same status, 403, and same body); the refresh handler was not called; reader and listing not called
- **Caught if broken:** A refresh route without the role gate lets the viewer through to a redirect

### I15: `server.js` registers the refresh route behind the role gate and the CSRF guard

- **Verifies:** AC15 and AC13 (the route exists and is wired)
- **Precondition:** The source of `src/web-ui/server.js` with comment lines removed (the style of the gac-s4 AC8 test)
- **Action:** Find the branch for `/gates/rules/refresh` with method POST
- **Expected result:** The branch exists, calls `requireNonViewer` before the handler, and `routes/gates.js` calls `csrfGuard` as its first statement after the session check (source scan of the handler)
- **Caught if broken:** A route registered without the gate, or not registered at all
- **Edge case:** `server.js` cannot be required twice in one process, so this is a scan, not a run (the same limit as gac-s10b1c2 AC7)

### I16: a failed refresh does not start the 30-second window

- **Verifies:** AC19
- **Precondition:** Warm cache; the reader first returns `unreadable` `fetch-failed`, then `GOOD_B`
- **Action:** Refresh (fails); immediately (same clock) refresh again
- **Expected result:** First answer `refresh=failed&class=fetch-failed`; second answer `refresh=ok` and the entry is replaced; the reader was called twice for the two refreshes
- **Caught if broken:** A window started before the read answers `refresh=too-soon` to the second

### I17: a refresh for another tenant's product answers 404 after exactly one scoped query

- **Verifies:** AC20
- **Precondition:** `tenant-b` owns product `PB`; Alice is signed in to `tenant-a`; the reader and listing are doubles
- **Action:** Alice POSTs refresh with `PB`
- **Expected result:** 404, no `Location`; exactly one statement ran and its parameters were `[PB, 'tenant-a']` with SQL containing `product_id = $1 AND tenant_id = $2`; reader and listing not called; the response is identical to the answer for a product id that exists nowhere (it never reveals that `PB` exists)
- **Caught if broken:** An unscoped lookup finds `PB` and re-reads another tenant's repository; two queries fail the count

### Table: AC21, the refresh outcome is a 303 redirect

Common expected result: status 303 and `Location` exactly `/gates?product=<id>&refresh=<outcome>`; never 403 or 500.

| Test | Situation | Expected `Location` suffix |
|------|-----------|-----------------------------|
| I18 | Success | `refresh=ok` |
| I19 | A second refresh inside 30 seconds | `refresh=too-soon` |
| I20 | Reader returns `repository-not-visible` | `refresh=failed&class=repository-not-visible` |
| I21 | Reader returns `fetch-failed` | `refresh=failed&class=fetch-failed` |
| I22 | Reader returns `timeout` | `refresh=failed&class=timeout` |
| I23 | Reader returns `not-a-file` | `refresh=failed&class=not-a-file` |
| I24 | The reader is not wired (the stub throws; test mode off) | `refresh=failed&class=reader-not-wired` |
| I25 | The reader returns a class that is not one of the fixed names, `evil&x=1<script>` | The `Location` does not contain `evil`, `<` or a second `x=` parameter; it still matches `^/gates\?product=<id>&refresh=failed(&class=[a-z-]+)?$` and any class named is one of the nine fixed names |
| I26 | The product row has no repository owner or name | `refresh=no-repository`, and the reader is not called |

- **Verifies:** AC21
- **Caught if broken:** Any wrong query string, a class echoed raw (I25) or a 403 for a failure fails the matching row. I25 is an extra row (a hostile value the real reader cannot produce but a double can), written to prove the class is validated against the list and never echoed raw.

### Table: AC7 with the real reachability implementation (three rows)

Common precondition: the real implementation of `checkRepositoryReadable` (gac-s10b1a) is wired with `setCheckRepositoryReadable`, and `setFetchRepoPath(double)` is set so no fetch is made. Alice warmed the cache. Bob's request goes through the real root listing over the double.

| Test | What the fetch double does for Bob's listing | Expected |
|------|------------------------------------------------|----------|
| I27 | Throws `ArtefactNotFoundError` (404) | state `unreadable`, class `repository-not-visible` |
| I28 | Throws `ArtefactFetchError('boom')` (server error) | class `fetch-failed` |
| I29 | Throws `ArtefactFetchError('slow', 'timeout')` | class `timeout` |

- **Verifies:** AC7 (end to end through the real classification: a 404 is "not visible", not a silent pass)
- **Common expected result:** the double saw an empty path and Bob's token; the result carries no `NOTE-CANARY-A`
- **Caught if broken:** A cache that accepts any answer from the check as success serves the note to Bob

---

## NFR Tests

### N1: a cached read with a valid reachability record adds under 50 ms

- **NFR addressed:** Performance (a cached read with a valid record adds under 50 milliseconds)
- **Measurement method:** Real clock (the budget is real time), the fake pool and doubles answering immediately; warm the cache and Alice's record; time 21 consecutive resolves and take the median
- **Pass threshold:** Median under 50 ms (the median, not the maximum, so a loaded machine does not make it flaky)
- **Tool:** Node `process.hrtime.bigint()`

### N2: tenant isolation holds for reachability records as well as cache entries

- **NFR addressed:** Security (tenant isolation including key collisions)
- **Measurement method:** Two tenants with an identical login `alice`, the same repository and different tokens; tenant-a's Alice has a valid record; tenant-b's Alice resolves with a token that cannot read
- **Pass threshold:** Tenant-b's Alice triggers her own listing (count 1 for her token) and is refused; tenant-a's record never vouches for her
- **Tool:** Node assert

### N3: no token appears in a cache key or value, a result or a log line

- **NFR addressed:** Security (no token in key or value)
- **Measurement method:** Use tokens containing `TOKEN-CANARY`; run a warm, a hit, a failed check and a refresh; capture `console.log`, `console.info`, `console.warn` and `console.error`; search every result (`JSON.stringify`) and every captured line for `TOKEN-CANARY`; scan the source of `tenant-rules-cache.js` and confirm the two key-building expressions (`JSON.stringify([` ... `])`) do not mention a token
- **Pass threshold:** Zero matches
- **Tool:** Node assert. The cache's internal map is not reachable without a test seam, so a direct look at stored keys and values is not possible (see Test Gaps and Risks)

Accessibility: not applicable, the story has no screen (stated in the story). Audit: not applicable here (stated in the story). CSRF and tenant isolation are also covered by I6 to I8, I17 and U9 to U11. The NFR tests assert only their own outcome and add no functional assertions from other criteria.

---

## Out of Scope for This Test Plan

- Resolving and reading the rule file, the product lookup and the classification of read failures (gac-s10b1a); only how the cache and refresh use them is tested here.
- The refusal on the confirm path, the stories-route guard and the relay (gac-s10b1c1 and gac-s10b1c2).
- The refresh button, the notices drawn from `refresh=<outcome>`, and the gates view (gac-s10b2b); recording the hash with results (gac-s10b2a).
- A negative cache for `unreadable`, a cache shared across server machines and a last known good copy (declared out of scope in the story).
- A real two-machine deployment and real GitHub (no way to run either in a plain Node test).

---

## Criteria that need a story edit

No criterion is impossible, but two cannot be tested exactly as worded. The story has not been changed; these are recorded for the owner.

1. **AC11, "the response says it was refreshed less than 30 seconds ago".** The route answers a 303 redirect to `...&refresh=too-soon` (the story's own "Refresh route responses" and AC21). A redirect carries no sentence. The test (I3) asserts the redirect and that nothing was read; the wording belongs to gac-s10b2b. Suggested edit: "Then nothing is read and the response is the `refresh=too-soon` redirect".
2. **AC17, "each waiter retries once with its own token and the retry result is its own".** When one waiter's retry succeeds and stores a good entry, the story does not say whether a later waiter's retry reads again or is served from that entry. Both are consistent with the text and give different reader call counts. U19 (every retry fails, so nothing is cached and three reads are required) and U20 (one waiter) are written for the cases where the answer is unambiguous. Suggested edit: say whether waiters' retries are themselves single flight.
3. **Not a criterion but needed to write the tests (decide at definition of ready).** The story does not name: the form field or parameter that carries the product id in the refresh POST; the name of the refresh handler in `routes/gates.js`; whether the 30-second window uses the injectable clock; the exported names of the real implementations of the reader and the root listing; and a test seam for emptying the cache. The tests isolate each guess in one constant and use a fresh require as the reset.

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| Reachability check weaknesses (a record is per person per product for 60 seconds) | By design, noted in the story (a conditional request is the likely replacement) | Tested as specified (U16); nothing to add |
| The real reader and listing implementation names | Not stated in the stories (the exported names `readTenantRulesFile` and `checkRepositoryReadable` are the injectable entry points, whose default stub throws) | The tests use `realCheckRepositoryReadable` as a proposed name in one constant; the definition of ready must pin it |
| No inspection of stored keys and values | The story names no test seam for the internal maps | N3 uses canaries and a source scan; a read-only `_entriesForTest()` seam is recommended but not assumed |
| U7 (a too-large result is cached) is an interpretation | The story caches "a completed read, including a malformed file"; too-large is reported as malformed | If the owner says it must not be cached, U7 is reversed |
| Refresh window clock | The story says only that entries and records use the injectable clock | If the window uses the real clock I4 and I16 cannot move time; the builder must say so |
| Timing in N1 | Real-time measurement on a shared machine | Median of 21 runs, generous 50 ms budget |
| Ordering of "who is first caller" in U8, U18 to U20 | Which concurrent call reaches the reader first depends on microtask order | The tests read the token the reader actually saw and derive the expectations from it, so they do not depend on order |
| A real two-machine deployment | Cannot be run in Node | The verification script says it is untested; the recorded hash identifies which copy was used |
