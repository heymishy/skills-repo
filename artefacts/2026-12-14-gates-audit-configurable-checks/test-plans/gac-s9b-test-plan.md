## Test Plan: Let a person label a sample of judged outputs, and keep how often the judge agrees

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s9b.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e3-current-evidence.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-21

Tests are specifications written before the code; each is expected to fail until the story is built. Proposed names: `src/enforcement/judge-labels.js` (sampling, labelling, agreement, validation), `scripts/judge-labels.js` (the command), extension of `scripts/check-eval-results.js`; tests in `tests/check-gac-s9b-judge-labels.js` (plain Node). Run with `NODE_PATH` set. Each test builds a temporary repository root with made-up run lines (a store written by hand in gac-s8a's format), output files and a labels file. No network, no key, no model. The command is driven through its exported `main(argv, io)` with a scripted `io` that supplies answers and captures what is printed. Under 10 seconds alone.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Sample of 30 from at least 5 skills; same seed same sample; shortfall refused | T1, T2, T3 | — | — | — | — | 🟢 |
| AC2 | Blind labelling; label saved with name, date, hash | T4, T5 | — | — | — | — | 🟢 |
| AC3 | Hash mismatch refused | T6 | — | — | — | — | 🟢 |
| AC4 | Agreement computed and saved | T7 | T12 | — | — | — | 🟢 |
| AC5 | Agreement refused when incomplete; verdict never printed earlier | T8, T9 | — | — | — | — | 🟢 |
| AC6 | An item is never labelled twice | T10 | — | — | — | — | 🟢 |
| AC7 | Labels file checked, append-only | T11 | T13 | — | — | — | 🟢 |
| AC8 | Control characters removed; names restricted | T14, T15 | — | — | — | — | 🟢 |

---

## Coverage gaps

No criterion depends on browser layout; there is no screen. Not tested: a real person's use of the terminal (verification script scenario 5, manual).

---

## Test Data Strategy

**Source:** Synthetic. A store with 8 skills and 40 judged runs (`judgePass` true for 28, false for 12 by a fixed table, each with an output file whose hash is on its run line), and a smaller store with 6 runs for the shortfall tests. Outputs include one with the text `\u001b[31mred\u001b[0m` and one with a carriage return.
**PCI/sensitivity in scope:** No
**Availability:** Available now
**Owner:** Self-contained

---

## Unit Tests

### T1 a sample of 30 over at least 5 skills
- **Verifies:** AC1
- **Action:** `sample --refresh R --seed 7`
- **Expected result:** One `sample` line with 30 items, at least 5 distinct skills, every item a judged run of R with an output file, no run twice
- **Edge case:** No

### T2 the same seed gives the same sample
- **Verifies:** AC1
- **Action:** Draw twice with seed 7 and once with seed 8
- **Expected result:** The first two lists are equal; the third differs
- **Edge case:** No

### T3 a shortfall is refused and nothing is appended
- **Verifies:** AC1
- **Precondition:** Store with 20 eligible runs; another with 40 runs from 4 skills
- **Action:** Draw
- **Expected result:** Refused naming the shortfall (`only 20 judged runs, 30 needed`; `only 4 skills, 5 needed`); labels file unchanged. Runs with a null `judgePass` or a missing output file are not eligible
- **Edge case:** Yes

### T4 the labeller sees only the output
- **Verifies:** AC2
- **Action:** Label three items through the scripted `io`
- **Expected result:** Everything printed for an item is its skill, case id and output text plus the prompt; the strings `judgePass`, `scores`, `true`/`false` verdict, `pass` verdict of the judge and the numeric scores of the run never appear in the captured output before agreement; the words in the prompt are plain
- **Edge case:** Yes

### T5 a label is saved with its name, date and hash
- **Verifies:** AC2
- **Action:** Answer `pass`, `fail`, `skip`
- **Expected result:** Two `label` lines with labeller, ISO date, the output's SHA-256 and the answer; `skip` saves nothing and the item is shown again next time; each label is on disk before the next item is printed (the scripted `io` reads the file at each prompt)
- **Edge case:** Yes

### T6 an output whose hash does not match
- **Verifies:** AC3
- **Action:** Change one byte of an output file, then label
- **Expected result:** Refused naming the item; no label line; the output text is not printed
- **Edge case:** No

### T7 agreement is computed from the labels and the stored verdicts
- **Verifies:** AC4
- **Precondition:** 30 items labelled with 24 equal to the run's `judgePass` (pass when true)
- **Action:** `agreement --sample S`
- **Expected result:** One `agreement` line: sampleSize 30, agreed 24, agreement 0.8, skills (at least 5), labellers, date; changing one label changes the figure
- **Edge case:** Yes

### T8 agreement refused when incomplete
- **Verifies:** AC5
- **Action:** Ask with 29 labels; with 30 labels covering only 4 skills (sample built by hand); with no sample
- **Expected result:** Refused each time saying what is missing; nothing appended
- **Edge case:** Yes

### T9 the verdict was never printed before agreement
- **Verifies:** AC5
- **Action:** Capture all output of `sample` and `label` for the whole labelling run
- **Expected result:** No judge verdict or score for any item appears; the verdict appears only in `agreement`'s output as counts
- **Edge case:** No

### T10 an item is labelled once
- **Verifies:** AC6
- **Action:** Label an item, then label it again as the same name and as a different name
- **Expected result:** Both refused; the first label unchanged; the file has one line for the item
- **Edge case:** Yes

### T11 the check script accepts a good file and rejects bad ones
- **Verifies:** AC7
- **Action:** Run the check on: a good file; a `label` whose sample does not exist; an `agreement` with 29 labels behind it; an edited earlier line (using `isAppendOnly` against a baseline); bad JSON
- **Expected result:** Exit 0 for the first; exit 1 naming the line for each of the others
- **Edge case:** Yes

### T14 control characters are removed from what is shown
- **Verifies:** AC8
- **Action:** Show the output holding an escape sequence and a carriage return
- **Expected result:** The captured text has no character below 0x20 except line feed and tab, and no 0x7f; the visible words remain
- **Edge case:** Yes

### T15 labeller names
- **Verifies:** AC8
- **Action:** Names: `Ada L.`, `O'Neil`, `x\u001b[2J`, a 61 character name, an empty name, `a;rm`
- **Expected result:** The first two accepted; the rest refused with a message and no line written
- **Edge case:** Yes

## Integration Tests

### T12 end to end on a made-up refresh
- **Verifies:** AC4
- **Action:** Sample, label 30 items by a scripted person, compute agreement, run the check script
- **Expected result:** Exit codes 0 throughout; the final record matches a hand count
- **Edge case:** No

### T13 the real committed files pass
- **Verifies:** AC7
- **Action:** `scripts/check-eval-results.js` on this repository (the labels file starts empty or absent)
- **Expected result:** Exit 0; an absent labels file is accepted (nothing labelled yet)
- **Edge case:** No

## NFR Tests

### N1 performance
- **NFR addressed:** Performance
- **Measurement method:** Time the file
- **Pass threshold:** Under 10 seconds alone
- **Tool:** Node

### N2 hygiene
- **NFR addressed:** Security
- **Measurement method:** Network functions replaced by throwers; search `src/web-ui/` for requires of `judge-labels`; every sampled item's case file starts with `skills/`
- **Pass threshold:** Zero calls; none found; all sampled from corpus
- **Tool:** Node

---

## Out of Scope for This Test Plan

- A labelling screen; sign-in identity; whether 30 is the right size.

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| The labeller's name is typed, not authenticated | No screen, no sign-in | Stated in the story; commit history of the pull request is the second record |
| A person's real labelling session is untested by code | It is manual | Verification script scenario 5 |
