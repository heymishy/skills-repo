# AC Verification Script: Point a refused move on at the refresh control, and bound the cost of the live read on the gates view

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b2b2.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b2b2-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story does two things. First, when a move on to the next stage is refused because the organisation's rule file cannot be read (or is malformed), the message now ends with "Or press refresh on the gates view for this product.", and a browser page shows a link "Open the gates view for this product". Second, the gates view no longer hangs or repeats a slow request while the file is unreadable: it gives up after 1.7 seconds, shows the "Could not read" notice, and remembers that result for 10 seconds for the same person and product. Pressing refresh forgets it at once. It is released together with the sibling story gac-s10b2b1 (the view and the refresh control), so some scenarios need that story built. A person checks it using the automated checks and the messages they print.

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root.
2. The checks for this story run with `node tests/check-gac-s10b2b2-refresh-link-and-memo.js`. The whole suite runs with `npm test`, the repository's own test command.
3. After the code is written the file prints one line per check starting PASS or FAIL and ends with a total such as `64 passed, 0 failed, 64 total` (plus the three non-functional checks N1 to N3).
4. Pre-code sign-off: read the scenarios and confirm they describe the behaviour you want. Post-merge: run the command and read the lines named in each scenario.

**Words used here:** the "eight classes" are the refusals for a repository that cannot be seen, a failed or refused request, a timeout, a path that is not a plain file, a reader that is not set up, a repository that is not on GitHub, a database fault, and a malformed file. The "two classes" are "this journey does not belong to your organisation" and "this journey's product could not be found". Those two never mention refresh, because the view answers "not found" for another organisation's product.

**Reset between scenarios:** Nothing to reset. Each check builds its own temporary data in memory. One check (T36) really waits about 1.7 seconds; no other check waits.

---

## Scenarios

### Scenario 1: A refused move on tells the person where to press refresh

**Covers:** AC1, AC1a

**Steps:**
1. Find the lines for T10 to T20 and T25 and T26.

**Expected outcome:**
> All say PASS. For each of the eight classes the message ends with "Or press refresh on the gates view for this product." and the answer carries a refresh address of the form `/gates?product=<the product's id>`. The address is written in lower case. When the product id is not a proper UUID (a standard identifier) there is no sentence and no address. The review step that follows the definition stage refuses in the same way. A journey with no product is not refused at all.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: The refusal page shows one link

**Covers:** AC2, AC3

**Steps:**
1. Find the lines for T21 to T24.

**Expected outcome:**
> All PASS. In a browser the page shows the message, including its last sentence, in the first paragraph. A second paragraph holds one link with the words "Open the gates view for this product" that goes to `/gates?product=<id>`. For the two classes ("does not belong to your organisation" and "product could not be found") the page and the answer have no link, no refresh address and no mention of refresh. A hostile product id (one containing a quote or a script tag) produces no link and no script.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: The board relays the address and shows the sentence

**Covers:** AC5

**Steps:**
1. Find the lines for T27 to T30.

**Expected outcome:**
> All PASS. When the board's Advance button is refused, the answer it relays carries the refresh address for the eight classes and not for the two. The address is carried only when it starts with `/gates?product=` (an off-site address, a script address or a number is dropped). The board shows the sentence as plain text; no link is added on the board.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: Three merged test files and the check list

**Covers:** AC4, AC4a, AC4b

**Steps:**
1. Find the lines for T54 to T61.
2. Run `node scripts/check-gate-list.js` and read the last line.

**Expected outcome:**
> All PASS. The two older test files named in the plan's section "Merged tests that change" have been edited exactly as listed, and still pass; the third file (`check-gac-s10c2-web-modes.js`) has not been edited and passes. The check list command ends with `OK`, and the line with a deliberate one-line shift (T61) shows the check can notice a moved line.

**Result:** [ ] Pass  [ ] Fail
**Notes:** The older files change only in the places listed in the plan: the helper that builds the expected message, the key list in tests T9 to T18, test T46 (reversed for the eight classes, kept for the two), the relay tests I4 to I8, and the page tests I11 and I12. Anything else changed is a defect.

---

### Scenario 5: The gates view gives up after 1.7 seconds

**Covers:** AC6

**Steps:**
1. Find the lines for T31 to T36.

**Expected outcome:**
> All PASS. With a reader that never answers, the page still completes, shows "Could not read" with the timeout sentence, and every timer that was started was cleared. The default limit is 1700 milliseconds (seen through the timer the code asks for, without waiting). A late answer after the limit is ignored and causes no error. A resolver that fails with an error is shown as "lookup-failed". One marked TIMING check really waits and the page returns in under 2000 milliseconds.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: A reload within 10 seconds makes no new request

**Covers:** AC7, AC7a

**Steps:**
1. Find the lines for T2, T34, T37, T38 and T39.

**Expected outcome:**
> All PASS. Opening the view twice within 10 seconds for the same person and product reads the file once. At exactly 10 seconds the entry has expired and the file is read again. The memory is only asked after the product has been checked and found to have a repository, and before any read.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: Pressing refresh forgets the remembered result

**Covers:** AC8, AC8a

**Steps:**
1. Find the lines for T43 to T53.

**Expected outcome:**
> All PASS, and they match this table. The refresh is driven through the real file reader, so a refresh that really reads the file is what makes the notice go away.

