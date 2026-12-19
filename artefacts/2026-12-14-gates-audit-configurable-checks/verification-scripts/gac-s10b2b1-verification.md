# AC Verification Script: Show the read state of the organisation's rule file on the gates view, with a product selector and a refresh control

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b2b1.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b2b1-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story makes the gates page tell a person, in fixed words, which state their organisation's rule file is in: no repository connected, no rule file found, could not be read, or malformed. Each state says what to do next, so an outage, a missing file and a broken file are never confused. The page also gains a product selector and, for people who may confirm stages, a refresh button. The sentences are moved into one shared place so the page and the refusal message can never drift apart. A person checks it using the automated checks and the messages they print, plus one short manual look at the page.

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root.
2. The checks for this story run with `node tests/check-gac-s10b2b1-gates-view-notices.js`. The whole suite runs with `npm test`, the repository's own test command.
3. After the code is written the file prints one line per check starting PASS or FAIL and ends with a total such as `50 passed, 0 failed`.
4. Pre-code sign-off: read the scenarios and confirm they describe the behaviour you want. Post-merge: run the command and read the lines named in each scenario.

**What a "notice" means here:** a block at the top of the product section of the gates page that begins with a state word (`No repository:`, `No rule file:`, `Could not read:`, `Malformed:`) and is announced by screen readers as an alert.

**Reset between scenarios:** Nothing to reset. Each check builds its own temporary data in memory.

---

## Scenarios

### Scenario 1: Each of the nine reasons a file could not be read has its own sentence

**Covers:** AC1

**Steps:**
1. Find the lines for T1, T9 and T10.

**Expected outcome:**
> All PASS. When the rule file cannot be read the page shows a `Could not read:` notice, and for each of the nine reasons it shows exactly that reason's sentence, the same sentence the stage-confirm refusal uses, followed by "A colleague with access may see a different result." and "Moving on from a checked stage is refused for this product until it can be read."

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: The three other notices

**Covers:** AC2, AC3, AC4, AC6

**Steps:**
1. Find the lines for T11 to T14 and T16.

**Expected outcome:**
> All PASS, and they match this table. Every notice is an alert block that begins with its state word.

| Situation | Notice begins | What it also says |
|-----------|---------------|-------------------|
| No repository is connected to the product | No repository: | the platform's own values apply, with a link to that product's page |
| A repository was read and holds no rule file | No rule file: | the platform's own values apply |
| The file is malformed | Malformed: | the reason (for example the file holds a duplicate key), the fix instruction, and that moving on from a checked stage is refused until it is fixed |

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: An outage never reads as "the platform values apply"

**Covers:** AC5

**Steps:**
1. Find the line for T15.

**Expected outcome:**
> PASS. When the file could not be read, the notice never uses the words of the two "platform's own values apply" notices and never says the platform's values apply or were applied, so a person is not told that nothing is wrong when something is.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: The refresh button is shown to the right people

**Covers:** AC7

**Steps:**
1. Find the lines for T6, T7, T17, T18 and T19.

**Expected outcome:**
> All PASS. A person who may confirm stages sees a refresh button (a real button, reachable with the keyboard) inside a form that posts to the existing refresh address with the product and the security token of the session. A viewer sees no button, and neither does a person whose role cannot be worked out. One check uses the real role lookup with a viewer and an ordinary user, so the page and the refresh route use the same rule.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: What the page says after a refresh

**Covers:** AC8, AC9, AC10, AC11

**Steps:**
1. Find the lines for T20 to T26.

**Expected outcome:**
> All PASS, and they match this table. Text from the address is never copied onto the page: an unknown outcome shows nothing, an unknown reason shows `fetch-failed`, and a missing reason also shows `fetch-failed`. A reason given with any outcome other than a failure is ignored. The `No repository:` notice never appears twice, and the outcome notice sits directly above the state notice.

| Outcome in the address | The page says | Kind of block |
|------------------------|---------------|---------------|
| ok | Refreshed. | status |
| too-soon | Refreshed less than 30 seconds ago. | status |
| failed with reason timeout | Could not refresh (timeout); the earlier copy is still in use. | alert |
| no-repository | the `No repository:` notice | alert |

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: Choosing a product

**Covers:** AC12, AC12a, AC12b, AC12c

