# AC Verification Script: Resolve a product's repository for its own tenant and read its rule file through the repository connection

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1a.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1a-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

This story is code only: it finds a product's own repository for the signed-in person's own organisation, reads the organisation's rule file with that person's own sign-in, and names every way the read can fail. There is no screen yet (screens and the refusal message come in later stories). A person can read the descriptions to confirm the behaviour is right before the code is written, and can run the tests and read what they print afterwards. The tests use a pretend GitHub on your own computer; nothing real is contacted and no real token is used.

---

## Setup

**Before you start:**
1. Have a copy of the repository and Node installed. Every command is run from the repository root.
2. The whole test suite runs with `npm test`. This story's own tests run with `node tests/check-gac-s10b1a-resolve-tenant-rules.js`.
3. Before the code is built that command prints a failure (the code it needs does not exist yet). That is the expected starting point.

**What a pass looks like:** a tick next to every check, no cross, no error at the end. The run takes a few seconds because some checks wait for a pretend slow server.

**Reset between scenarios:** nothing to reset; the tests change no real files.

---

## Scenarios

### Scenario 1: A connected repository's file is read and applied

**Covers:** AC1, AC5

**Steps:**
1. Run the command above and find the lines about a connected repository, the person's token, and a missing provider.

**Expected outcome:**
> Ticks. The rule file is requested once, from the product's own organisation and repository, using the signed-in person's token. The answer says a file was read and carries the settings it holds (for example, acceptance criteria minimum 4). A product with no provider recorded is treated as GitHub.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: One organisation never sees another's repository

**Covers:** AC2, AC3

**Steps:**
1. Find the lines about two tenants (organisations), the other tenant's product, and the lookup statement.

**Expected outcome:**
> Ticks. Each organisation is sent to its own product's repository only. Asking for another organisation's product answers "product not found" and nothing is read. The lookup uses both the organisation and the product, never the feature name.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: No repository, no product, unsupported provider

**Covers:** AC4, AC6, AC16, AC17

**Steps:**
1. Find the lines about a product with no repository, local mode, no product on the journey, a provider that is not GitHub, and a database error.

**Expected outcome:**
> Ticks. No repository and no product both mean the platform's own values apply, with two different named states and no network call. A provider other than GitHub is named "provider-unsupported" and no network call is made. A database failure is named "lookup-failed" and nothing crashes.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: Every way the read can go wrong has a name

**Covers:** AC7, AC8, AC9, AC10, AC13

**Steps:**
1. Find the lines about no file, a repository the token cannot see, a refused sign-in, a server error, a rate limit, an unreadable answer, a slow answer, a folder, and a link.

**Expected outcome:**
> Ticks. A readable repository with no file means "no file" and the platform values apply. A repository the token cannot see is "repository-not-visible". Sign-in refused (401), forbidden (403), server error (500), rate limit (429) and an unreadable answer are all "fetch-failed". An answer that takes too long is "timeout". A folder or a link where the file should be is "not-a-file". If the reader has not been connected outside test mode, the answer is "reader-not-wired" and the unconnected stand-ins give their exact message: `Adapter not wired: readTenantRulesFile. Call setReadTenantRulesFile() with a real implementation before use.`

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: One time limit for the whole read

**Covers:** AC11

**Steps:**
1. Find the lines about the slow server and the budget.

**Expected outcome:**
> Ticks. When the first request takes 0.9 seconds and the second would take another 0.9, the read gives up in under 2 seconds in total (not 1.8 and then success) and the answer is "timeout". The second request is given only the time left.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: A file over 1 MB

**Covers:** AC12

**Steps:**
1. Find the lines about a file of 1,200,000 bytes and the exact 1 MB boundary.

**Expected outcome:**
> Ticks. The answer is "malformed" with the words `the file is over 1 MB and cannot be read`. A file exactly 1 MB long, which GitHub returns as empty text, is reported as `the file is empty` instead.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: Test mode and the shape of the answer

**Covers:** AC14, AC15, AC19

**Steps:**
1. Find the lines about test mode, the seven states and the notices.

**Expected outcome:**
> Ticks. In test mode with no reader connected, nothing is looked up and the state is "not-read-test-mode". The answer has exactly the same list of fields for each of the seven states (no-product, no-repository, no-file, file, malformed, unreadable, not-read-test-mode). When the platform's own floors file and modes file are damaged, the answer carries notices saying so.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: Which organisation is meant

**Covers:** AC18

**Steps:**
1. Find the lines about the journey's organisation and the signed-in person's organisation.

**Expected outcome:**
> Ticks. When the journey has no organisation, the signed-in person's is used. When both are present and differ, the answer is "tenant-mismatch" and nothing is read. (The logged message for this case is not checked here; it is checked in a later story.)

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 9: Speed and secrecy

**Covers:** the story's non-functional requirements

**Steps:**
1. Find the last three checks.

**Expected outcome:**
> Ticks. A read that is slow at both steps still finishes in under 2 seconds. The sign-in token, the file path and the text of a rule file never appear in anything printed or in the failure descriptions. Every database lookup names the organisation.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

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

**Overall verdict:** [ ] All pass  [ ] Failures found
