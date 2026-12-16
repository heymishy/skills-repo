# Definition of Done: Take a described screen to an approved mock-up with a standalone preview (dmg-s1)

**PR:** https://github.com/heymishy/skills-repo/pull/1193 | **Merged:** 2026-12-16 (merge commit e33b81e07)
**Story:** artefacts/2026-12-06-design-mockup-generation/stories/dmg-s1-described-screen-to-approved-mockup.md
**Test plan:** artefacts/2026-12-06-design-mockup-generation/test-plans/dmg-s1-described-screen-to-approved-mockup-test-plan.md
**DoR artefact:** artefacts/2026-12-06-design-mockup-generation/dor/dmg-s1-described-screen-to-approved-mockup-dor.md
**Assessed by:** Claude (agent), run on master after the merge; metric answers given by the operator
**Date:** 2026-12-16

---

## AC Coverage

Verification strength tags: `unit` (a structural check of the skill text or a test against stubs), `integration-real-code` (runs real, unmocked code or checks the saved output of a real recorded run, but not a live deployed environment), `live-verified`, `production-observed`. No AC below has `live-verified` or `production-observed` evidence, because release one has not been used on a real feature yet.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: reads the feature's artefacts and states its intent before drawing. Evidence: `tests/check-dmg-s1-design-mockup-skill.js`: "AC1 reads the artefacts and states intent before drawing" (skill text) and "AC1 intent is stated before the first option" (recorded run) | `unit` and `integration-real-code` | None |
| AC2 | ✅ | Criterion: records the screen's content and behaviour, does not copy its look. Evidence: Skill-text check "AC2 records content and behaviour from the code, not its look". The recorded run's approval record lists what the code lacked (raw due date only, a button on every row, no empty or error state), which shows the screen code was read; the approver said the options were visually different | `unit` and `integration-real-code` | None. Whether options avoid copying the look is partly a judgement, made by the approver |
| AC3 | ⚠️ | Criterion: a described screen with no code: says so and still produces options. Evidence: Skill-text check "AC3 says when no code was available" only. No recorded run covers a described screen with enough description and no code; the thin-input run (dmg-s2) drew nothing because the description was too thin | `unit` | Evidence is the skill text alone; the behaviour has not been run |
| AC4 | ✅ | Criterion: full run: research on practice, current-screen problems and sources, as a bounded side task. Evidence: "AC4 bounded research with practice, problems and sources" (skill text) and "AC4 research is saved with practice, problems and a source" (recorded run's `research.md`) | `unit` and `integration-real-code` | None |
| AC5 | ✅ | Criterion: two or three options with best-for, gives-up, practice, one recommended, design system used. Evidence: "AC5 two or three options with trade-offs and one recommendation" (skill text) and "AC5 options carry trade-offs and exactly one recommendation" (recorded run) | `unit` and `integration-real-code` | None |
| AC6 | ✅ | Criterion: chosen option as one standalone file with four states and three widths, full path printed. Evidence: "AC6 states, widths, reference folder and full path" (skill text); "AC6 the approved file holds four states and three widths, path printed" (recorded run); browser spec `tests/e2e/dmg-s1-standalone-mockup.spec.js` 2 of 2 passed on master on 2026-12-16, including "each width view works from the keyboard" | `unit`, `integration-real-code` and a real browser check (Playwright) | None |
| AC7 | ✅ | Criterion: a plain-words change saves a new copy and prints its path. Evidence: "AC7 a change saves a new copy" (skill text) and "AC7 a change saved a new copy and kept the old one" (recorded run; the second version was scripted and nobody approved it) | `unit` and `integration-real-code` | None |
| AC8 | ✅ | Criterion: approval records approver, date, research and unchosen options. Evidence: "AC8 approval records who, when, research and unchosen options" and "AC8 and AC9 the approval record is complete" (`tests/fixtures/design-mockup/recorded-run/approval.md`: approved by Hamish King, 2026-12-14, `option-a.html` and `option-c.html` kept) | `unit` and `integration-real-code` | None |
| AC9 | ✅ | Criterion: asks a person whether the options can be told apart and what each gives up, saves the answer and whether they wrote the discovery. Evidence: Same two checks; the record holds the question, the answer and "Approver wrote the discovery: no" | `unit` and `integration-real-code` | None. The saved answer says the options look different but does not say what each gives up; see DoD Observations |
| AC10 | ✅ | Criterion: the whole of AC1 to AC9 can be done with no web UI code. Evidence: "AC10 needs no web UI code" (skill text); the merged PR touches no file under `src/web-ui/`; the recorded run was done by an agent following the skill | `unit` and `integration-real-code` | None |
| AC11 | ✅ | Criterion: saved file carries the policy and its own widths from the one template; a check finds no network source. Evidence: "AC11 points at the one template and the file check"; saved-file checker checks (template policy, weakened or doubled policy rejected, outside addresses rejected, widths declared); "AC6 and AC11 every saved mock-up passes the file check"; browser spec "the standalone mock-up loads nothing but itself and runs without errors" passed | `unit`, `integration-real-code` and a real browser check | None |
| AC12 | ⚠️ | Criterion: where the step cannot read files or run side tasks, say it is unavailable and draw nothing. Evidence: Skill-text check "AC12 stands aside where it cannot run" only. Nothing has run the step in the web UI to see it stand aside | `unit` | Evidence is the skill text alone; the real-world effect (the web UI showing the message and drawing nothing) has not been observed |

---

## Source Issue Closure

No source issue (`node scripts/check-source-issue-closure.js`: no merged story has a source issue).

---

## Scope Deviations

None. The merged PR changes the design skill, two agent definitions, two scripts, one template, tests and fixtures. It touches no `src/web-ui/` file, so the preview pane (dmg-s9), the light run (dmg-s6), how the step is offered (dmg-s7), and Figma or image input remain out.

---

## Test Plan Coverage

**Tests from plan implemented:** 28 written against 26 planned. The test plan is organised by AC, and every AC has at least one test; I did not reconcile the planned tests one by one by name.
**Tests passing in CI:** 28 of 28 (`tests/check-dmg-s1-design-mockup-skill.js`: 28 passed, 0 failed, run on master 2026-12-16), plus the browser spec 2 of 2. CI on the PR passed all eight checks, including Playwright E2E smoke tests.

| Test | Implemented | Passing | Notes |
|------|-------------|---------|-------|
| Skill text checks (AC1 to AC12) | ✅ | ✅ | 12 checks |
| Saved-file checker (8 checks) | ✅ | ✅ | Policy, rejection cases, widths |
| Recorded run (8 checks) | ✅ | ✅ | Run was a real design run; the second version was scripted |
| Browser spec (2 tests) | ✅ | ✅ | Run by hand from the dmg worktree on 2026-12-16 |

**Gaps (tests not implemented):** None found by AC. The test plan marked AC6 as CSS-layout-dependent (width views); it is covered by the Playwright spec, so no RISK-ACCEPT was needed (`layoutGapsAtMerge: true`, `layoutGapsRiskAccepted: false`, covered by automated test instead).

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Performance: about 4 minutes and about 200,000 tokens for a full run, no ceiling until 5 full runs | ⚠️ | The recorded run's `run.json` states time and token count, but that is one run; the ceiling is not set until 5 runs |
| Security: standalone file makes no network request | ✅ | File checker rejects outside addresses; browser spec asserts the only request is the file itself |
| Accessibility: WCAG 2.1 AA, keyboard operation of the width views | ⚠️ | Keyboard operation of the width views is covered by the browser spec; no colour contrast or other WCAG 2.1 AA check was run on the options |
| Audit: approval names the approver and the date | ✅ | `recorded-run/approval.md` |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Metric 1: screens built from an approved mock-up judged as good as the comparison product | ❌ | After 5 screens are built from approved mock-ups | not-yet-measured: no real screen has been built from an approved mock-up yet |
| Metric 2: UI features with a mock-up approved before stories are written | ✅ (baseline 0) | After the first 10 UI features | not-yet-measured: no real UI feature has used the step before stories yet |
| Metric 4: time from describing a screen to an approved mock-up | ❌ | After the first 5 real runs | not-yet-measured: only one recorded run exists and its input was scripted |
| Meta Metric 1: options differ in substance | ❌ | After 5 screens | not-yet-measured: one recorded answer only |
| Meta Metric 2: cost of a full first pass | ✅ (about 200,000 tokens from two trials) | After the first 5 full runs | not-yet-measured: ceiling is set after 5 real runs |

---

## Outcome

**COMPLETE WITH DEVIATIONS**

**Follow-up actions:**
1. AC3: run the step once on a described screen with no code and a clear description, and save the transcript as a recorded run (owner: platform owner).
2. AC12: observe the step in the web UI, which today ships the same skill file, to confirm it says the mock-up step is not available and draws nothing (owner: platform owner). dmg-s3 already guards that the web UI sends no tools.
3. Accessibility: run a colour contrast and WCAG 2.1 AA check on the first real mock-up (owner: whoever runs the first real use).

---

## DoD Observations

1. The DoR recorded RISK-ACCEPT 2: the verification scripts were not reviewed before build. The checks that ran against the merged code did not use those scripts.
2. The saved answer to the "can you tell the options apart" question ("the three are visually different, I like design and look of first two") says the options look different but not what each gives up. Meta Metric 1 asks for substance; this is a one-answer sample, and it is a candidate for a sharper question wording at the next `/improve`.
3. The recorded runs are on the models current in December 2026. The skill is not re-run when models change.
4. The e2e spec was run from the dmg worktree because this worktree has no installed dependencies; the spec and fixtures there are identical to master.

---

## Operator Verification Prompt

```
Review this Definition of Done artefact for the story "Take a described screen to an approved mock-up with a standalone preview".
Check:
1. Does every AC row have a concrete evidence reference (test name, observable behaviour, or CI run)?
2. Are any ACs marked satisfied with no evidence, or deferred without a recorded trigger?
3. Does the metric signal row name a real measurement event, or just say "TBD"?
4. Are any scope deviations or follow-up actions that should block release not flagged?
5. Is the outcome verdict (COMPLETE / COMPLETE WITH DEVIATIONS / INCOMPLETE) consistent with the AC and deviation rows?
Report findings as HIGH / MEDIUM / LOW.
```