**Steps:**
1. Find the lines for T27 to T31.

**Expected outcome:**
> All PASS. A product that is not a valid identifier, or that belongs to another organisation, gives "not found" and nothing is read. With no choice made the page shows the first product by name that has a connected repository, with links to the others, the current one marked. A tenant with one product has no selector. A tenant with no connected repository shows the `No repository:` notice linking to the products list, and a chosen product with no repository links to its own page; in both cases nothing is read from GitHub.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: Safe output

**Covers:** AC13

**Steps:**
1. Find the line for T33 and the lines N2 and N5.

**Expected outcome:**
> All PASS. Markup in a malformed reason, a product name or a class is shown as harmless text; hostile values in the address are never copied back; and no sign-in token ever appears in a page.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: One source for the wording

**Covers:** AC14

**Steps:**
1. Find the lines for T1 to T5.

**Expected outcome:**
> All PASS. The ten sentences live only in the shared wording file; the refusal code and the gates page both use it; none of the sentences is typed again anywhere else; the old comment saying the sentences belong to the refusal code is rewritten; and the new page module takes its text escaping from the shared page shell, not from the gates route (which would create a loop).

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 9: Failures never look like silence

**Covers:** AC15

**Steps:**
1. Find the lines for T34 and T35.

**Expected outcome:**
> All PASS. If the rules lookup throws, the page still opens and shows `Could not read:` for a database fault (`lookup-failed`). If it returns a reason or a state nobody has heard of, the page shows `Could not read:` for `fetch-failed`. The block is never empty, and no error message is shown. States that need no notice here (a file read fine; a test server with no reader) show none and do not fail.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 10: The page with the real lookup and with no database

**Covers:** the rules outside the criteria

**Steps:**
1. Find the lines for T32, T36, T37, T38 and T39.

**Expected outcome:**
> All PASS. The page asks for the rules with the signed-in person's own token (never a colleague's), shows exactly what the rules lookup returned and works out no rule itself, works the same with the real lookup as with the test double, shows no product section when there is no database, uses a tenant-limited and name-ordered product list, and has a refresh form that matches the route that already exists.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 11: Check list, earlier tests, design tokens, speed, audit

**Covers:** AC14 (regression), NFR performance, accessibility, audit

**Steps:**
1. Run `node scripts/check-gate-list.js` and read the last line.
2. Find the lines T40 to T45 and N1, N3, N4.

**Expected outcome:**
> The command ends with `OK` and a number of entries. All lines say PASS, including the line with a deliberate one-line shift that proves the checker notices a moved line, and the line that runs the five earlier tests (the confirm refusal, the relay wiring, the web modes, the gates view and the gate panel tests) unchanged. The design token check passes on every changed file. The page asks for the rules once per view; no check asserts a 50 millisecond figure on a first view; the notices, buttons and links carry the right roles; and opening the page with any refresh outcome writes nothing.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 12: A person looks at the page (manual, 768px review)

**Covers:** the layout of the selector and notices, which no automated check can show (no criterion depends on it)

**Steps (the platform owner, at definition of ready, with the app running):**
1. Open `/gates` signed in as a person who may confirm stages, on a tenant with at least two products, one of them with a repository. Narrow the window to 768px wide, then wider.
2. Cause each of the four notices (a product with no repository; a repository with no rule file; a rule file that cannot be read, for example by revoking access; a malformed file) and read each against `DESIGN.md`'s rules for notices and for its 768px behaviour.

**Expected outcome:**
> The selector and the notice block sit at the top of the product section, above the key and the diagrams, use the design system's look, and stay readable and unclipped at 768px and below. The refresh button can be reached with the Tab key and used with the keyboard.

**Result:** [ ] Pass  [ ] Fail  [ ] Not run (owner reviews at DoR)
**Notes:** This is the structural check the story assigns to the platform owner. It is not an automated test and no acceptance criterion depends on it.

---

## What a person cannot check yet

The refusal link in the confirm refusal and the live read time limit with its memory (story gac-s10b2b2, released together with this one); labels for rows recorded before rule files existed (gac-s20); the settings block (gac-s10c4a and gac-s10c4b). A real GitHub read and a real database are not run by these checks; the earlier stories cover the real reader.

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

**Overall verdict:** [ ] All pass  [ ] Failures found
