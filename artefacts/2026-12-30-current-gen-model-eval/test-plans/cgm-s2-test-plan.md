# Test plan cgm-s2

**Story reference:** artefacts/2026-12-30-current-gen-model-eval/stories/cgm-s2.md

File: `tests/check-cgm-s2-corpus-judge-inputs.js`, static checks over the rubric and corpus files, written to fail first. AC9 is checked by running `scripts/check-eval-coverage.js`.

| Test | AC | Asserts |
|------|----|---------|
| T1 | AC1 | each judge prompt has both slots and no unfilled known placeholder after filling |
| T2 | AC2 | each hard-block id in the readiness skill appears in its judge prompt; review prompt names E to H, T6, T7; test-plan schema has `pass` |
| T3 | AC3 | verification script and review present in the model input of each case |
| T4 | AC4 | readiness T4, T5, T6 input has complexity, out of scope and scope stability |
| T5 | AC5 | the five cases name live verification in the model input |
| T6 | AC6 | no `PLANTED` marker; each story in review T5 and T6 has three ACs, references, out of scope, complexity, stability |
| T7 | AC7 | discovery T2, T4, T5 keys say one question and no artefact |
| T8 | AC8 | every scored case has an answer key; the sweep skips the case with no targets |

No test data beyond the corpus itself. Whether a key is right cannot be tested by a script; it needs a human read.
