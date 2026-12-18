# AC Verification Script: Deliver the refusal to the board and the journey page without a database pool, and wire the real reader for two tenants

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1c2.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1c2-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story makes sure the refusal built in the previous story (gac-s10b1c1) actually reaches a person: on the board when they press Advance, and on the journey page when they confirm from the form. It also makes sure the real reader of rule files is switched on in the running server and reads each organisation's own repository.

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root.
2. The automated checks run with `node tests/check-gac-s10b1c2-relay-wiring.js`. The whole suite runs with `npm test`. After the code is written the file prints one line per check starting PASS or FAIL and ends with a total.
3. For Scenarios 8 and 9 (seeing the messages yourself) the proposed test file also has a sample mode: `node tests/check-gac-s10b1c2-relay-wiring.js --write-samples samples`. It writes, into a new folder called `samples`, the refusal page as a web page file for a malformed file and for an unreadable repository, and a board sample page. This mode is a convenience the builder is asked to include (it is listed in the test plan's out-of-scope and gaps notes as a manual aid, not an acceptance criterion). If it is missing, use the alternative in Scenario 9.

**Reset between scenarios:** Delete the `samples` folder before re-running the sample command.

---

## Scenarios

### Scenario 1: The board relay can read the rule file without being given a database

**Covers:** AC1, AC2

**Steps:**
1. Run the check file and find the lines starting `PASS: I1`, `PASS: I2` (a product with a connected repository, with and without a database address set) and `PASS: I3` (local mode, no database).

**Expected outcome:**
> All three say PASS. The plan states what is proven: the file is really fetched for the product's own repository when the board's Advance is pressed (not silently skipped), and in local mode with no database the stage advances using the platform's own values with no error.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 2: The board receives the full refusal sentence for each kind of failure

**Covers:** AC3

**Steps:**
1. Find the six lines I4 to I9 (malformed 422, repository not visible 502, timeout 504, a folder where the file should be 422, another organisation's journey 404, database lookup failure 503) and the line I10.

**Expected outcome:**
> All say PASS. For each, the answer given to the board carries the complete sentence, for example `Rule file governance/tenant-rules.json: GitHub did not answer in time. Confirm again in a minute. The stage is already recorded as complete and its artefact committed; this refusal stops the move on to the next stage.` Other kinds of failure are unchanged. Pre-code note: the other-organisation row is a contrived case (the board's own check already stops a journey of another organisation), so it only proves the message is not lost.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 3: The board shows the sentence, not "Advance failed."

**Covers:** AC4

**Steps:**
1. Find the two lines starting `PASS: U1` and `PASS: U2`.

**Expected outcome:**
> Both say PASS. U1 says the board's message function returns the refusal sentence; U2 says that when no sentence is supplied the board falls back to "Advance failed.", which is why the relay must supply it. These pass even before the code is written because the board file is not edited; they guard against someone editing it.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 4: The journey form shows a page, not raw text

**Covers:** AC5

**Steps:**
1. Find the lines I11 to I14.

**Expected outcome:**
> All say PASS: a browser gets a titled page containing the message, with a Back link; a made-up hostile message is shown as harmless text; a scripted caller that does not ask for a page still gets the plain data answer.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 5: Two organisations read their own files through the real reader

**Covers:** AC6

**Steps:**
1. Find the five lines I15 to I19.

**Expected outcome:**
> All say PASS. They prove, against a pretend GitHub that runs only on your own computer and can never reach the internet: organisation A and organisation B get different settings (A: 4 and 4, note `NOTE-A`; B: 6 and 5, note `NOTE-B`); each organisation's file was requested with that organisation's own sign-in only; a second person at A causes exactly one check of the repository's top-level listing; a repository nobody can see is refused with the "repository not visible" reason; and no request left the computer.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 6: The server switches the reader on only in real use

**Covers:** AC7, AC8

**Steps:**
1. Find the lines U3 and U4 (the scan of `server.js` and its self-test) and U5 and U6 (the unswitched readers).
2. Optional: open `src/web-ui/server.js`, search for `wireTenantRulesReader` and confirm it sits inside a block that begins `if (process.env.NODE_ENV !== 'test')`.

**Expected outcome:**
> All say PASS. Without the switch-on call, asking either reader to work stops with the messages `Adapter not wired: readTenantRulesFile. Call setReadTenantRulesFile() with a real implementation before use.` and `Adapter not wired: checkRepositoryReadable. Call setCheckRepositoryReadable() with a real implementation before use.` (the second message is expected by analogy; the story states it only as "the same stub").

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 7: The check list still matches the code

**Covers:** AC9

**Steps:**
1. Run `node scripts/check-gate-list.js`.
2. Find the lines I20 to I24.

**Expected outcome:**
> The command ends with no errors and all five lines say PASS (including the deliberate line shift, proving the checker notices a moved line). These pass before the code is written too; they protect against a future slip.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 8: See the refusal on the journey page (local, no database needed)

**Covers:** AC5 (how it looks to a person)

**Steps:**
1. Run `node tests/check-gac-s10b1c2-relay-wiring.js --write-samples samples`.
2. In the `samples` folder, double-click `journey-refusal-malformed.html` to open it in your browser. Then open `journey-refusal-unreadable.html`.
3. Look at the browser tab title, the heading, the message and the link at the bottom.

**Expected outcome:**
> The tab has a title (for example "Rule file refused" or similar wording chosen by the builder). The page heading is followed by one paragraph beginning `Rule file governance/tenant-rules.json` and ending `...this refusal stops the move on to the next stage.` For the malformed sample the paragraph reads `Rule file governance/tenant-rules.json is malformed: not valid JSON.` followed by `Fix the file at governance/tenant-rules.json and commit it; it is read again automatically within 5 minutes (another server can take that long too), then confirm again.` For the unreadable sample it contains `Your sign-in cannot see this repository, or it is empty. Ask a repository owner to give you access, then confirm again.` At the bottom is a link beginning `Back` that goes to a page on the same site. Nothing shows curly-brace data or the word `error` as raw text. The word "refresh" appears nowhere.

**Negative check (what broken looks like):** the page shows `{"error":"rule-file-malformed","message":...}` as plain text, or has no title, or no Back link.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 9: See the refusal on the board (local, no database needed)

**Covers:** AC3, AC4 (how it looks to a person)

**Steps:**
1. In the same `samples` folder, double-click `board-refusal.html` to open it in your browser. It is the real board script with one card, and a stand-in for the network that answers with exactly what the real relay produced for a refused stage.
2. Click the Advance button on the card.
3. A browser message box opens. Read it, then click OK.
4. Repeat from step 1 for each `board-refusal-*.html` file the sample command wrote (one per kind: malformed, repository not visible, timeout, folder, database lookup failure).

**Expected outcome:**
> The message box shows the whole refusal sentence for that kind (the same words as in Scenario 2), not the text `Advance failed.`.

**Negative check:** the message box says only `Advance failed.`, or shows curly-brace data.

**If the sample mode is not provided:** open the test output of Scenario 2 and compare the sentence in the `reason` field of each row with the sentences in the plan's table; you will not see the message box itself.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 10 (optional): See both on a full local test server

**Covers:** AC1, AC3, AC5 (end to end)

This needs a local database and a pretend GitHub, so it is for someone comfortable with a terminal. Use it only if your local setup already runs the web application with a database.

**Steps:**
1. Start the pretend GitHub: `node tests/check-gac-s10b1c2-relay-wiring.js --serve-fake-github 4010 malformed` (proposed second helper mode; it serves a malformed rule file for every repository). If this mode does not exist, skip this scenario.
2. Start the web application pointing at it. PowerShell (load your `.env` first, then start):
```powershell
Get-Content .env | Where-Object { $_ -notmatch '^#' -and $_ -ne '' } | ForEach-Object { $k,$v = $_ -split '=',2; Set-Item "env:$k" $v }
$env:GITHUB_API_BASE_URL = 'http://127.0.0.1:4010'
node src/web-ui/server.js
```
bash:
```bash
export $(grep -v '^#' .env | xargs) && GITHUB_API_BASE_URL=http://127.0.0.1:4010 node src/web-ui/server.js
```
3. Sign in, open a product that has a connected repository, start a feature to a stage that has rule checks (discovery to definition of ready), finish its chat step, and on the board press Advance on its card. Then do the same from the journey page's confirm button.

**Expected outcome:**
> On the board a message box shows `Rule file governance/tenant-rules.json is malformed: not valid JSON.` followed by the fix sentence and the "already recorded as complete" sentence. On the journey page you see the titled page of Scenario 8. The stage shows as already complete but you are not moved to the next stage.

**Result:** [ ] Pass  [ ] Fail  [ ] Not run
**Notes:** 

---

## What cannot be seen on a local test server

- **The real GitHub top-level listing** (the check that a colleague's cached file may be shown to you): a local pretend server proves the web address and the sign-in header, but not how real GitHub answers for an empty repository (it answers "not found", shown as "repository not visible"), for an organisation that requires approval or single sign-on (it answers 403, shown as "GitHub refused or failed the request"), or for a rate limit. A person must try these once against a real test repository and record the result here: [ ] done  [ ] not done.
- **Real expired sign-in tokens, several server machines and real timings** on the deployed staging server.
- **The cache lag** of up to 5 minutes between machines (see gac-s10b1b).
- **The refresh button** (arrives with gac-s10b2b): no message in this story mentions refreshing.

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

**Overall verdict:** [ ] All pass  [ ] Failures found
