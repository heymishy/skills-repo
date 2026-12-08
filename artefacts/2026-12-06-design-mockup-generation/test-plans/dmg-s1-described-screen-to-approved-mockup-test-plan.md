## Test Plan: Take a described screen to an approved mock-up with a standalone preview

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s1-described-screen-to-approved-mockup.md`
**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e1-approved-mockup-skeleton.md`
**Test plan author:** Claude (agent)
**Date:** 2026-12-07
**Test runner:** `npm test` (`scripts/run-all-tests.js`, which picks up `tests/check-*.js`); browser tests with `npm run test:e2e` (Playwright)

---

## Approach

The behaviour lives in `skills/design/SKILL.md`, so it is verified as decided on 2026-12-07: a structural check on the skill text, plus a recorded run of the step against one small sample feature, checked against expected outputs. The saved mock-up file is checked by a real checker script with good and bad inputs.

New files these tests expect (paths are proposals until the Definition of Ready contract fixes them):

- `templates/design-mockup-shell.html`: the one template holding the content security policy and the list of widths
- `scripts/check-mockup-file.js`: checks one saved mock-up file
- `tests/check-dmg-s1-design-mockup-skill.js`: the checks below
- `tests/fixtures/design-mockup/sample-feature/`: a small discovery, benefit metrics, decisions and one screen's code
- `tests/fixtures/design-mockup/recorded-run/`: the transcript and saved files from one run, with `run.json` naming the date, the model and the hash of the skill text it ran against

The person's answers in the recorded run are given by a real person, or are labelled "scripted test input" in `run.json`. The agent never writes an approval or a judgement as if a person gave it.

---

## AC (Acceptance Criterion) Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Reads artefacts and states intent before drawing | 1 | 1 | — | Scenario 1 | — | 🟢 |
| AC2 | Existing screen: records content and behaviour, not its look | 1 | — | — | Scenario 2 | Untestable-by-nature | 🟡 |
| AC3 | No code: proceeds and says so | 1 | — | — | Scenario 3 | — | 🟢 |
| AC4 | Bounded research with practice, problems and sources | 1 | 1 | — | Scenario 1 | — | 🟡 |
| AC5 | Two or three options, trade-offs, one recommended, design system | 1 | 1 | — | Scenario 4 | — | 🟢 |
| AC6 | Standalone file with four states and three widths, path printed | 1 | 2 | 1 | Scenario 5 | CSS-layout-dependent (width views, covered by the browser test) | 🟢 |
| AC7 | Plain-words change saves a new copy | 1 | 1 | — | Scenario 6 | — | 🟢 |
| AC8 | Approval saves version, research, other options, who and when | 1 | 1 | — | Scenario 7 | — | 🟢 |
| AC9 | Asks whether options differ and records the answer | 1 | 1 | — | Scenario 4 | — | 🟢 |
| AC10 | Works with no web UI code | 1 | — | — | Scenario 8 | — | 🟢 |
| AC11 | Saved file carries the policy and widths; no outside address | 5 | 2 | 1 | Scenario 9 | — | 🟢 |
| AC12 | Where the tools are missing, says so and draws nothing | 1 | — | — | Scenario 10 | External-dependency | 🟡 |

---

## Coverage gaps

| Gap | AC | Gap type | Reason it cannot be fully automated | Handling |
|-----|----|----------|-------------------------------------|----------|
| Whether options copy the current screen's look | AC2 | Untestable-by-nature | A judgement about visual design | Manual scenario 2 on the recorded run |
| The recorded run shows one run, not every run | AC1 to AC9 | External-dependency | Needs a model and about 200,000 tokens | Re-run when the step's text changes materially; the check warns when the skill hash differs |

---

## Test Data Strategy

**Source:** Fixtures (the sample feature and recorded run) and synthetic strings for the file checker
**PCI (Payment Card Industry)/sensitivity in scope:** No
**Availability:** The sample feature and the recorded run do not exist yet; the coding agent creates them
**Owner:** Self-contained

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|------------------|-------|
| AC1 to AC9 | Sample feature with one existing screen; one described screen | Fixtures | None | Invented product, no real user data |
| AC11 | One good mock-up string and one per kind of violation | Synthetic | None | |

---

## Unit Tests

All in `tests/check-dmg-s1-design-mockup-skill.js`. All fail today: the skill has no mock-up section, and the template, script and fixtures do not exist.

### Structural checks on the skill text (one per AC1 to AC10)

- **Verifies:** AC1 to AC10
- **Precondition:** `skills/design/SKILL.md` is readable
- **Action:** find the mock-up section by its heading, then assert inside that section only
- **Expected result:** it names: reading discovery, benefit metrics, decisions and earlier artefacts and stating intent before any drawing (AC1); recording content and behaviour from code (AC2); saying when no code was available (AC3); a bounded side task that ends and reports practice, problems and sources (AC4); two or three options each with best-for, gives-up and practice, one recommended, the project's design system (AC5); main, empty, error and mobile states, `reference/`, full path printed (AC6); a new copy per change (AC7); approver, date, research and unchosen options each as a file (AC8); the tell-them-apart question and whether the person wrote the discovery (AC9); and the section refers to no file under `src/web-ui/` (AC10)
- **Edge case:** No