| What happens on refresh | Is the remembered result forgotten? |
|-------------------------|-------------------------------------|
| The file is read (ok), also with the id typed in upper case | Yes, before the redirect |
| Refreshed less than 30 seconds ago (too-soon) | Yes |
| The refresh failed, including a thrown error | Yes |
| No repository is connected | Yes |
| No sign-in (redirected to sign in) | No |
| The security token is refused | No |
| The product id is not a proper identifier (not found) | No |
| The product belongs to another organisation (not found) | No |

Only this person's entry for this product is forgotten; a colleague's entry and the person's entry for another product stay.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: One person or product never affects another

**Covers:** AC9

**Steps:**
1. Find the lines for T3, T40 and T53.

**Expected outcome:**
> All PASS. A remembered "could not read" for one person does not show for a colleague, for the same person's other product, or for the same login in another organisation.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 9: The memory is small and holds no secrets

**Covers:** AC9a

**Steps:**
1. Find the lines for T7 and T8, and the line for N2.

**Expected outcome:**
> All PASS. After 501 different entries only 500 are held and the oldest is gone. What is held is only the class name and the time it was written; the sign-in token and file text never appear.

**Result:** [ ] Pass  [ ] Fail
**Notes:** T8 watches the memory through a built-in map; if the builder holds entries differently the plan asks for a small inspection function instead (see the plan's Coverage gaps).

---

### Scenario 10: Only "could not read" is remembered

**Covers:** AC10

**Steps:**
1. Find the line for T42.

**Expected outcome:**
> PASS. For a file in force, no file, no repository, a malformed file, the test-mode state and no product, opening the view twice reads twice and the memory stays empty.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 11: The memory module on its own

**Covers:** the memory rules (B4: owner confirmation item on the rule memory)

**Steps:**
1. Find the lines for T1 to T6, T9 and T41.

**Expected outcome:**
> All PASS. Six functions are exported. The key holds the organisation, the product (in lower case) and the person's login, and two different combinations never collide. An empty login is never stored or read. The default clock is the real clock.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 12: Regression, hygiene and cost

**Covers:** NFR performance, security, rules outside the ACs

**Steps:**
1. Find the lines T62 to T64 and N1 and N2.

**Expected outcome:**
> All PASS. The new test file builds its requests with the shared test helper. The new memory module has no hard-coded colours. The refresh sentence is written in one place only (the shared wording module). An unreadable product costs at most two requests per 10 seconds per person and product.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 13: Keyboard check of the refusal page link (accessibility)

**Covers:** NFR accessibility, AC2

**Steps (a person with a browser and a running copy of the web app with a product whose rule file cannot be read, for example a repository the signed-in person cannot see; optional until the build is in a test environment):**
1. Sign in, open a journey for that product, and confirm a checked stage so the move on is refused.
2. On the "Rule file refused" page press the Tab key.

**Expected outcome:**
> The link "Open the gates view for this product" receives focus before "Back to journeys", with a visible focus outline, and pressing Enter opens the gates view for that product, where the "Could not read" notice and the refresh button appear. Pressing the refresh button after the file is fixed shows no "Could not read" notice.

**Result:** [ ] Pass  [ ] Fail  [ ] Not run (markup asserted by N3)
**Notes:** The markup is asserted by N3; this step adds the real keyboard walk. No criterion depends on layout, so no screenshot comparison is needed.

---

### Scenario 14: Design token check (hasDesignSystemTrack)

**Covers:** the design system rule for this story (no criterion is layout-dependent)

**Steps:**
1. Run `node scripts/check-design-tokens.js src/web-ui/modules/tenant-rules-view-memo.js` (the same check is test T63).
2. Run `node scripts/check-design-tokens.js src/web-ui/routes/journey.js --base master` `node scripts/check-design-tokens.js src/web-ui/routes/gates.js --base master` and `node scripts/check-design-tokens.js src/web-ui/routes/products.js --base master`.

**Expected outcome:**
> Each command ends with exit code 0 and no colour outside the design tokens is reported as added by this story. The refusal link uses the existing link style, and the existing 768 pixel behaviour of the shared page shell is unchanged.

**Result:** [ ] Pass  [ ] Fail
**Notes:** The commands in step 2 judge only colours added since `master`, so colours that were there before this story do not fail them.

---

## What a person cannot check yet

The view, its notices and the refresh button come from gac-s10b2b1 and are released with this story; the settings display and the continuous integration note come later (gac-s10c4a, gac-s10c4b). The stale notice of up to 10 seconds that a second server can show after a refresh is documented in the story and is not tested. The reader's abandoned read that may still fill the 5 minute cache a moment later is not tested. The real GitHub, with a real two-request cost, is not reached by the automated checks.

---

## Summary

| Scenario | Result | Notes |
|----------|--------|-------|
| Scenario 1 | | |
| Scenario 2 | | |
| Scenario 3 | | |
| Scenario 4 | | |
| Scenario 5 | | |
| Scenario 6 | | |
| Scenario 7 | | |
| Scenario 8 | | |
| Scenario 9 | | |
| Scenario 10 | | |
| Scenario 11 | | |
| Scenario 12 | | |
| Scenario 13 | | |
| Scenario 14 | | |

**Overall verdict:** [ ] All pass  [ ] Failures found
