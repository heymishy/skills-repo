# Implementation review: the coverage map of AI-judged checks (gac-s7)

**Date:** 2026-12-17
**Reviewer:** two separate AI agents from the builder, read only; this record is the orchestrating session's summary of their reports for story gac-s7. It is not independent of the model.

## First review: FAIL

The first mapping counted `rubric:test-plan:D1` as covered on a clean baseline case with nothing wrong in it, which is the overclaim the story exists to prevent. Other findings: two clean cases labelled as inputs the check must fail; a case cited on a rubric line that did not match its corpus file; the "must fail" label was never checked by the script; the rule was applied unevenly between entries; and several uncovered entries had true evidence that was not credited (definition of done, definition of ready). Output wording did not say that "covered" is not a model run.

## Second review: FAIL

The corrected mapping (33 covered) moved the over-crediting: IP1, IP3 and W3 still rested on clean or easy inputs, IP2 partly on the standard "will not be built" list, and the guard let a clean baseline through when its text contained the word "planted". The reviewer confirmed the mechanics (missing files and moved lines fail naming the check, coverage is recomputed, the 78 total comes from the check list) and that the definition of done and definition of ready credits were honestly evidenced.

## Final round: verified by the orchestrating session, not by a third reviewer

IP1, IP3, test-plan D1 and W3 are uncovered; IP2 is covered on IL-S5 alone; the guard refuses a baseline, clean case, negative control, empty or "none" planted defects, a title or case id line, and a case file from another skill unless an exception is stated. Result: 30 covered, 48 uncovered, 0 neither, 37 tests passing, a test per bypass the second reviewer found.

## Left open

- Which cases count as an input the check must fail is partly a person's judgement; the reasons are written in the mapping for a person to read.
- The final round was not read by a third reviewer.
- Nothing has been run against a model (gac-s8).
