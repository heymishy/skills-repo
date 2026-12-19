# AC Verification Script: Record which rule file was in force with each check result

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b2a.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b2a-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story makes every saved rule check result carry four extra facts: which product it was for, the fingerprint (hash) of the organisation's rule file that was in force, whether a file was in force (and if not, why), and the settings that were read from it. A result saved with no rule file says so in words (`no-file`, `no-repository`, `no-product`, `not-read-test-mode`) and a refused stage saves nothing, so an outage, a missing file and a file in force can never be confused. A person checks it using the automated checks and the messages they print.

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root.
2. The checks for this story run with `node tests/check-gac-s10b2a-rule-columns.js`. The whole suite runs with `npm test`, the repository's own test command.
3. After the code is written the file prints one line per check starting PASS or FAIL and ends with a total such as `56 passed, 0 failed`.
4. Pre-code sign-off: read the scenarios and confirm they describe the behaviour you want. Post-merge: run the command and read the lines named in each scenario.

**What "recorded" means here:** Each rule check of a confirmed stage is saved as one row in an append-only table: rows are only ever added, never changed or deleted. Rows saved before this story simply hold nothing (null) in the four new fields.

**Reset between scenarios:** Nothing to reset. Each check builds its own temporary data in memory.

---

## Scenarios

### Scenario 1: The table gains four fields safely

**Covers:** AC1, AC2, AC3

**Steps:**
1. Find the lines for T1 to T6.

**Expected outcome:**
> All say PASS. The table is created first and the four new fields are added after it, each once and each allowed to be empty; running the update twice, or on a brand new database, does not fail; the update never changes or removes a saved row; one new index on tenant, product and time is created once; and starting the server runs the update.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: Old rows come back empty in the new fields

**Covers:** AC2

**Steps:**
1. Find the lines for T7 to T10.

**Expected outcome:**
> All PASS. A row saved without the four new values comes back with all four equal to nothing (null), the other values unchanged, and a saved row of fifteen values keeps each value in its own place, including when two rows are saved together.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: A file in force records its fingerprint

**Covers:** AC4

**Steps:**
1. Find the lines for T18 and T36.

**Expected outcome:**
> Both PASS. Every row of a stage confirmed with a readable, valid rule file says `file` and holds the fingerprint of that file, the same fingerprint the rules reader works out, even when the file was saved with Windows line endings.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: No file in force says why, in words

**Covers:** AC5, AC12

**Steps:**
1. Find the lines for T19, T20, T37 and T47.

**Expected outcome:**
> All PASS, and they match this table. In every case the fingerprint is the word `none`.

| Situation | State recorded |
|-----------|----------------|
| The organisation's repository has no rule file | no-file |
| The product has no repository set | no-repository |
| The journey has no product | no-product |
| The test server with no reader connected | not-read-test-mode |

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: The product is recorded on every row

**Covers:** AC6, AC6b

**Steps:**
1. Find the lines for T21, T22, T23, T38 and T39.

**Expected outcome:**
> All PASS. Every row of a run carries the journey's product; when the journey has no product the field is empty (null) and the state says `no-product`; and the product always comes from the journey, never from the rules.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: The settings that were read are recorded

**Covers:** AC7, AC8

**Steps:**
1. Find the lines for T24, T25, T26 and T40.

**Expected outcome:**
> All PASS. The recorded settings hold exactly six items (the settings, the rejections, the keys not recognised, the schema version, the kinds of notice and whether the settings were applied to the verdict). A rejected setting shows the setting, the value given and the platform floor. A notice about unreadable floors or modes is recorded by its kind only, never by its text.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: A row never claims settings were applied when they were not

**Covers:** AC9, AC9b

**Steps:**
1. Find the lines for T27 to T30, T41 and T42.

**Expected outcome:**
> All PASS. For the definition and definition-of-ready stages the record says the settings were applied to the verdict; for discovery, benefit-metric and test-plan it says they were not, even where an organisation made the mode stricter, and the mode saved on the row is the stricter mode that was acted on.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: A refusal saves nothing; a failed save says so

**Covers:** AC10, AC11

**Steps:**
1. Find the lines for T43 to T46.

**Expected outcome:**
> All PASS. When the rule file cannot be read, or is malformed, the stage is refused and no row is saved. When the file was read fine but saving failed, the page says `Not recorded` and does not say the refusal sentence `this refusal stops the move on to the next stage`; the refusal pages do not say `Not recorded`.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 9: Finding the last file hash for a product

**Covers:** AC13

**Steps:**
1. Find the lines for T11 to T17.

**Expected outcome:**
> All PASS. Asking for a product's last rule file hash gives its most recent recorded hash and time (as text in the international date format), only for the asking organisation's own product; a product with no rows gives nothing (not the word `none`); an old store without the method refuses with the "not wired" message instead of answering nothing.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 10: Odd and oversized keys are kept small

**Covers:** AC15

**Steps:**
1. Find the lines for T31 to T35.

**Expected outcome:**
> All PASS. For a file with 30 unknown keys of 200 characters and a 500 character note, at most 20 keys are recorded (the first 20, in file order), each cut to at most 100 characters (counting whole characters, so no emoji is split), and the note and the file text are never stored. A key with a line break inside is stored in escaped form.

**Result:** [ ] Pass  [ ] Fail
**Notes:** T33 and T35 pin readings the story leaves open (which 20 are kept, how line breaks are stored); the owner confirms them at definition of ready.

---

### Scenario 11: What the automated checks cannot show (real database)

**Covers:** AC1, AC2, AC3 on a real PostgreSQL database

**Steps (optional, for a person with a PostgreSQL test database and the connection set up as for the repository's differential harness):**
1. Start the web app once against that database so the update runs, then start it a second time.
2. In a database client run `SELECT column_name, is_nullable FROM information_schema.columns WHERE table_name = 'gate_check_results'` and `SELECT indexname FROM pg_indexes WHERE tablename = 'gate_check_results'`.

**Expected outcome:**
> The second start has no error. The four new columns each appear once and each allows empty. The index `gate_check_results_tenant_product` appears once next to the existing index. Rows that were there before hold empty values in the four columns.

**Result:** [ ] Pass  [ ] Fail  [ ] Not run (accepted gap)
**Notes:** This step is the stated gap in the test plan. If definition of ready accepts the gap, mark Not run.

---

### Scenario 12: Check list, regression, speed, tenant safety and audit

**Covers:** AC14, NFR performance, security, audit

**Steps:**
1. Run `node scripts/check-gate-list.js` and read the last line.
2. Find the lines T48 to T53 and N1, N2, N3.

**Expected outcome:**
> The command ends with `OK` and a number of entries. All lines say PASS, including the line with a deliberate one-line shift that proves the checker notices a moved line, and the line showing the earlier web tests still pass. Results are only ever added; the lookup filters by tenant and product and orders by time, which is what the new index covers; no file text or token is stored; and every row of a stage with a file in force is fully described.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

## What a person cannot check yet

The view that shows the recorded hash and state to a person is gac-s10b2b and gac-s10c4a. What `runAndRecord` should do when called with no rules at all (finding 6-M5) is an open decision for the owner and is not checked here. The real organisation repository read is covered by the earlier stories.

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
