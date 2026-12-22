# Implementation review: gac-s11a check a proposed organisation rule file before a pull request is opened

**Branch:** feature/gac-s11a (builder commits 0149d4af9 test and 8bdcd6c1a feat; reviewer additions in the commits that carry the added tests and this record). **Reviewer:** an independent Claude Code session, not the session that built it. **Verdict:** PASS WITH FINDINGS. No HIGH or MEDIUM finding. Four LOW findings, none needs a code change before merge; the survivors of the builder's tests were all killed by tests added in this review.

## Spec and quality

- Scope matches the DoR contract (definition of ready contract): new `src/web-ui/routes/gates-rules-check.js`, `src/web-ui/modules/gates-proposal.js`, `src/web-ui/modules/gates-check-rows.js`; two `server.js` branches (GET and POST `/gates/rules/check`) behind `authGuard` only, so the viewer role may use them; `SETTINGS_ROWS` exported and `renderCheckLink` added in `gates-settings.js`; one `args.proposalHref` assignment in `routes/gates.js`; one capability matrix entry; `governance/check-list.json`, the reader (`tenant-rules.js`), the shared CSRF guard and the Playwright config are untouched (tests H5, H6 and `node scripts/check-gate-list.js` pass: 124 entries match).
- The `Object.assign(module.exports, { readRulesForView, shellOptions })` line after the existing `module.exports` line of `routes/gates.js` is sound: both are hoisted function declarations, there is no require cycle (`gates.js` does not require the new route), and keeping the export on its own line means other stories that edit the long export line do not conflict with it. Accepted.
- Every acceptance criterion has a test that really asserts it: AC1 T1 to T4 (three columns, exact sentence once), AC2 T8 to T12 (floor and reader reason, platform value would apply), AC3 T13 to T16, AC4 T17 to T23, AC5 T24 to T31 (reasons, 413, no table), AC6 T32 and T33, AC7 T34 to T40 and R3 (404 indistinguishable, 403, sign-in, viewer), AC8 T41 to T46 and T51, AC9 E1 to E5, AC10 T47, T48 and T50.
- The headline risks, each read in the code and probed:
  - (a) Body read: the handler counts bytes itself (`buf.length`, not characters; added R1 proves it with two byte, three byte and four byte characters split across seven byte chunks). 413 at more than 65536 bytes (exactly 65536 is read, 65537 is refused) is sent before the CSRF check and before any parsing; a declared `content-length` over the limit reads nothing (emitted chunk count 0); chunked bodies are counted the same way; after the limit the handler stops reading (`pause`) and answers with `Connection: close` and `Cache-Control: no-store`. A body already placed on `req.body` is measured too (added R2). Real sockets: see findings L1 and L2.
  - (b) CSRF: no token and a wrong token give 403 and the reader is not called and nothing is echoed (T37, T38); the token comes from the page's form (T48 equals the session token); `csrfGuard` runs after the bounded read and before the product lookup.
  - (c) Tenant scoping: a non-UUID product id and another organisation's product id give the same 404 before any reader call (T34, T35, GET T49); the product list is read for the session's own tenant; the in force column is the gates view's own `readRulesForView` with the person's own token and login, so the per person repository check and the 5 minute cache apply. Added R4 proves it end to end: alice reads and caches a file, bob's token cannot read the repository, and bob's page shows "could not be read" and none of alice's values.
  - (d) Untrusted text: never stored, logged, written or sent (T44, T45; mutations M17 and M18 killed); echoed only escaped in the text area and bounded by the 65536 byte body limit; every reason, value, key and name shown is escaped, control characters replaced, and cut at 100 or 200 characters (rows capped at 50, not recognised keys at 20). `Cache-Control: no-store` on the form, the result, the 404, the 413 and the sign-in redirect (T46, T51).
  - (e) The check calls `interpretTenantRules(text, platform.floors, platform.platformModes)` with `loadPlatformFloors()`, exactly the real reader's arguments: floors and stricter-only rejections shown with the reader's reason (T8 to T15), version 2 keys via the gac-s18a reader (T17 to T23), an identical file ("already in force", T2), empty (T25), exactly 10240 and 10241 file bytes (T28), invalid UTF-8 and a 60000 character single line give a 200 answer (added R7), byte order mark and CRLF hash like the reader (T33).
  - (f) The two shared modules are pure and require only `escHtml` (no route module): rows capped at 50 with "and N more not shown", empty message shown as "no message", prefix option (U1, U2, R8).
  - (g) The GET form for a person who is not signed in redirects to `/auth/github` and looks nothing up (added R3; mutation M23 survived the builder's tests and is now killed).
  - (h) Design tokens pass for all four view files (`H-DESIGN PASS`, compared with origin/master); at 768 and below rows stack, above 768 a table, 320 to 1024 pixel geometry passes (E1 to E5).

## Timings (seconds, wall time alone, Node start-up included, Windows)

| File | Result | Time |
|---|---|---|
| `tests/check-gac-s11a-rule-check.js` (builder, 64 tests) | 64 passed, 0 failed | 2.8 |
| `tests/check-gac-s11a-rule-check.js` (with the added R1 to R8, 72 tests) | 72 passed, 0 failed | 2.5 |
| `tests/e2e/gac-s11a-rule-check.spec.js` (Playwright, Windows, NODE_ENV=test, main node_modules CLI, repo config) | 5 passed | 9.4 (11.3 with start-up) |
| `tests/check-gac-s10c4a-gates-settings.js` | 53 passed | 1.2 |
| `tests/check-gac-s10c4b-gates-states.js` | 37 passed | 1.1 |
| `tests/check-gac-s10b2b1-gates-view-notices.js` | 51 passed | 49.4 (slow, as it was before this story) |
| `tests/check-gac-s10b2b2-refresh-link-and-memo.js` | 67 passed | 4.8 |
| `tests/check-gac-s2-gates-view.js` | 50 passed | 1.7 |
| `tests/check-gac-s3-gate-panel.js` | 36 passed | 0.9 |
| `tests/check-gac-s10b1b-rule-cache.js` | 80 passed | 1.1 |
| `tests/check-gac-s18a-read-v2.js` | 113 passed | 0.4 |
| `tests/check-gac-s19-rule-text.js` | 45 passed | 0.7 |
| `tests/check-gac-s20-results-list.js` | 50 passed | 1.9 |
| `tests/check-lpw-s2-capability-matrix.js`, `tests/check-lpw-s3-matrix-reason.js` | 8 and 3 passed | 0.3 each |
| `scripts/check-gate-list.js` | OK, 124 entries | under 1 |

## Mutations (67 in all: 61 on the Node test, 6 on the browser spec; after each, only the changed file was restored with `git checkout -- <file>` and `git status --short` was empty)

Result key: killed = the builder's tests failed; survived = all builder tests passed; "killed by added" = killed by a test added in this review.

| # | Mutation | Result | Killed by |
|---|---|---|---|
| M01 | limit `>=` 65536 (exactly 65536 refused) | killed | T29 |
| M02 | limit `> 65537` | killed | T29 |
| M03 | limit `> 65535` | killed | T29 |
| M04 | bytes counted as characters | survived; killed by added | R1 |
| M05 | content-length ignored | killed | T30 |
| M06 | content-length limit doubled | killed | T30 |
| M07 | 413 branch removed | killed | T29, T30, W1 |
| M08 | 413 sent after the CSRF check | killed | T29, T30, W1 |
| M09 | CSRF check removed | killed | T37, T38, W1 |
| M10 | CSRF check moved after parsing | killed | T37, T38 |
| M11 | unknown or foreign product not a 404 | killed | T35, T49 |
| M12 | UUID pattern check removed | killed | T34 |
| M13 | products read for another tenant | killed | T1 and 39 others |
| M14 | in force read without the person's token and login | killed | T2 (and R4) |
| M15 | platform floors not applied | killed | T1 and 41 others |
| M16 | platform modes not applied | killed | T1 and 41 others |
| M17 | pasted text logged | killed | T44 |
| M18 | pasted text written to a file | killed | T45 |
| M19 | no-store removed from the result | killed | T46, T51, W1 |
| M20 | no-store removed from the 413 | killed | T30 |
| M21 | `Connection: close` removed from the 413 | survived; killed by added | R2 |
| M22 | no-store removed from the 404 | killed | T46 |
| M23 | GET sign-in redirect removed | survived; killed by added | R3 |
| M24 | POST sign-in redirect removed | killed | T39 |
| M25 | size of a preset `req.body` not measured | survived; killed by added | R2 |
| M26 | text area echo not escaped | killed | T41, T42, T43 |
| M27 | note not escaped | killed | T41, T43 |
| M28 | malformed reason not escaped | survived (reader reasons are fixed text); killed by added | R8 |
| M29 | not recognised key not escaped | survived; killed by added | R6 |
| M30 | not recognised list uncapped | survived; killed by added | R6 |
| M31 | not recognised key cut removed | survived; killed by added | R6 |
| M32 | hidden product field not escaped | survived (id is a validated UUID); killed by added at module level | R8 |
| M33 | back link not escaped | equivalent (the id goes through `encodeURIComponent` first) | none possible |
| M34 | added checks not listed | killed | T17, T18, T19, T23, T42, N2 |
| M35 | declared checks not listed | killed | T20 |
| M36 | version 2 sentence always shown | killed | T21 |
| M37 | version 2 sentence never shown | killed | T21 |
| M38 | hash hidden | killed | T32, T33, W1 |
| M39 | "Nothing has changed" sentence removed | killed | T3, T4 |
| M40 | "platform value would apply" sentence removed | survived; killed by added | R7 |
| M41 | rejected flag never set | killed | T9, T15, N2 |
| M42 | rejected list removed | killed | T8, T10, T11, T12, T15, T19 and others |
| M43 | raise never shown | killed | T1, T13, N2 |
| M44 | malformed file in force shown as no file | survived; killed by added | R5 |
| M45 | unreadable file in force shown as no file | killed | T5 |
| M46 | rows module does not escape | killed | T42, U1 |
| M47 | rows cap 5000 | killed | U1 |
| M48 | "and N more not shown" removed | killed | U1 |
| M49 | value cut 200000 | killed | U1 |
| M50 | setting cut 100000 | killed | U1 |
| M51 | control characters kept | killed | U1 |
| M52 | prefix option ignored | killed | U2 |
| M53 | empty message shown empty | killed | T18 |
| M54 | check type shown as the raw key | killed | T17 |
| M55 | default mode `block` instead of `warn` | survived (the reader always supplies a mode); killed by added | R8 |
| M56 | given value null shown empty | killed | U1 |
| M57 | rejection reason not escaped | survived; killed by added | R8 |
| M58 | rejection setting not escaped | killed | U1 |
| M59 | declared check name not escaped | survived; killed by added | R8 |
| M60 | `authGuard` removed from the GET branch in `server.js` | killed | W1 |
| M61 | `authGuard` removed from the POST branch in `server.js` | killed | W1 |
| B1 | stacking breakpoint 700 instead of 768 | killed | E2 |
| B2 | `overflow-wrap` removed from table cells | equivalent (the container `.gpc` sets it and cells inherit it) | none possible |
| B3 | `overflow-wrap` removed from the page container | killed | E4 |
| B4 | text area `box-sizing` removed | equivalent (the shell sets `* { box-sizing: border-box; }`) | none possible |
| B5 | in-cell label hiding rule disabled above 768 | killed | E3 |
| B6 | header row not hidden at 768 and below | killed | E2 |

67 mutations ran: 50 killed by the builder's tests, 14 survivors killed by the added tests R1 to R8, 3 equivalent mutants (M33, B2, B4). No survivor remains that can be killed.

## Findings

- L1 (LOW, accepted): when a client sends a body over 65536 bytes quickly, the server answers 413 with `Connection: close` while body bytes are still unread, and on loopback the client saw `ECONNRESET` and no 413 (raw socket probe against the real router in test mode: chunked 70000 bytes sent at full speed: reset; the same sent at 20 ms per chunk: 413 with `Connection: close` and `no-store`; a declared `content-length` of 70000 with no body: 413). The platform is safe (nothing was read as a proposal); only the fixed message may not reach the browser of someone who pastes more than 64 KB. A possible later improvement is to drain and discard further data for a short time before closing; not required by the acceptance criteria.
- L2 (LOW, accepted): a body that never ends (headers promise 100 bytes, 8 are sent) keeps the request open with no timer of the handler (probe: still open after 3 seconds). It is bounded only by the Node server's own request timeout, the same as the shared CSRF guard's reader for every other form in the application, and the bytes held are capped at 65536. Not specific to this story.
- L3 (LOW, accepted): the 403 from the shared `csrfGuard` has no `Cache-Control: no-store`. It echoes nothing (fixed text `Forbidden`), so AC8's concern about pasted text does not arise; the guard is shared and its file is out of scope by the contract.
- L4 (LOW, fixed): the builder's tests did not cover multi byte counting, `Connection: close`, a body preset on the request, the form's sign-in redirect, a colleague's cached read shown to a person whose token cannot read, a malformed file in force, the not recognised cap and bounds, and direct escaping of module inputs (10 mutations survived). Added R1 to R8 (72 tests in the file, from 64).

## What was added

`tests/check-gac-s11a-rule-check.js`: R1 (byte counting with multi byte characters across tiny chunks), R2 (`Connection: close`, preset body measured), R3 (form sign-in redirect), R4 (per person scoping of the in force column), R5 (malformed file in force), R6 (not recognised keys escaped, cut, capped), R7 (rejected sentence, invalid UTF-8 body, very long single line), R8 (direct module escaping and the default mode). No source file was changed.

## What could not be run

- A real GitHub reader: the repository read is a test double at the adapter, as the builder's tests and the plan state; the real resolver, cache and per person check ran.
- Linux and CI browser run: the Playwright spec ran on Windows only; it is in the extended lane and non-blocking.
- Real browser upload over a real network: only raw loopback sockets against the router of `server.js` in test mode (fake in-memory database) were used for the 413, chunked and slow body probes.
- The full `npm test` and `scripts/run-all-tests.js`, by the rules of this work.

## Controls

The working tree was clean after every mutation. Design token check passes for the four view files; `scripts/check-gate-list.js` passes; the capability matrix tests pass.