### The step stands aside where it cannot run

- **Verifies:** AC12
- **Action:** read the mock-up section of the skill text
- **Expected result:** it states the three abilities needed (read project files, run a side task, save files) and, without them, says to tell the person the step is not available here yet, draw no option and continue the design step. The existing checks on `skills/design/SKILL.md` still pass.

### checkMockupFile accepts a file built from the template

- **Verifies:** AC11
- **Action:** pass the template filled with a small body
- **Expected result:** `{ ok: true, problems: [] }`

### checkMockupFile rejects a missing or weakened policy

- **Verifies:** AC11
- **Action:** pass files with no policy, with `connect-src *`, and with `default-src` removed
- **Expected result:** each returns `ok: false` and names the policy
- **Edge case:** Yes, a second, looser policy tag added after the correct one is rejected

### checkMockupFile rejects outside addresses

- **Verifies:** AC11 and the security NFR (non-functional requirement)
- **Action:** pass files containing an `http://`, `https://` or protocol-relative `//` address in `src`, `href`, `action`, CSS `url()` and `@import`, and one in a `fetch(` call
- **Expected result:** each returns `ok: false` and names the line
- **Edge case:** Yes, a `data:` image and a plain-text mention of a web address in the visible body are accepted

### checkMockupFile requires declared widths

- **Verifies:** AC11
- **Action:** pass a file with no width list, an empty list, and a non-numeric value
- **Expected result:** `ok: false` for each

### The policy in the template equals the spike's recipe

- **Verifies:** AC11
- **Action:** read the template
- **Expected result:** the policy is exactly `default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'`

---

## Integration Tests

Each reads `tests/fixtures/design-mockup/recorded-run/`.

### Intent is stated before the first option

- **Verifies:** AC1
- **Expected result:** in the transcript, the intent statement appears before the first option, and the four kinds of artefact are named as read

### Research report is saved with sources

- **Verifies:** AC4
- **Expected result:** the research file has a practice part, a current-problems part and at least one source

### Options carry their trade-offs and a recommendation

- **Verifies:** AC5, AC9
- **Expected result:** two or three option files; each option states best-for, gives-up and practice; exactly one is marked recommended; the answer to the tell-them-apart question is recorded before the choice

### Every saved mock-up passes the file checker

- **Verifies:** AC6, AC11
- **Expected result:** `checkMockupFile` returns `ok: true` for every `.html` file in the run

### The chosen file holds the four states and three widths

- **Verifies:** AC6
- **Expected result:** main, empty, error and mobile states are each identifiable; full, half and phone widths are declared; the transcript prints the file's full path

### A change saves a new copy and leaves the old one

- **Verifies:** AC7
- **Expected result:** two revision files exist, the earlier one unchanged, and the new path is printed

### The approval record is complete

- **Verifies:** AC8, AC9
- **Expected result:** it names the approved file, the research file, each unchosen option file, the approver, the date, the answer to the question and whether the approver wrote the discovery

---

## E2E (end-to-end browser) Tests

`tests/e2e/dmg-s1-standalone-mockup.spec.js`, opening the recorded chosen file from disk in Chromium.

- **No network request is made (AC11):** record every request; only the file itself is loaded
- **Width views work by keyboard (AC6):** tab to each width control, press Enter, and assert the preview's measured width changes to the declared value

---

## NFR (non-functional requirement) Tests

### Performance figures are recorded

- **NFR addressed:** Performance
- **Measurement method:** `run.json` in the recorded run
- **Pass threshold:** it states agent time and token count; no ceiling is set (Meta Metric 2: cost of a full run)
- **Tool:** the check script

### Security: no outside dependency

- Covered by the outside-address unit test and the no-request browser test.

### Accessibility of options and preview

- **NFR addressed:** Accessibility (WCAG, Web Content Accessibility Guidelines, 2.1 AA)
- **Measurement method:** the keyboard browser test, plus manual scenario 5 for contrast and labels
- **Pass threshold:** every width control reachable and operable by keyboard
- **Tool:** Playwright and manual

### Audit

- Covered by the approval record test.

---

## Out of Scope for This Test Plan

- The web UI preview pane (dmg-s9), the light run (dmg-s6), how the step is offered (dmg-s7)
- The not-found list (dmg-s2) and the injection check (dmg-s3), each with its own plan

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| Structural checks prove the words are there, not that a model obeys them | Skill text, not code | The recorded run and the manual scenarios |
| A recorded run goes stale when the skill changes | Re-running costs a model run | The check prints a warning naming the changed hash; it does not fail |
| The saved-file checker reads text, so a script that assembles an address at run time passes it | Static check | The content security policy blocks the request; the browser test records requests |
| The web UI route cannot run the research step today (no web access) | Outside this story | Raise before dmg-s9 |
